// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarView from '../src/views/CalendarView.vue'
import { useLedger } from '../src/stores/ledger'

describe('CalendarView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('渲染月历 42 格与本月合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1250, categoryId: 'e-food', note: '', timestamp: ts })
    await ledger.addTx({ type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: ts + 1000 })
    const w = mount(CalendarView)
    expect(w.findAll('.day-cell')).toHaveLength(42)
    expect(w.text()).toContain('本月支出')
    expect(w.text()).toContain('¥12.50')
    expect(w.find('.day-cell.today .dot.expense').exists()).toBe(true)
    expect(w.find('.day-cell.today .dot.income').exists()).toBe(true)
    expect(w.find('.cal-month-total .summary.dark').exists()).toBe(true)
  })

  it('点击有账日期显示该日流水', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
    await ledger.addTx({ type: 'expense', amountFen: 800, categoryId: 'e-commute', note: '地铁', timestamp: new Date(y, m, d, 8).getTime() })
    const w = mount(CalendarView)
    const cell = w.findAll('.day-cell').find(c => c.find('.day-num').text().trim() === String(d))
    await cell!.trigger('click')
    expect(w.text()).toContain('地铁')
    expect(w.text()).toContain('¥8.00')
  })

  it('选中历史日期后可发起补记并携带日期', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(CalendarView)
    const target = w.findAll('.day-cell').find(cell => cell.find('.day-num').text().trim() === '15')!
    await target.trigger('click')
    await w.find('.record-day').trigger('click')
    const now = new Date()
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-15`
    expect(w.text()).toContain('补记一笔')
    expect(w.emitted('record')?.[0]).toEqual([expected])
  })

  it('翻月更新标题与合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const currentMonthTs = new Date(now.getFullYear(), now.getMonth(), 15, 9).getTime()
    const previousMonthTs = new Date(now.getFullYear(), now.getMonth() - 1, 15, 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1111, categoryId: 'e-food', note: '', timestamp: currentMonthTs })
    await ledger.addTx({ type: 'expense', amountFen: 4321, categoryId: 'e-food', note: '', timestamp: previousMonthTs })
    const w = mount(CalendarView)
    const before = w.find('.cal-title').text()
    expect(w.find('.cal-month-total').text()).toContain('¥11.11')
    expect(w.find('.cal-month-total').text()).not.toContain('¥43.21')
    await w.findAll('.nav')[0].trigger('click') // 上一月
    const after = w.find('.cal-title').text()
    expect(after).not.toBe(before)
    expect(w.find('.day-detail-title').text()).toContain('1日')
    expect(w.find('.cal-month-total').text()).toContain('¥43.21')
    expect(w.find('.cal-month-total').text()).not.toContain('¥11.11')
  })

  it('空白格不可点，日边界正确且删除受确认保护', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const nextStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 100, categoryId: 'e-food', note: '今日边界', timestamp: start })
    await ledger.addTx({ type: 'expense', amountFen: 200, categoryId: 'e-food', note: '次日边界', timestamp: nextStart })
    const w = mount(CalendarView)
    expect(w.find('.day-cell.blank').attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('今日边界')
    expect(w.text()).not.toContain('次日边界')
    await w.find('.tx-row').trigger('click')
    vi.stubGlobal('confirm', vi.fn(() => false))
    await w.find('.btn-delete').trigger('click')
    expect(ledger.state.txs).toHaveLength(2)
    vi.stubGlobal('confirm', vi.fn(() => true))
    await w.find('.btn-delete').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
    vi.unstubAllGlobals()
  })

  it('选中今天时仍保留独立的今天标记', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(CalendarView)
    const today = w.find('.day-cell.today.selected')
    expect(today.exists()).toBe(true)
    expect(today.find('.today-marker').text()).toBe('今天')
  })
})
