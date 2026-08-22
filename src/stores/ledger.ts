import { reactive, computed, ref, type ComputedRef } from 'vue'
import {
  openLedger, type LedgerDB, newId, initializeLedger,
  putTx, putTxs, deleteTx, putCategory, putMeta, replaceLedgerAtomically, mergeCategoryAtomically,
} from '../lib/db'
import {
  BUILTIN_CATEGORIES, fallbackOtherId, normalizeCategorySortOrders, sortByUsage,
} from '../lib/categories'
import { buildBackup, backupToJson, parseBackup, backupFilename, BACKUP_SCHEMA_VERSION } from '../lib/backup'
import { DAY_MS } from '../lib/date'
import type { Tx, TxType, Category, Meta, NewTxInput } from '../lib/types'

export const backupPanelOpen = ref(false)

const state = reactive({
  ready: false,
  initError: '',
  txs: [] as Tx[],
  categories: [] as Category[],
  meta: { key: 'main', lastBackupAt: 0, firstUsedAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION } as Meta,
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
    const attempt = (async () => {
      try {
        db = await openLedger()
        const snapshot = await initializeLedger(db)
        state.categories = snapshot.categories
        state.txs = snapshot.transactions
        state.meta = snapshot.meta
        state.dataLossSuspected = snapshot.meta.lastBackupAt > 0 && snapshot.transactions.length === 0
        state.initError = ''
        state.ready = true
      } catch {
        db?.close()
        db = null
        state.ready = false
        state.initError = '账本加载失败，请重试'
      }
    })()
    initPromise = attempt
    await attempt
    if (!state.ready && initPromise === attempt) initPromise = null
  }

  function activeDb(): LedgerDB {
    if (!db) throw new Error('账本尚未加载')
    return db
  }

  function validateInput(input: NewTxInput): void {
    if (input.type !== 'expense' && input.type !== 'income') throw new Error('账目类型无效')
    if (!Number.isInteger(input.amountFen) || input.amountFen <= 0) throw new Error('金额必须是正整数分')
    if (!Number.isFinite(input.timestamp)) throw new Error('账目时间无效')
    if (typeof input.note !== 'string') throw new Error('账目备注无效')
    const category = state.categories.find(item => item.id === input.categoryId)
    if (!category || category.type !== input.type) throw new Error('账目分类无效')
  }

  async function addTx(input: NewTxInput): Promise<void> {
    validateInput(input)
    const tx: Tx = { id: newId(), ...input }
    await putTx(activeDb(), tx)
    state.txs.push(tx)
  }

  async function addMany(inputs: NewTxInput[]): Promise<void> {
    if (inputs.length === 0) return
    inputs.forEach(validateInput)
    const txs: Tx[] = inputs.map(i => ({ id: newId(), ...i }))
    await putTxs(activeDb(), txs)
    state.txs.push(...txs)
  }

  async function updateTx(id: string, patch: Partial<NewTxInput>): Promise<void> {
    const idx = state.txs.findIndex(t => t.id === id)
    if (idx === -1) return
    const next = { ...state.txs[idx], ...patch }
    validateInput(next)
    await putTx(activeDb(), next)
    state.txs[idx] = next
  }

  async function removeTx(id: string): Promise<void> {
    await deleteTx(activeDb(), id)
    state.txs = state.txs.filter(t => t.id !== id)
  }

  async function saveCategory(cat: Category): Promise<void> {
    const i = state.categories.findIndex(c => c.id === cat.id)
    const next = i === -1
      ? {
          ...cat,
          sortOrder: Math.max(-1, ...state.categories
            .filter(category => category.type === cat.type)
            .map(category => category.sortOrder)) + 1,
        }
      : { ...cat, sortOrder: state.categories[i].sortOrder }
    await putCategory(activeDb(), next)
    if (i === -1) state.categories.push(next)
    else state.categories[i] = next
  }

  async function removeCategory(id: string): Promise<void> {
    const cat = state.categories.find(c => c.id === id)
    if (!cat || cat.isBuiltin) return
    const other = fallbackOtherId(cat.type)
    await mergeCategoryAtomically(activeDb(), id, other)
    state.categories = state.categories.filter(c => c.id !== id)
    state.txs = state.txs.map(transaction => transaction.categoryId === id
      ? { ...transaction, categoryId: other }
      : transaction)
  }

  async function importBackup(file: File): Promise<void> {
    const json = await file.text()
    const backup = parseBackup(json) // 校验失败会抛中文 Error
    // 引用兜底（parseBackup 只做形状校验）：缺失的内置分类补回；未知或跨类型的 categoryId 归入同类型「其他」
    const cats = backup.categories.map(c => ({ ...c }))
    const ids = new Set(cats.map(c => c.id))
    for (const b of BUILTIN_CATEGORIES) {
      if (!ids.has(b.id)) { ids.add(b.id); cats.push({ ...b }) }
    }
    const normalizedCategories = normalizeCategorySortOrders(cats)
    const categoryById = new Map(normalizedCategories.map(category => [category.id, category]))
    const txs = backup.transactions.map(t => {
      const cat = categoryById.get(t.categoryId)
      return cat && cat.type === t.type ? t : { ...t, categoryId: fallbackOtherId(t.type) }
    })
    const timestamps = txs.map(transaction => transaction.timestamp).filter(Number.isFinite)
    const meta: Meta = {
      key: 'main',
      lastBackupAt: backup.lastBackupAt,
      firstUsedAt: timestamps.length > 0 ? Math.min(...timestamps) : backup.exportedAt,
      schemaVersion: BACKUP_SCHEMA_VERSION,
    }
    const ok = window.confirm(`将用备份覆盖当前账本（共 ${backup.transactions.length} 笔账），确定吗？`)
    if (!ok) return
    await replaceLedgerAtomically(activeDb(), normalizedCategories, txs, meta)
    state.txs = txs
    state.categories = normalizedCategories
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
    const nextMeta = { ...state.meta, lastBackupAt: backup.exportedAt }
    await putMeta(activeDb(), nextMeta)
    state.meta = nextMeta
  }

  // 仅测试用：重置单例（关闭连接、清空内存态），配合测试中更换全局 indexedDB 使用
  async function resetForTests(): Promise<void> {
    db?.close()
    db = null
    initPromise = null
    state.txs = []
    state.categories = []
    state.ready = false
    state.meta = { key: 'main', lastBackupAt: 0, firstUsedAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION }
    state.dataLossSuspected = false
    state.initError = ''
  }

  const backupOverdueDays: ComputedRef<number> = computed(() => {
    const reference = state.meta.lastBackupAt > 0 ? state.meta.lastBackupAt : state.meta.firstUsedAt
    if (reference <= 0) return -1
    return Math.floor((Date.now() - reference) / DAY_MS)
  })

  return {
    state, init, addTx, addMany, updateTx, removeTx,
    saveCategory, removeCategory, sortedCategories,
    importBackup, exportBackup, resetForTests, backupOverdueDays,
  }
}
