import { openDB, type IDBPDatabase } from 'idb'
import { BUILTIN_CATEGORIES, normalizeCategorySortOrders } from './categories'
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

export interface LedgerSnapshot {
  transactions: Tx[]
  categories: Category[]
  meta: Meta
}

function firstUsedAtOf(transactions: Tx[], meta: Partial<Meta> | undefined, now: number): number {
  if (typeof meta?.firstUsedAt === 'number' && Number.isFinite(meta.firstUsedAt)) return meta.firstUsedAt
  const timestamps = transactions.map(transaction => transaction.timestamp).filter(Number.isFinite)
  if (timestamps.length > 0) return Math.min(...timestamps)
  if (typeof meta?.lastBackupAt === 'number' && Number.isFinite(meta.lastBackupAt) && meta.lastBackupAt > 0) {
    return meta.lastBackupAt
  }
  return now
}

async function abortAndRethrow(transaction: ReturnType<LedgerDB['transaction']>, cause: unknown): Promise<never> {
  try {
    transaction.abort()
  } catch {
    // 请求错误可能已经自动终止了事务。
  }
  try {
    await transaction.done
  } catch {
    // 等待回滚完成后再把原始错误交给调用方。
  }
  throw cause
}

export async function initializeLedger(db: LedgerDB, now = Date.now()): Promise<LedgerSnapshot> {
  const transaction = db.transaction(['transactions', 'categories', 'meta'], 'readwrite')
  try {
    const transactionStore = transaction.objectStore('transactions')
    const categoryStore = transaction.objectStore('categories')
    const metaStore = transaction.objectStore('meta')
    const [transactions, storedCategories, storedMeta] = await Promise.all([
      transactionStore.getAll() as Promise<Tx[]>,
      categoryStore.getAll() as Promise<Category[]>,
      metaStore.get('main') as Promise<Meta | undefined>,
    ])

    const categories = storedCategories.map(category => ({ ...category }))
    const ids = new Set(categories.map(category => category.id))
    for (const builtin of BUILTIN_CATEGORIES) {
      if (!ids.has(builtin.id)) categories.push({ ...builtin })
    }
    const normalizedCategories = normalizeCategorySortOrders(categories)
    for (const category of normalizedCategories) await categoryStore.put(category)

    const meta: Meta = {
      key: 'main',
      lastBackupAt: typeof storedMeta?.lastBackupAt === 'number' && Number.isFinite(storedMeta.lastBackupAt)
        ? storedMeta.lastBackupAt
        : 0,
      firstUsedAt: firstUsedAtOf(transactions, storedMeta, now),
      schemaVersion: 1,
    }
    await metaStore.put(meta)
    await transaction.done
    return { transactions, categories: normalizedCategories, meta }
  } catch (cause) {
    return abortAndRethrow(transaction, cause)
  }
}

export async function replaceLedgerAtomically(
  db: LedgerDB,
  categories: Category[],
  transactions: Tx[],
  meta: Meta,
): Promise<void> {
  const transaction = db.transaction(['transactions', 'categories', 'meta'], 'readwrite')
  try {
    const transactionStore = transaction.objectStore('transactions')
    const categoryStore = transaction.objectStore('categories')
    const metaStore = transaction.objectStore('meta')
    await Promise.all([transactionStore.clear(), categoryStore.clear(), metaStore.clear()])
    for (const category of categories) await categoryStore.put(category)
    for (const entry of transactions) await transactionStore.put(entry)
    await metaStore.put(meta)
    await transaction.done
  } catch (cause) {
    return abortAndRethrow(transaction, cause)
  }
}

export async function mergeCategoryAtomically(
  db: LedgerDB,
  categoryId: string,
  fallbackId: string,
): Promise<void> {
  const transaction = db.transaction(['transactions', 'categories'], 'readwrite')
  try {
    const transactionStore = transaction.objectStore('transactions')
    const categoryStore = transaction.objectStore('categories')
    const transactions = await transactionStore.getAll() as Tx[]
    await categoryStore.delete(categoryId)
    for (const entry of transactions) {
      if (entry.categoryId === categoryId) await transactionStore.put({ ...entry, categoryId: fallbackId })
    }
    await transaction.done
  } catch (cause) {
    return abortAndRethrow(transaction, cause)
  }
}
