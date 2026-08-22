import { describe, it, expect } from 'vitest'
import {
  DAY_MS, dateKey, todayKey, keyToDate, addDays, monthKeyOf, yearMonthOf,
  addMonths, weekdayCn, fmtCn, monthGrid, lastNDayKeys, nowTimeOfDayMs, tsOf,
} from '../src/lib/date'
import * as dateLib from '../src/lib/date'

describe('dateKey', () => {
  it('格式化为 YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 7, 20, 8, 30).getTime())).toBe('2026-08-20')
  })
})

describe('addDays', () => {
  it('跨月进位', () => expect(addDays('2026-08-31', 1)).toBe('2026-09-01'))
  it('跨月退位', () => expect(addDays('2026-08-01', -1)).toBe('2026-07-31'))
  it('跨年', () => expect(addDays('2026-01-01', -1)).toBe('2025-12-31'))
})

describe('addMonths', () => {
  it('月份加一', () => expect(addMonths('2026-08-01', 1)).toBe('2026-09-01'))
  it('跨年', () => expect(addMonths('2026-01-01', -1)).toBe('2025-12-01'))
})

describe('weekdayCn / fmtCn', () => {
  it('2026-08-20 是星期四', () => expect(weekdayCn('2026-08-20')).toBe('星期四'))
  it('fmtCn', () => expect(fmtCn('2026-08-20')).toBe('8月20日'))
})

describe('monthGrid', () => {
  it('固定 42 格', () => expect(monthGrid(2026, 8).length).toBe(42))
  it('2026-08 前 5 格空白（8/1 是周六）', () => {
    const cells = monthGrid(2026, 8)
    expect(cells.slice(0, 5).every(c => c.day === 0)).toBe(true)
    expect(cells[5].key).toBe('2026-08-01')
  })
  it('周一起始：8/3（周一）在第 8 格', () => {
    const cells = monthGrid(2026, 8)
    expect(cells[7].key).toBe('2026-08-03')
  })
  it('2026-02 平年 28 天', () => {
    const cells = monthGrid(2026, 2)
    expect(cells.filter(c => c.day > 0).length).toBe(28)
  })
})

describe('lastNDayKeys', () => {
  it('升序且含 endKey', () => {
    const keys = lastNDayKeys(3, '2026-08-20')
    expect(keys).toEqual(['2026-08-18', '2026-08-19', '2026-08-20'])
  })
})

describe('tsOf / nowTimeOfDayMs', () => {
  it('tsOf 落在指定日', () => {
    const ts = tsOf('2026-08-20', 0)
    expect(dateKey(ts)).toBe('2026-08-20')
  })
  it('nowTimeOfDayMs 在一天范围内', () => {
    const t = nowTimeOfDayMs()
    expect(t).toBeGreaterThanOrEqual(0)
    expect(t).toBeLessThan(DAY_MS)
  })

  it('DST 跳变日仍按本地时分秒构造而不是从午夜增加固定毫秒', () => {
    const previousTz = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      const ts = tsOf('2026-03-08', 12 * 60 * 60 * 1000)
      const local = new Date(ts)
      expect([local.getFullYear(), local.getMonth() + 1, local.getDate(), local.getHours()])
        .toEqual([2026, 3, 8, 12])
    } finally {
      process.env.TZ = previousTz
    }
  })
})

describe('isValidDateKey', () => {
  it('只接受真实存在且严格为 YYYY-MM-DD 的本地日期', () => {
    const isValidDateKey = (dateLib as { isValidDateKey?: (key: string) => boolean }).isValidDateKey
    expect(typeof isValidDateKey).toBe('function')
    expect(['', '2026-2-03', '2026-02-30', '2026-13-01', 'not-a-date'].map(key => isValidDateKey?.(key)))
      .toEqual([false, false, false, false, false])
    expect(isValidDateKey?.('2024-02-29')).toBe(true)
  })
})

describe('keyToDate / monthKeyOf / yearMonthOf / todayKey', () => {
  it('keyToDate 往返', () => expect(dateKey(keyToDate('2026-08-20').getTime())).toBe('2026-08-20'))
  it('monthKeyOf', () => expect(monthKeyOf('2026-08-20')).toBe('2026-08'))
  it('yearMonthOf', () => expect(yearMonthOf('2026-08-20')).toEqual({ year: 2026, month: 8 }))
  it('todayKey 格式', () => expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
})
