export const DAY_MS = 86_400_000

const pad = (n: number) => String(n).padStart(2, '0')

export function dateKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey(): string {
  return dateKey(Date.now())
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const [year, month, day] = key.split('-').map(Number)
  const candidate = new Date(0)
  candidate.setHours(0, 0, 0, 0)
  candidate.setFullYear(year, month - 1, day)
  return candidate.getFullYear() === year
    && candidate.getMonth() === month - 1
    && candidate.getDate() === day
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = keyToDate(key)
  d.setDate(d.getDate() + n)
  return dateKey(d.getTime())
}

export function monthKeyOf(key: string): string {
  return key.slice(0, 7)
}

export function yearMonthOf(key: string): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number)
  return { year: y, month: m }
}

export function addMonths(key: string, n: number): string {
  const { year, month } = yearMonthOf(key)
  const d = new Date(year, month - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
}

const WEEKDAYS_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export function weekdayCn(key: string): string {
  return WEEKDAYS_CN[keyToDate(key).getDay()]
}

export function fmtCn(key: string): string {
  const d = keyToDate(key)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export interface MonthCell { key: string; day: number }

export function monthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(year, month - 1, 1)
  const lead = (first.getDay() + 6) % 7 // 周一开头：周日(0)→6，周一(1)→0
  const days = new Date(year, month, 0).getDate()
  const cells: MonthCell[] = []
  for (let i = 0; i < lead; i++) cells.push({ key: '', day: 0 })
  for (let d = 1; d <= days; d++) cells.push({ key: `${year}-${pad(month)}-${pad(d)}`, day: d })
  while (cells.length < 42) cells.push({ key: '', day: 0 })
  return cells
}

export function lastNDayKeys(n: number, endKey: string): string[] {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) keys.push(addDays(endKey, -i))
  return keys
}

export function nowTimeOfDayMs(): number {
  const now = new Date()
  return now.getHours() * 3_600_000
    + now.getMinutes() * 60_000
    + now.getSeconds() * 1_000
    + now.getMilliseconds()
}

export function tsOf(key: string, timeOfDayMs: number): number {
  if (!isValidDateKey(key) || !Number.isFinite(timeOfDayMs) || timeOfDayMs < 0 || timeOfDayMs >= DAY_MS) {
    return Number.NaN
  }
  const hour = Math.floor(timeOfDayMs / 3_600_000)
  const minute = Math.floor(timeOfDayMs % 3_600_000 / 60_000)
  const second = Math.floor(timeOfDayMs % 60_000 / 1_000)
  const millisecond = Math.floor(timeOfDayMs % 1_000)
  const local = keyToDate(key)
  local.setHours(hour, minute, second, millisecond)
  return local.getTime()
}
