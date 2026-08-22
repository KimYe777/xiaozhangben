import { describe, it, expect } from 'vitest'
import type { Tx, Meta, NewTxInput } from '../src/lib/types'

describe('types', () => {
  it('Meta key is fixed to main', () => {
    const m: Meta = { key: 'main', lastBackupAt: 0, firstUsedAt: 0, schemaVersion: 1 }
    expect(m.key).toBe('main')
  })
  it('NewTxInput excludes id', () => {
    const input: NewTxInput = { type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: Date.now() }
    // @ts-expect-error id 不应存在
    input.id
    expect(input.amountFen).toBe(100)
  })
  it('Tx requires id', () => {
    const tx: Tx = { id: 'a', type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: 1 }
    expect(tx.id).toBe('a')
  })
})
