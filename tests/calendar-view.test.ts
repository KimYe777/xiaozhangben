// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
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
    const w = mount(CalendarView)
    expect(w.findAll('.day-cell')).toHaveLength(42)
    expect(w.text()).toContain('本月支出')
    expect(w.text()).toContain('¥12.50')
    expect(w.find('.day-cell.today .dot').exists()).toBe(true)
  })

  it('点击有账日期显示该日流水', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
    await ledger.addTx({ type: 'expense', amountFen: 800, categoryId: 'e-commute', note: '地铁', timestamp: new Date(y, m, d, 8).getTime() })
    const w = mount(CalendarView)
    const cell = w.findAll('.day-cell').find(c => c.text().trim() === String(d))
    await cell!.trigger('click')
    expect(w.text()).toContain('地铁')
    expect(w.text()).toContain('¥8.00')
  })

  it('翻月更新标题与合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(CalendarView)
    const before = w.find('.cal-title').text()
    await w.findAll('.nav')[0].trigger('click')
    const after = w.find('.cal-title').text()
    expect(after).not.toBe(before)
  })
})
