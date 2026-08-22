import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { useLedger } from '../src/stores/ledger'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'

// 单例场景：按顺序执行，断言渐进状态
describe('ledger', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('完整生命周期：init→种子→记账→改→删→删分类归并', async () => {
    const ledger = useLedger()
    await ledger.init()
    expect(ledger.state.ready).toBe(true)
    // 首次运行：写入 12 个内置分类
    expect(ledger.state.categories).toHaveLength(BUILTIN_CATEGORIES.length)
    expect(ledger.state.txs).toEqual([])
    expect(ledger.state.dataLossSuspected).toBe(false)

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
    await ledger.saveCategory({
      id: 'c-coffee', name: '咖啡', icon: '☕', color: '#8e8e93', type: 'expense', isBuiltin: false, sortOrder: 0,
    })
    await ledger.addTx({ type: 'expense', amountFen: 900, categoryId: 'c-coffee', note: '', timestamp: t0 + 3 })
    await ledger.removeCategory('c-coffee')
    const moved = ledger.state.txs.find(t => t.amountFen === 900)
    expect(moved?.categoryId).toBe('e-other') // 归入支出「其他」
    expect(ledger.state.categories.find(c => c.id === 'c-coffee')).toBeUndefined()

    // 内置分类不可删除
    await ledger.removeCategory('e-food')
    expect(ledger.state.categories.find(c => c.id === 'e-food')).toBeDefined()

    // 取消确认：不触碰现有数据（计划 amended 块未覆盖，保留的补充断言）
    ;(globalThis as { window?: unknown }).window = { confirm: () => false }
    const missingBackup = JSON.stringify({
      app: 'xiaozhangben',
      schemaVersion: 1,
      exportedAt: t0 + 10,
      lastBackupAt: t0 + 10,
      categories: [
        { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff9500', type: 'expense', isBuiltin: true },
        { id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true },
      ],
      transactions: [
        { id: 'x1', type: 'expense', amountFen: 100, categoryId: 'e-unknown', note: '', timestamp: t0 + 11 },
        { id: 'x2', type: 'expense', amountFen: 200, categoryId: 'i-salary', note: '', timestamp: t0 + 12 },
      ],
    })
    await ledger.importBackup(new File([missingBackup], 'b.json', { type: 'application/json' }))
    expect(ledger.state.txs.some(t => t.id === 'x1')).toBe(false)
    expect(ledger.state.meta.lastBackupAt).toBe(0)
    // 导入兜底：缺内置分类补回、未知/跨类型 categoryId 归入同类型「其他」
    ;(globalThis as { window?: unknown }).window = { confirm: () => true } // node 环境无 window，测试内注入
    await ledger.importBackup(new File([missingBackup], 'b.json', { type: 'application/json' }))
    expect(ledger.state.categories.map(c => c.id)).toContain('e-other') // 缺失内置分类补回
    expect(ledger.state.txs.find(t => t.id === 'x1')?.categoryId).toBe('e-other') // 未知 → 支出「其他」
    expect(ledger.state.txs.find(t => t.id === 'x2')?.categoryId).toBe('e-other') // 跨类型 → 支出「其他」
    expect(ledger.state.dataLossSuspected).toBe(false)
  })

  it('resetForTests 重置单例后可重新初始化', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.addTx({ type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: Date.now() })
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现真隔离
    await ledger.resetForTests()
    expect(ledger.state.txs).toHaveLength(0)
    expect(ledger.state.ready).toBe(false)
    await ledger.init()
    expect(ledger.state.txs).toHaveLength(0) // 新库为空
    expect(ledger.state.categories.length).toBeGreaterThan(0) // 内置分类自动种入
  })
})
