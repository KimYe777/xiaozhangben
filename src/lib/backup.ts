import { normalizeCategorySortOrders } from './categories'
import type { Tx, Category } from './types'

export const BACKUP_SCHEMA_VERSION = 1

export interface BackupFile {
  app: 'xiaozhangben'
  schemaVersion: number
  exportedAt: number
  categories: Category[]
  transactions: Tx[]
  lastBackupAt: number
}

const INVALID = '文件不是有效的账本备份'
const VERSION_MISMATCH = '备份文件版本不兼容，请更新应用后再导入'

function isTx(v: unknown): v is Tx {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string'
    && (o.type === 'expense' || o.type === 'income')
    && typeof o.amountFen === 'number'
    && Number.isInteger(o.amountFen)
    && o.amountFen > 0
    && typeof o.categoryId === 'string'
    && typeof o.note === 'string'
    && typeof o.timestamp === 'number'
    && Number.isFinite(o.timestamp)
}

function isCategory(v: unknown): v is Category {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string'
    && typeof o.name === 'string'
    && typeof o.icon === 'string'
    && typeof o.color === 'string'
    && (o.type === 'expense' || o.type === 'income')
    && typeof o.isBuiltin === 'boolean'
    && (o.sortOrder === undefined || (typeof o.sortOrder === 'number' && Number.isInteger(o.sortOrder) && o.sortOrder >= 0))
}

function hasDuplicateIds(items: Array<{ id: string }>): boolean {
  return new Set(items.map(item => item.id)).size !== items.length
}

export function buildBackup(categories: Category[], transactions: Tx[], _lastBackupAt: number): BackupFile {
  const exportedAt = Date.now()
  return {
    app: 'xiaozhangben',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    categories,
    transactions,
    lastBackupAt: exportedAt,
  }
}

export function backupToJson(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

export function parseBackup(json: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error(INVALID)
  }
  if (typeof raw !== 'object' || raw === null) throw new Error(INVALID)
  const o = raw as Record<string, unknown>
  if (o.app !== 'xiaozhangben') throw new Error(INVALID)
  if (o.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new Error(VERSION_MISMATCH)
  if (!Array.isArray(o.categories) || !o.categories.every(isCategory) || hasDuplicateIds(o.categories)) throw new Error(INVALID)
  if (!Array.isArray(o.transactions) || !o.transactions.every(isTx) || hasDuplicateIds(o.transactions)) throw new Error(INVALID)
  if (typeof o.exportedAt !== 'number' || !Number.isFinite(o.exportedAt)
    || typeof o.lastBackupAt !== 'number' || !Number.isFinite(o.lastBackupAt)) throw new Error(INVALID)
  return {
    app: 'xiaozhangben',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: o.exportedAt,
    categories: normalizeCategorySortOrders(o.categories as Category[]),
    transactions: o.transactions,
    lastBackupAt: o.lastBackupAt,
  }
}

export function backupFilename(exportedAt: number): string {
  const d = new Date(exportedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `小账本备份-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`
}
