import type { Category, TxType } from './types'

export const BUILTIN_EXPENSE: Category[] = [
  { id: 'e-commute', name: '通勤', icon: '🚇', color: '#ff9f0a', type: 'expense', isBuiltin: true },
  { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true },
  { id: 'e-shopping', name: '购物', icon: '🛒', color: '#0071e3', type: 'expense', isBuiltin: true },
  { id: 'e-fun', name: '娱乐', icon: '🎮', color: '#af52de', type: 'expense', isBuiltin: true },
  { id: 'e-home', name: '居住', icon: '🏠', color: '#34c759', type: 'expense', isBuiltin: true },
  { id: 'e-health', name: '医疗', icon: '💊', color: '#ff6482', type: 'expense', isBuiltin: true },
  { id: 'e-other', name: '其他', icon: '📦', color: '#8e8e93', type: 'expense', isBuiltin: true },
]

export const BUILTIN_INCOME: Category[] = [
  { id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true },
  { id: 'i-parttime', name: '兼职', icon: '💼', color: '#0071e3', type: 'income', isBuiltin: true },
  { id: 'i-invest', name: '理财', icon: '📈', color: '#ff9f0a', type: 'income', isBuiltin: true },
  { id: 'i-redpacket', name: '红包', icon: '🧧', color: '#ff3b30', type: 'income', isBuiltin: true },
  { id: 'i-other', name: '其他收入', icon: '🎁', color: '#8e8e93', type: 'income', isBuiltin: true },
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

export function sortByUsage(cats: Category[], usage: Map<string, number>): Category[] {
  return [...cats].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0))
}
