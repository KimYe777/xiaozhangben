import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useLedger } from '../src/stores/ledger'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'
import { BACKUP_SCHEMA_VERSION } from '../src/lib/backup'

// 单例场景：按顺序执行，断言渐进状态
describe('ledger', () => {
  beforeEach(() => {
    indexedDB = new IDBFactory()
  })

  it('完整生命周期：init→种子→记账→改→删→删分类归并', async () => {
    const ledger = useLedger()
    await ledger.init()
    expect(ledger.state.ready).toBe(true)
    // 首次运行：写入 12 个内置分类
    expect(ledger.state.categories).toHaveLength(BUILTIN_CATEGORIES.length)
    expect(ledger.state.txs).toEqual([])
    expect(ledger.state.dataLossSuspected).toBe(false)
    // 从未备份 → -1
    expect(ledger.backupOverdueDays.value).toBe(-1)

    const t0 = new Date(2026, 7, 20, 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: t0 })
    await ledger.addMany([
      { type: 'expense', amountFen: 400, categoryId: 'e-commute', note: '', timestamp: t0 + 1 },
      { type: 'income', amountFen: 10000, categoryId: 'i-salary', note: '', timestamp: t0 + 2 },
    ])
    expect(ledger.state.txs).toHaveLength(3)

    // 高频排序：e-commute 与 e-food 各 1 次，i-salary 1 次
    const sorted = ledger.sortedCategories('expense')
    expect(sorted[0].id === 'e-commute' || sorted[0].id === 'e-food').toBe(true)

    const first = ledger.state.txs[0]
    await ledger.updateTx(first.id, { note: '改过的备注', amountFen: 350 })
    expect(ledger.state.txs.find(t => t.id === first.id)?.note).toBe('改过的备注')

    await ledger.removeTx(first.id)
    expect(ledger.state.txs).toHaveLength(2)

    // 自定义分类 + 删除归并
    await ledger.saveCategory({ id: 'c-coffee', name: '咖啡', icon: '☕', color: '#8e8e93', type: 'expense', isBuiltin: false })
    await ledger.addTx({ type: 'expense', amountFen: 900, categoryId: 'c-coffee', note: '', timestamp: t0 + 3 })
    await ledger.removeCategory('c-coffee')
    const moved = ledger.state.txs.find(t => t.amountFen === 900)
    expect(moved?.categoryId).toBe('e-other') // 归入支出「其他」
    expect(ledger.state.categories.find(c => c.id === 'c-coffee')).toBeUndefined()

    // 内置分类不可删除
    await ledger.removeCategory('e-food')
    expect(ledger.state.categories.find(c => c.id === 'e-food')).toBeDefined()

    // 备份导入兜底：parseBackup 只做形状校验，不保证 categoryId 引用完整性
    const confirmSpy = vi.fn(() => false)
    vi.stubGlobal('window', { confirm: confirmSpy })
    const backupFile = new File([JSON.stringify({
      app: 'xiaozhangben',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: t0 + 4,
      lastBackupAt: t0 + 5,
      categories: [
        { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true },
        { id: 'i-other', name: '其他收入', icon: '🎁', color: '#8e8e93', type: 'income', isBuiltin: true },
      ],
      transactions: [
        { id: 'bk1', type: 'expense', amountFen: 500, categoryId: 'e-gone', note: '', timestamp: t0 + 6 },
        { id: 'bk2', type: 'income', amountFen: 600, categoryId: 'i-salary', note: '', timestamp: t0 + 7 },
      ],
    })], 'backup.json', { type: 'application/json' })
    // 取消确认：不触碰现有数据
    await ledger.importBackup(backupFile)
    expect(ledger.state.txs.some(t => t.id === 'bk1')).toBe(false)
    expect(ledger.state.meta.lastBackupAt).toBe(0)
    // 确认导入：未知 categoryId 归入同类型「其他」，备份分类缺失的「其他」从内置补齐
    confirmSpy.mockReturnValue(true)
    await ledger.importBackup(backupFile)
    expect(ledger.state.txs).toHaveLength(2)
    expect(ledger.state.txs.find(t => t.id === 'bk1')?.categoryId).toBe('e-other')
    expect(ledger.state.txs.find(t => t.id === 'bk2')?.categoryId).toBe('i-other')
    expect(ledger.state.categories.some(c => c.id === 'e-other')).toBe(true)
    expect(ledger.state.categories.some(c => c.id === 'e-food')).toBe(true)
    expect(ledger.state.meta.lastBackupAt).toBe(t0 + 5)
    expect(ledger.backupOverdueDays.value).toBeGreaterThanOrEqual(0)
    vi.unstubAllGlobals()
  })
})
