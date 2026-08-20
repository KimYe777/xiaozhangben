export function appendKey(cur: string, key: string): string {
  if (key === '.') {
    if (cur.includes('.')) return cur
    return cur === '' ? '0.' : cur + '.'
  }
  if (!/^\d$/.test(key)) return cur
  if (cur === '0') return key
  const [int, dec] = cur.split('.')
  if (dec !== undefined) {
    if (dec.length >= 2) return cur
    return cur + key
  }
  if (int.length >= 7) return cur
  return cur + key
}

export function removeKey(cur: string): string {
  return cur.slice(0, -1)
}

export function amountStrToFen(s: string): number {
  if (s === '' || s === '.') return 0
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 100)
}

export function formatFen(fen: number): string {
  return (fen / 100).toFixed(2)
}

export function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
