import { describe, it, expect } from 'vitest'
import {
  BACKUP_SCHEMA_VERSION, buildBackup, backupToJson, parseBackup, backupFilename,
} from '../src/lib/backup'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'
import type { Tx } from '../src/lib/types'

const tx: Tx = { id: 'a', type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: 1 }

describe('buildBackup / backupToJson / parseBackup', () => {
  it('往返一致', () => {
    const b = buildBackup(BUILTIN_CATEGORIES, [tx], 0)
    const parsed = parseBackup(backupToJson(b))
    expect(parsed.app).toBe('xiaozhangben')
    expect(parsed.schemaVersion).toBe(BACKUP_SCHEMA_VERSION)
    expect(parsed.transactions).toEqual([tx])
    expect(parsed.categories).toEqual(BUILTIN_CATEGORIES)
  })
  it('非 JSON 报错', () => {
    expect(() => parseBackup('不是json')).toThrow('文件不是有效的账本备份')
  })
  it('app 标记不符报错', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'other' }))).toThrow('文件不是有效的账本备份')
  })
  it('schemaVersion 不符报错', () => {
    const b = { ...buildBackup([], [], 0), schemaVersion: 999 }
    expect(() => parseBackup(JSON.stringify(b))).toThrow('备份文件版本不兼容，请更新应用后再导入')
  })
  it('交易字段损坏报错', () => {
    const b = buildBackup([], [{ id: 'x', type: 'expense', amountFen: -5, categoryId: '', note: '', timestamp: 1 }], 0)
    expect(() => parseBackup(backupToJson(b))).toThrow('文件不是有效的账本备份')
  })
  it('分类字段损坏报错', () => {
    const bad = { ...buildBackup([], [], 0), categories: [{ id: 1 }] }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('文件不是有效的账本备份')
  })
})

describe('backupFilename', () => {
  it('含日期', () => {
    const ts = new Date(2026, 7, 21, 12).getTime()
    expect(backupFilename(ts)).toBe('小账本备份-2026-08-21.json')
  })
})
