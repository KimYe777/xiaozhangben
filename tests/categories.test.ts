import { describe, it, expect } from 'vitest'
import {
  BUILTIN_CATEGORIES, BUILTIN_EXPENSE, BUILTIN_INCOME,
  OTHER_EXPENSE_ID, OTHER_INCOME_ID,
  defaultCategoryId, fallbackOtherId, sortByUsage,
} from '../src/lib/categories'

describe('内置分类', () => {
  it('支出 7 个 + 收入 5 个 = 12 个', () => {
    expect(BUILTIN_EXPENSE).toHaveLength(7)
    expect(BUILTIN_INCOME).toHaveLength(5)
    expect(BUILTIN_CATEGORIES).toHaveLength(12)
  })
  it('全部 isBuiltin 且 id 唯一', () => {
    const ids = new Set(BUILTIN_CATEGORIES.map(c => c.id))
    expect(ids.size).toBe(12)
    expect(BUILTIN_CATEGORIES.every(c => c.isBuiltin)).toBe(true)
  })
  it('id 固定不可变', () => {
    expect(BUILTIN_CATEGORIES.map(c => c.id)).toContain('e-commute')
    expect(BUILTIN_CATEGORIES.map(c => c.id)).toContain('i-salary')
  })
})

describe('defaultCategoryId / fallbackOtherId', () => {
  it('默认支出=通勤，默认收入=工资', () => {
    expect(defaultCategoryId('expense')).toBe('e-commute')
    expect(defaultCategoryId('income')).toBe('i-salary')
  })
  it('兜底其他', () => {
    expect(fallbackOtherId('expense')).toBe(OTHER_EXPENSE_ID)
    expect(fallbackOtherId('income')).toBe(OTHER_INCOME_ID)
  })
})

describe('sortByUsage', () => {
  it('频次降序，频次相同保持原顺序', () => {
    const usage = new Map([['e-food', 10], ['e-commute', 20]])
    const sorted = sortByUsage(BUILTIN_EXPENSE, usage)
    expect(sorted[0].id).toBe('e-commute')
    expect(sorted[1].id).toBe('e-food')
    expect(sorted[2].id).toBe('e-shopping') // 0 频次，保持内置顺序
  })
  it('不修改原数组', () => {
    const before = [...BUILTIN_EXPENSE]
    sortByUsage(BUILTIN_EXPENSE, new Map())
    expect(BUILTIN_EXPENSE.map(c => c.id)).toEqual(before.map(c => c.id))
  })
})
