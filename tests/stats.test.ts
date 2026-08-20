import { describe, it, expect } from 'vitest'
import {
  totalsByType, groupByDay, groupByMonth, txsOfDay, txsOfMonth, categoryBreakdown,
} from '../src/lib/stats'
import type { Tx } from '../src/lib/types'

const mk = (id: string, type: 'expense' | 'income', amountFen: number, categoryId: string, ts: number, note = ''): Tx =>
  ({ id, type, amountFen, categoryId, note, timestamp: ts })

describe('totalsByType', () => {
  it('分类合计', () => {
    const txs = [
      mk('1', 'expense', 300, 'e-food', 1),
      mk('2', 'expense', 400, 'e-commute', 1),
      mk('3', 'income', 10000, 'i-salary', 1),
    ]
    expect(totalsByType(txs)).toEqual({ expense: 700, income: 10000 })
  })
  it('空数组', () => expect(totalsByType([])).toEqual({ expense: 0, income: 0 }))
})

describe('groupByDay / groupByMonth', () => {
  const d1 = new Date(2026, 7, 20, 9).getTime()
  const d2 = new Date(2026, 7, 21, 9).getTime()
  const d3 = new Date(2026, 8, 1, 9).getTime()
  const txs = [
    mk('1', 'expense', 300, 'e-food', d1),
    mk('2', 'expense', 400, 'e-commute', d1),
    mk('3', 'income', 1000, 'i-other', d2),
    mk('4', 'expense', 500, 'e-fun', d3),
  ]
  it('按日分组', () => {
    const m = groupByDay(txs)
    expect(m.get('2026-08-20')).toEqual({ expense: 700, income: 0 })
    expect(m.get('2026-08-21')).toEqual({ expense: 0, income: 1000 })
  })
  it('按月分组', () => {
    const m = groupByMonth(txs)
    expect(m.get('2026-08')).toEqual({ expense: 700, income: 1000 })
    expect(m.get('2026-09')).toEqual({ expense: 500, income: 0 })
  })
})

describe('txsOfDay / txsOfMonth', () => {
  const txs = [
    mk('1', 'expense', 300, 'e-food', new Date(2026, 7, 20, 9).getTime()),
    mk('2', 'expense', 400, 'e-commute', new Date(2026, 7, 21, 9).getTime()),
    mk('3', 'income', 1000, 'i-salary', new Date(2026, 8, 1, 9).getTime()),
  ]
  it('txsOfDay', () => expect(txsOfDay(txs, '2026-08-20').map(t => t.id)).toEqual(['1']))
  it('txsOfMonth', () => expect(txsOfMonth(txs, '2026-08').map(t => t.id)).toEqual(['1', '2']))
})

describe('categoryBreakdown', () => {
  it('按月按类型分组并降序', () => {
    const txs = [
      mk('1', 'expense', 300, 'e-food', new Date(2026, 7, 5).getTime()),
      mk('2', 'expense', 500, 'e-food', new Date(2026, 7, 10).getTime()),
      mk('3', 'expense', 200, 'e-commute', new Date(2026, 7, 12).getTime()),
      mk('4', 'expense', 999, 'e-fun', new Date(2026, 8, 1).getTime()), // 不属于 8 月
      mk('5', 'income', 1000, 'i-salary', new Date(2026, 7, 15).getTime()), // 不属于支出
    ]
    const slices = categoryBreakdown(txs, 'expense', '2026-08')
    expect(slices).toEqual([
      { categoryId: 'e-food', total: 800 },
      { categoryId: 'e-commute', total: 200 },
    ])
  })
})
