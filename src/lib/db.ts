import { openDB, type IDBPDatabase } from 'idb'
import type { Tx, Category, Meta } from './types'

export const DB_NAME = 'xiaozhangben'
export const DB_VERSION = 1

export type LedgerDB = IDBPDatabase

export function openLedger(): Promise<LedgerDB> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('transactions')) {
        db.createObjectStore('transactions', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' })
      }
    },
  })
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function loadTxs(db: LedgerDB): Promise<Tx[]> {
  return db.getAll('transactions') as Promise<Tx[]>
}

export async function loadCategories(db: LedgerDB): Promise<Category[]> {
  return db.getAll('categories') as Promise<Category[]>
}

export async function loadMeta(db: LedgerDB): Promise<Meta | undefined> {
  return (await db.get('meta', 'main')) as Meta | undefined
}

export async function putTx(db: LedgerDB, tx: Tx): Promise<void> {
  await db.put('transactions', tx)
}

export async function putTxs(db: LedgerDB, txs: Tx[]): Promise<void> {
  const tx = db.transaction('transactions', 'readwrite')
  for (const t of txs) void tx.store.put(t)
  await tx.done
}

export async function deleteTx(db: LedgerDB, id: string): Promise<void> {
  await db.delete('transactions', id)
}

export async function putCategory(db: LedgerDB, cat: Category): Promise<void> {
  await db.put('categories', cat)
}

export async function deleteCategory(db: LedgerDB, id: string): Promise<void> {
  await db.delete('categories', id)
}

export async function putMeta(db: LedgerDB, meta: Meta): Promise<void> {
  await db.put('meta', meta)
}

export async function clearTxs(db: LedgerDB): Promise<void> {
  await db.clear('transactions')
}

export async function clearCategories(db: LedgerDB): Promise<void> {
  await db.clear('categories')
}
