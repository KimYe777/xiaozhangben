import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as dbLib from '../src/lib/db'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'
import { DAY_MS } from '../src/lib/date'
import { useLedger } from '../src/stores/ledger'
import type { Category, Meta, NewTxInput, Tx } from '../src/lib/types'

const expenseCategory: Category = {
  id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true, sortOrder: 1,
}
const incomeCategory: Category = {
  id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true, sortOrder: 0,
}
const oldTx: Tx = {
  id: 'old-tx', type: 'expense', amountFen: 500, categoryId: 'e-food', note: '旧账', timestamp: 123,
}
const oldMeta: Meta = { key: 'main', lastBackupAt: 99, firstUsedAt: 88, schemaVersion: 1 }

beforeEach(async () => {
  indexedDB = new IDBFactory()
  await useLedger().resetForTests()
})

describe('IndexedDB 原子 helper 与迁移', () => {
  it('覆盖写入中途失败时 transactions/categories/meta 三库都回滚', async () => {
    const replaceLedgerAtomically = (dbLib as typeof dbLib & {
      replaceLedgerAtomically?: (
        db: dbLib.LedgerDB, categories: Category[], transactions: Tx[], meta: Meta,
      ) => Promise<void>
    }).replaceLedgerAtomically
    expect(typeof replaceLedgerAtomically).toBe('function')

    const db = await dbLib.openLedger()
    await dbLib.putCategory(db, expenseCategory)
    await dbLib.putTx(db, oldTx)
    await dbLib.putMeta(db, oldMeta)
    const uncloneable = { ...oldTx, id: 'bad', note: Symbol('无法结构化克隆') as unknown as string }

    await expect(replaceLedgerAtomically!(
      db,
      [incomeCategory],
      [{ ...oldTx, id: 'new' }, uncloneable],
      { key: 'main', lastBackupAt: 999, firstUsedAt: 999, schemaVersion: 1 },
    )).rejects.toThrow()
    expect(await dbLib.loadTxs(db)).toEqual([oldTx])
    expect(await dbLib.loadCategories(db)).toEqual([expenseCategory])
    expect(await dbLib.loadMeta(db)).toEqual(oldMeta)
    db.close()
  })

  it('初始化一次事务补齐缺失内置分类、迁移 sortOrder/firstUsedAt，重开后同频顺序不漂移', async () => {
    const initializeLedger = (dbLib as typeof dbLib & {
      initializeLedger?: (db: dbLib.LedgerDB, now?: number) => Promise<{ transactions: Tx[]; categories: Category[]; meta: Meta }>
    }).initializeLedger
    expect(typeof initializeLedger).toBe('function')

    const db = await dbLib.openLedger()
    await dbLib.putCategory(db, { ...expenseCategory, sortOrder: undefined } as unknown as Category)
    await dbLib.putCategory(db, {
      id: 'custom-z', name: '自定义', icon: '🧪', color: '#111111', type: 'expense', isBuiltin: false,
      sortOrder: undefined,
    } as unknown as Category)
    await dbLib.putTx(db, oldTx)
    await dbLib.putMeta(db, { key: 'main', lastBackupAt: 0, schemaVersion: 1 } as Meta)

    const first = await initializeLedger!(db, 9_999)
    expect(first.categories).toHaveLength(BUILTIN_CATEGORIES.length + 1)
    expect(first.meta.firstUsedAt).toBe(oldTx.timestamp)
    const firstExpenseOrder = first.categories
      .filter(category => category.type === 'expense')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(category => category.id)
    expect(firstExpenseOrder.slice(0, 7)).toEqual([
      'e-commute', 'e-food', 'e-shopping', 'e-fun', 'e-home', 'e-health', 'e-other',
    ])
    expect(firstExpenseOrder[7]).toBe('custom-z')
    db.close()

    const reopened = await dbLib.openLedger()
    const second = await initializeLedger!(reopened, 20_000)
    const secondExpenseOrder = second.categories
      .filter(category => category.type === 'expense')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(category => category.id)
    expect(secondExpenseOrder).toEqual(firstExpenseOrder)
    expect(second.meta.firstUsedAt).toBe(oldTx.timestamp)
    reopened.close()
  })

  it('删除分类与受影响账目归并在 helper 完成后同时可见', async () => {
    const mergeCategoryAtomically = (dbLib as typeof dbLib & {
      mergeCategoryAtomically?: (db: dbLib.LedgerDB, categoryId: string, fallbackId: string) => Promise<void>
    }).mergeCategoryAtomically
    expect(typeof mergeCategoryAtomically).toBe('function')

    const db = await dbLib.openLedger()
    const custom = { ...expenseCategory, id: 'custom-coffee', name: '咖啡', isBuiltin: false, sortOrder: 7 }
    await dbLib.putCategory(db, custom)
    await dbLib.putTx(db, { ...oldTx, categoryId: custom.id })
    await mergeCategoryAtomically!(db, custom.id, 'e-other')
    expect(await dbLib.loadCategories(db)).toEqual([])
    expect((await dbLib.loadTxs(db))[0].categoryId).toBe('e-other')
    db.close()
  })
})

describe('ledger 严格 mutation 边界', () => {
  it('addTx 拒绝非正整数金额、非有限时间、未知分类和跨类型分类', async () => {
    const ledger = useLedger()
    await ledger.init()
    const valid: NewTxInput = {
      type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: 1,
    }
    const invalid = [
      { ...valid, amountFen: 0 },
      { ...valid, amountFen: 1.5 },
      { ...valid, timestamp: Number.POSITIVE_INFINITY },
      { ...valid, categoryId: 'missing' },
      { ...valid, categoryId: 'i-salary' },
    ]
    for (const input of invalid) await expect(ledger.addTx(input)).rejects.toThrow()
    expect(ledger.state.txs).toEqual([])
  })

  it('addMany 先校验整批，任一非法时一笔也不写入', async () => {
    const ledger = useLedger()
    await ledger.init()
    await expect(ledger.addMany([
      { type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: 1 },
      { type: 'income', amountFen: -1, categoryId: 'i-salary', note: '', timestamp: 2 },
    ])).rejects.toThrow()
    expect(ledger.state.txs).toEqual([])
  })

  it('updateTx 校验合并后的完整记录，失败时保留旧记录', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.addTx({ type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: 1 })
    const id = ledger.state.txs[0].id
    await expect(ledger.updateTx(id, { type: 'income' })).rejects.toThrow()
    await expect(ledger.updateTx(id, { timestamp: Number.NaN })).rejects.toThrow()
    expect(ledger.state.txs[0]).toMatchObject({ type: 'expense', categoryId: 'e-food', timestamp: 1 })
  })

  it('新自定义分类追加到同类型末尾', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.saveCategory({
      id: 'custom-last', name: '自定义', icon: '🧪', color: '#111111', type: 'expense', isBuiltin: false, sortOrder: 0,
    })
    const custom = ledger.state.categories.find(category => category.id === 'custom-last')!
    const expenseOrders = ledger.state.categories.filter(category => category.type === 'expense').map(category => category.sortOrder)
    expect(custom.sortOrder).toBe(Math.max(...expenseOrders))
  })

  it('未备份用户从 firstUsedAt 起满 30 天会进入提醒区间', async () => {
    const ledger = useLedger()
    const firstUsedAt = 10_000
    const originalNow = Date.now
    Date.now = () => firstUsedAt
    try {
      await ledger.init()
      expect(ledger.state.meta.firstUsedAt).toBe(firstUsedAt)
      Date.now = () => firstUsedAt + 30 * DAY_MS
      expect(ledger.backupOverdueDays.value).toBe(30)
    } finally {
      Date.now = originalNow
    }
  })

  it('初始化失败暴露中文错误并允许在环境恢复后重试', async () => {
    const ledger = useLedger()
    ;(globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined
    await expect(ledger.init()).resolves.toBeUndefined()
    expect(ledger.state.ready).toBe(false)
    expect(ledger.state.initError).toContain('账本加载失败')

    indexedDB = new IDBFactory()
    await ledger.init()
    expect(ledger.state.ready).toBe(true)
    expect(ledger.state.initError).toBe('')
  })
})
