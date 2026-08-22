import type { Category, TxType } from './types'

export const BUILTIN_EXPENSE: Category[] = [
  { id: 'e-commute', name: '通勤', icon: '🚇', color: '#ff9f0a', type: 'expense', isBuiltin: true, sortOrder: 0 },
  { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true, sortOrder: 1 },
  { id: 'e-shopping', name: '购物', icon: '🛒', color: '#0071e3', type: 'expense', isBuiltin: true, sortOrder: 2 },
  { id: 'e-fun', name: '娱乐', icon: '🎮', color: '#af52de', type: 'expense', isBuiltin: true, sortOrder: 3 },
  { id: 'e-home', name: '居住', icon: '🏠', color: '#34c759', type: 'expense', isBuiltin: true, sortOrder: 4 },
  { id: 'e-health', name: '医疗', icon: '💊', color: '#ff6482', type: 'expense', isBuiltin: true, sortOrder: 5 },
  { id: 'e-other', name: '其他', icon: '📦', color: '#8e8e93', type: 'expense', isBuiltin: true, sortOrder: 6 },
]

export const BUILTIN_INCOME: Category[] = [
  { id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true, sortOrder: 0 },
  { id: 'i-parttime', name: '兼职', icon: '💼', color: '#0071e3', type: 'income', isBuiltin: true, sortOrder: 1 },
  { id: 'i-invest', name: '理财', icon: '📈', color: '#ff9f0a', type: 'income', isBuiltin: true, sortOrder: 2 },
  { id: 'i-redpacket', name: '红包', icon: '🧧', color: '#ff3b30', type: 'income', isBuiltin: true, sortOrder: 3 },
  { id: 'i-other', name: '其他收入', icon: '🎁', color: '#8e8e93', type: 'income', isBuiltin: true, sortOrder: 4 },
]

export const BUILTIN_CATEGORIES: Category[] = [...BUILTIN_EXPENSE, ...BUILTIN_INCOME]

export const OTHER_EXPENSE_ID = 'e-other'
export const OTHER_INCOME_ID = 'i-other'

export function defaultCategoryId(type: TxType): string {
  return type === 'expense' ? 'e-commute' : 'i-salary'
}

export function fallbackOtherId(type: TxType): string {
  return type === 'expense' ? OTHER_EXPENSE_ID : OTHER_INCOME_ID
}

export function normalizeCategorySortOrders(categories: Category[]): Category[] {
  const builtinRanks = new Map(BUILTIN_CATEGORIES.map(category => [category.id, category.sortOrder]))
  const normalized = new Map<string, number>()

  for (const type of ['expense', 'income'] as const) {
    const ofType = categories.map((category, index) => ({ category, index })).filter(item => item.category.type === type)
    const builtinIds = new Set(BUILTIN_CATEGORIES.filter(category => category.type === type).map(category => category.id))
    const custom = ofType
      .filter(item => !builtinIds.has(item.category.id))
      .sort((a, b) => {
        const aOrder = Number.isInteger(a.category.sortOrder) && a.category.sortOrder >= 0 ? a.category.sortOrder : Number.MAX_SAFE_INTEGER
        const bOrder = Number.isInteger(b.category.sortOrder) && b.category.sortOrder >= 0 ? b.category.sortOrder : Number.MAX_SAFE_INTEGER
        return aOrder - bOrder || a.index - b.index
      })
    const customStart = ofType.filter(item => builtinIds.has(item.category.id)).length
    custom.forEach((item, index) => normalized.set(item.category.id, customStart + index))
  }

  return categories.map(category => ({
    ...category,
    sortOrder: builtinRanks.get(category.id) ?? normalized.get(category.id) ?? 0,
  }))
}

export function sortByUsage(cats: Category[], usage: Map<string, number>): Category[] {
  return [...cats].sort((a, b) => {
    const usageDifference = (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0)
    return usageDifference || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
  })
}
