import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  DB_NAME, openLedger, newId, loadTxs, loadCategories, loadMeta,
  putTx, putTxs, deleteTx, putCategory, deleteCategory, putMeta, clearTxs, clearCategories,
} from '../src/lib/db'
import type { Tx, Category, Meta } from '../src/lib/types'

const tx1: Tx = { id: 't1', type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: 1 }
const tx2: Tx = { id: 't2', type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: 2 }
const cat: Category = {
  id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true, sortOrder: 1,
}

beforeEach(async () => {
  indexedDB = new IDBFactory() // 每个用例重置数据库
})

describe('db', () => {
  it('openLedger 创建三个 store', async () => {
    const db = await openLedger()
    expect(db.name).toBe(DB_NAME)
    expect(db.objectStoreNames.contains('transactions')).toBe(true)
    expect(db.objectStoreNames.contains('categories')).toBe(true)
    expect(db.objectStoreNames.contains('meta')).toBe(true)
    db.close()
  })

  it('交易增删查', async () => {
    const db = await openLedger()
    await putTx(db, tx1)
    await putTx(db, tx2)
    expect(await loadTxs(db)).toHaveLength(2)
    await deleteTx(db, 't1')
    expect((await loadTxs(db)).map(t => t.id)).toEqual(['t2'])
    db.close()
  })

  it('putTxs 批量写入', async () => {
    const db = await openLedger()
    await putTxs(db, [tx1, tx2])
    expect(await loadTxs(db)).toHaveLength(2)
    db.close()
  })

  it('分类增删', async () => {
    const db = await openLedger()
    await putCategory(db, cat)
    expect(await loadCategories(db)).toEqual([cat])
    await deleteCategory(db, 'e-food')
    expect(await loadCategories(db)).toEqual([])
    db.close()
  })

  it('clearCategories 清空分类', async () => {
    const db = await openLedger()
    await putCategory(db, cat)
    await clearCategories(db)
    expect(await loadCategories(db)).toEqual([])
    db.close()
  })

  it('meta 存取与清除', async () => {
    const db = await openLedger()
    expect(await loadMeta(db)).toBeUndefined()
    const meta: Meta = { key: 'main', lastBackupAt: 123, firstUsedAt: 100, schemaVersion: 1 }
    await putMeta(db, meta)
    expect(await loadMeta(db)).toEqual(meta)
    await putTxs(db, [tx1])
    await clearTxs(db)
    expect(await loadTxs(db)).toEqual([])
    db.close()
  })

  it('newId 唯一且非空', () => {
    const a = newId(), b = newId()
    expect(a).toBeTruthy()
    expect(a).not.toBe(b)
  })
})
