import { reactive, computed, ref, type ComputedRef } from 'vue'
import {
  openLedger, type LedgerDB, newId, loadTxs, loadCategories, loadMeta,
  putTx, putTxs, deleteTx, putCategory, deleteCategory, putMeta, clearTxs, clearCategories,
} from '../lib/db'
import { BUILTIN_CATEGORIES, fallbackOtherId, sortByUsage } from '../lib/categories'
import { buildBackup, backupToJson, parseBackup, backupFilename, BACKUP_SCHEMA_VERSION } from '../lib/backup'
import { DAY_MS } from '../lib/date'
import type { Tx, TxType, Category, Meta, NewTxInput } from '../lib/types'

export const backupPanelOpen = ref(false)

const state = reactive({
  ready: false,
  txs: [] as Tx[],
  categories: [] as Category[],
  meta: { key: 'main', lastBackupAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION } as Meta,
  dataLossSuspected: false,
})

let db: LedgerDB | null = null
let initPromise: Promise<void> | null = null

const usageCounts = computed(() => {
  const m = new Map<string, number>()
  for (const t of state.txs) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1)
  return m
})

export function useLedger() {
  function sortedCategories(type: TxType): Category[] {
    const list = state.categories.filter(c => c.type === type)
    return sortByUsage(list, usageCounts.value)
  }

  async function init(): Promise<void> {
    if (initPromise) return initPromise
    initPromise = (async () => {
      try {
        db = await openLedger()
        let cats = await loadCategories(db)
        if (cats.length === 0) {
          cats = BUILTIN_CATEGORIES.map(c => ({ ...c }))
          for (const c of cats) await putCategory(db, c)
        }
        const txs = await loadTxs(db)
        const meta = await loadMeta(db)
        state.categories = cats
        state.txs = txs
        if (meta) state.meta = meta
        if (state.meta.lastBackupAt > 0 && txs.length === 0) state.dataLossSuspected = true
        state.ready = true
      } catch (e) {
        initPromise = null // 失败可重试；否则 rejection 被永久缓存
        throw e
      }
    })()
    return initPromise
  }

  async function addTx(input: NewTxInput): Promise<void> {
    const tx: Tx = { id: newId(), ...input }
    await putTx(db!, tx)
    state.txs.push(tx)
  }

  async function addMany(inputs: NewTxInput[]): Promise<void> {
    if (inputs.length === 0) return
    const txs: Tx[] = inputs.map(i => ({ id: newId(), ...i }))
    await putTxs(db!, txs)
    state.txs.push(...txs)
  }

  async function updateTx(id: string, patch: Partial<NewTxInput>): Promise<void> {
    const idx = state.txs.findIndex(t => t.id === id)
    if (idx === -1) return
    const next = { ...state.txs[idx], ...patch }
    await putTx(db!, next)
    state.txs[idx] = next
  }

  async function removeTx(id: string): Promise<void> {
    await deleteTx(db!, id)
    state.txs = state.txs.filter(t => t.id !== id)
  }

  async function saveCategory(cat: Category): Promise<void> {
    await putCategory(db!, cat)
    const i = state.categories.findIndex(c => c.id === cat.id)
    if (i === -1) state.categories.push(cat)
    else state.categories[i] = cat
  }

  async function removeCategory(id: string): Promise<void> {
    const cat = state.categories.find(c => c.id === id)
    if (!cat || cat.isBuiltin) return
    await deleteCategory(db!, id)
    state.categories = state.categories.filter(c => c.id !== id)
    const other = fallbackOtherId(cat.type)
    for (const t of state.txs) {
      if (t.categoryId === id) await updateTx(t.id, { categoryId: other })
    }
  }

  async function importBackup(file: File): Promise<void> {
    const json = await file.text()
    const backup = parseBackup(json) // 校验失败会抛中文 Error
    const ok = window.confirm(`将用备份覆盖当前账本（共 ${backup.transactions.length} 笔账），确定吗？`)
    if (!ok) return
    // 引用兜底（parseBackup 只做形状校验）：缺失的内置分类补回；未知或跨类型的 categoryId 归入同类型「其他」
    const cats = backup.categories.map(c => ({ ...c }))
    const ids = new Set(cats.map(c => c.id))
    for (const b of BUILTIN_CATEGORIES) {
      if (!ids.has(b.id)) { ids.add(b.id); cats.push({ ...b }) }
    }
    const txs = backup.transactions.map(t => {
      const cat = cats.find(c => c.id === t.categoryId)
      return cat && cat.type === t.type ? t : { ...t, categoryId: fallbackOtherId(t.type) }
    })
    await clearTxs(db!)
    await clearCategories(db!)
    for (const c of cats) await putCategory(db!, c)
    await putTxs(db!, txs)
    const meta: Meta = { key: 'main', lastBackupAt: backup.lastBackupAt, schemaVersion: BACKUP_SCHEMA_VERSION }
    await putMeta(db!, meta)
    state.txs = txs
    state.categories = cats
    state.meta = meta
    state.dataLossSuspected = false
  }

  async function exportBackup(): Promise<void> {
    const backup = buildBackup(state.categories, state.txs, state.meta.lastBackupAt)
    const blob = new Blob([backupToJson(backup)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFilename(backup.exportedAt)
    document.body.appendChild(a) // iOS Safari：未挂载 DOM 的锚点可能不触发下载
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000) // 立即 revoke 在 iOS Safari 可能中断下载
    state.meta = { ...state.meta, lastBackupAt: backup.exportedAt }
    await putMeta(db!, state.meta)
  }

  // 仅测试用：重置单例（关闭连接、清空内存态），配合测试中更换全局 indexedDB 使用
  async function resetForTests(): Promise<void> {
    db?.close()
    db = null
    initPromise = null
    state.txs = []
    state.categories = []
    state.ready = false
    state.meta = { key: 'main', lastBackupAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION }
    state.dataLossSuspected = false
  }

  const backupOverdueDays: ComputedRef<number> = computed(() => {
    if (state.meta.lastBackupAt === 0) return -1
    return Math.floor((Date.now() - state.meta.lastBackupAt) / DAY_MS)
  })

  return {
    state, init, addTx, addMany, updateTx, removeTx,
    saveCategory, removeCategory, sortedCategories,
    importBackup, exportBackup, resetForTests, backupOverdueDays,
  }
}
