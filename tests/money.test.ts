import { describe, it, expect } from 'vitest'
import { appendKey, removeKey, amountStrToFen, formatFen, formatYuan } from '../src/lib/money'

describe('appendKey', () => {
  it('空串追加数字', () => expect(appendKey('', '1')).toBe('1'))
  it('空串点号得 0.', () => expect(appendKey('', '.')).toBe('0.'))
  it('0 后按 5 直接替换', () => expect(appendKey('0', '5')).toBe('5'))
  it('只允许一个小数点', () => expect(appendKey('1.5', '.')).toBe('1.5'))
  it('小数最多两位', () => expect(appendKey('1.55', '6')).toBe('1.55'))
  it('整数最多七位', () => expect(appendKey('1234567', '8')).toBe('1234567'))
  it('非法键原样返回', () => expect(appendKey('1', 'a')).toBe('1'))
  it('连续输入', () => {
    let s = appendKey('', '1')
    s = appendKey(s, '2')
    s = appendKey(s, '.')
    s = appendKey(s, '5')
    expect(s).toBe('12.5')
  })
})

describe('removeKey', () => {
  it('删除末位', () => expect(removeKey('12.5')).toBe('12.'))
  it('空串安全', () => expect(removeKey('')).toBe(''))
})

describe('amountStrToFen', () => {
  it('空串为 0', () => expect(amountStrToFen('')).toBe(0))
  it('点号串为 0', () => expect(amountStrToFen('.')).toBe(0))
  it('非法字符串为 0', () => expect(amountStrToFen('abc')).toBe(0))
  it('0 为 0', () => expect(amountStrToFen('0')).toBe(0))
  it('负数为 0', () => expect(amountStrToFen('-5')).toBe(0))
  it('12.3 转为 1230 分', () => expect(amountStrToFen('12.3')).toBe(1230))
  it('12.345 四舍五入', () => expect(amountStrToFen('12.345')).toBe(1235))
  it('1.005 精确四舍五入为 101 分', () => expect(amountStrToFen('1.005')).toBe(101))
  it('整数', () => expect(amountStrToFen('3')).toBe(300))
})

describe('formatFen / formatYuan', () => {
  it('formatFen 补零', () => expect(formatFen(1234)).toBe('12.34'))
  it('formatYuan 千分位', () => expect(formatYuan(123456)).toBe('1,234.56'))
  it('formatYuan 负零容忍：0 分显示 0.00', () => expect(formatYuan(0)).toBe('0.00'))
})
