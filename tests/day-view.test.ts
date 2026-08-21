// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DayView from '../src/views/DayView.vue'
import { useLedger } from '../src/stores/ledger'
import { todayKey, fmtCn, addDays, dateKey } from '../src/lib/date'

describe('DayView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('显示当天账目与合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const t1 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: t1 })
    await ledger.addTx({ type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: t1 + 1000 })
    const w = mount(DayView)
    expect(w.text()).toContain('午饭')
    expect(w.text()).toContain('09:00')
    expect(w.text()).toContain('¥3.00')
    expect(w.text()).toContain('¥50.00')
    expect(w.text()).toContain(fmtCn(todayKey()))
  })

  it('点击一笔打开编辑并保存修改', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    expect(w.find('.tx-editor').exists()).toBe(true)
    const noteInput = w.find('.note-input')
    await noteInput.setValue('牛肉面')
    const amtInput = w.find('.amount-input')
    await amtInput.setValue('25')
    await w.findAll('.tx-editor .type-switch button')[1].trigger('click')
    const nextKey = addDays(todayKey(), 1)
    await w.find('.date-input').setValue(nextKey)
    await w.find('.btn-save').trigger('click')
    await vi.waitFor(() => expect(w.find('.tx-editor').exists()).toBe(false))
    expect(ledger.state.txs[0].note).toBe('牛肉面')
    expect(ledger.state.txs[0].amountFen).toBe(2500)
    expect(ledger.state.txs[0].type).toBe('income')
    expect(ledger.state.txs[0].categoryId).toBe('i-salary')
    expect(dateKey(ledger.state.txs[0].timestamp)).toBe(nextKey)
    expect(new Date(ledger.state.txs[0].timestamp).getHours()).toBe(9)
  })

  it('编辑金额最多两位小数且日期不能为空', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    const amount = w.find('.amount-input')
    await amount.setValue('1.999')
    expect((amount.element as HTMLInputElement).value).toBe('3.00')
    await w.find('.date-input').setValue('')
    expect(w.find('.btn-save').attributes('disabled')).toBeDefined()
  })

  it('删除需确认并生效', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true))
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    await w.find('.btn-delete').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(0))
    vi.unstubAllGlobals()
  })
})
