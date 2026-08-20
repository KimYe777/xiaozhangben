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
  // 十进制精确解析并舍入到分；浮点乘法对部分三位小数会静默少算 1 分（如 1.005*100=100.499…）
  const m = /^(\d+)(?:\.(\d*))?$/.exec(s)
  if (!m) return 0
  const intPart = Number(m[1])
  const decPart = (m[2] ?? '').padEnd(3, '0').slice(0, 3)
  return intPart * 100 + Math.round(parseInt(decPart, 10) / 10)
}

export function formatFen(fen: number): string {
  return (fen / 100).toFixed(2)
}

export function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
