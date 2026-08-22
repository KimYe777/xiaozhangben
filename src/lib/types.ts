export type TxType = 'expense' | 'income'
export interface Tx {
  id: string
  type: TxType
  amountFen: number
  categoryId: string
  note: string
  timestamp: number
}
export interface Category {
  id: string
  name: string
  icon: string
  color: string
  type: TxType
  isBuiltin: boolean
  sortOrder: number
}
export interface Meta {
  key: 'main'
  lastBackupAt: number
  firstUsedAt: number
  schemaVersion: number
}
export type NewTxInput = Omit<Tx, 'id'>
