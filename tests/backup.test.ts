import { describe, it, expect, vi } from 'vitest'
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

  it('拒绝非有限交易时间和导出时间', () => {
    const infiniteTx = backupToJson(buildBackup([], [tx], 0)).replace('"timestamp": 1', '"timestamp": 1e400')
    expect(() => parseBackup(infiniteTx)).toThrow('文件不是有效的账本备份')

    const infiniteExport = JSON.stringify(buildBackup([], [], 0)).replace(/"exportedAt":\s*\d+/, '"exportedAt": 1e400')
    expect(() => parseBackup(infiniteExport)).toThrow('文件不是有效的账本备份')
  })

  it('拒绝重复交易 ID 和重复分类 ID', () => {
    const duplicateTx = buildBackup([], [tx, { ...tx }], 0)
    expect(() => parseBackup(backupToJson(duplicateTx))).toThrow('文件不是有效的账本备份')

    const category = {
      id: 'custom', name: '自定义', icon: '📦', color: '#000000', type: 'expense' as const, isBuiltin: false, sortOrder: 0,
    }
    const duplicateCategory = buildBackup([category, { ...category }], [], 0)
    expect(() => parseBackup(backupToJson(duplicateCategory))).toThrow('文件不是有效的账本备份')
  })

  it('旧 v1 分类缺少 sortOrder 时按文件顺序确定性补齐', () => {
    const categories = [
      { id: 'custom-b', name: '第二', icon: '2️⃣', color: '#222222', type: 'expense', isBuiltin: false },
      { id: 'custom-a', name: '第一', icon: '1️⃣', color: '#111111', type: 'expense', isBuiltin: false },
    ]
    const parsed = parseBackup(JSON.stringify({ ...buildBackup([], [], 0), categories }))
    expect(parsed.categories.map(category => ({ id: category.id, sortOrder: category.sortOrder })))
      .toEqual([{ id: 'custom-b', sortOrder: 0 }, { id: 'custom-a', sortOrder: 1 }])
  })

  it('导出文件的 lastBackupAt 使用本次 exportedAt', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_777_777)
    const backup = buildBackup([], [], 123)
    expect(backup.exportedAt).toBe(1_777_777)
    expect(backup.lastBackupAt).toBe(1_777_777)
    vi.restoreAllMocks()
  })
})

describe('backupFilename', () => {
  it('含日期', () => {
    const ts = new Date(2026, 7, 21, 12).getTime()
    expect(backupFilename(ts)).toBe('小账本备份-2026-08-21.json')
  })
})
