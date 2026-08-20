import type { Tx, TxType } from './types'
import { dateKey, monthKeyOf } from './date'

export interface TypeTotals { expense: number; income: number }

const emptyTotals = (): TypeTotals => ({ expense: 0, income: 0 })

function add(t: TypeTotals, tx: Tx): TypeTotals {
  if (tx.type === 'expense') t.expense += tx.amountFen
  else t.income += tx.amountFen
  return t
}

export function totalsByType(txs: Tx[]): TypeTotals {
  let t = emptyTotals()
  for (const tx of txs) t = add(t, tx)
  return t
}

export function groupByDay(txs: Tx[]): Map<string, TypeTotals> {
  const m = new Map<string, TypeTotals>()
  for (const tx of txs) {
    const k = dateKey(tx.timestamp)
    m.set(k, add(m.get(k) ?? emptyTotals(), tx))
  }
  return m
}

export function groupByMonth(txs: Tx[]): Map<string, TypeTotals> {
  const m = new Map<string, TypeTotals>()
  for (const tx of txs) {
    const k = monthKeyOf(dateKey(tx.timestamp))
    m.set(k, add(m.get(k) ?? emptyTotals(), tx))
  }
  return m
}

export function txsOfDay(txs: Tx[], key: string): Tx[] {
  return txs.filter(t => dateKey(t.timestamp) === key)
}

export function txsOfMonth(txs: Tx[], month: string): Tx[] {
  return txs.filter(t => monthKeyOf(dateKey(t.timestamp)) === month)
}

export interface CategorySlice { categoryId: string; total: number }

export function categoryBreakdown(txs: Tx[], type: TxType, month: string): CategorySlice[] {
  const m = new Map<string, number>()
  for (const tx of txs) {
    if (tx.type !== type) continue
    if (monthKeyOf(dateKey(tx.timestamp)) !== month) continue
    m.set(tx.categoryId, (m.get(tx.categoryId) ?? 0) + tx.amountFen)
  }
  return [...m.entries()]
    .map(([categoryId, total]) => ({ categoryId, total }))
    .sort((a, b) => b.total - a.total)
}
