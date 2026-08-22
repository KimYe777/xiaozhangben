// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import StatsView from '../src/views/StatsView.vue'
import { backupPanelOpen, useLedger } from '../src/stores/ledger'

const chartMock = vi.hoisted(() => ({
  setOption: vi.fn(),
  resize: vi.fn(),
  dispose: vi.fn(),
}))

vi.mock('echarts/core', () => ({
  init: () => chartMock,
  use: vi.fn(),
}))

describe('StatsView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
    chartMock.setOption.mockClear()
    chartMock.resize.mockClear()
    backupPanelOpen.value = false
  })

  it('switches among the three statistic views', async () => {
    const ledger = useLedger()
    await ledger.init()
    const wrapper = mount(StatsView)
    const tabs = wrapper.findAll('.sub-tab')

    expect(tabs).toHaveLength(3)
    await tabs[1].trigger('click')
    expect(tabs[1].classes()).toContain('on')

    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series.map((series: { type: string }) => series.type)).toEqual(['bar', 'bar', 'line'])
    expect(option.legend.data).toEqual(['支出', '收入', '结余'])
    expect(notMerge).toBe(true)
  })

  it('switches category breakdown between expense and income', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const timestamp = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'income', amountFen: 2500, categoryId: 'i-parttime', note: '', timestamp })
    const wrapper = mount(StatsView)
    await wrapper.findAll('.sub-tab')[2].trigger('click')
    const buttons = wrapper.findAll('.cat-type-switch button')

    expect(buttons).toHaveLength(2)
    await buttons[1].trigger('click')
    expect(buttons[1].classes()).toContain('on')

    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series[0].type).toBe('pie')
    expect(option.series[0].data).toEqual([
      { name: '兼职', value: 25, itemStyle: { color: '#0071e3' } },
    ])
    expect(notMerge).toBe(true)
  })

  it('opens the backup panel from the gear button', async () => {
    const ledger = useLedger()
    await ledger.init()
    const wrapper = mount(StatsView)

    await wrapper.find('.gear').trigger('click')
    expect(backupPanelOpen.value).toBe(true)
  })

  it('uses yuan values for the 30-day chart and replaces old chart options', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const timestamp = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1250, categoryId: 'e-food', note: '', timestamp })
    mount(StatsView)

    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series[0].data[29]).toBe(12.5)
    expect(option.yAxis.axisLabel.formatter(12.5)).toBe('12.5')
    expect(notMerge).toBe(true)
  })

  it('首次从隐藏切到可见后等待 DOM 更新再 resize', async () => {
    const ledger = useLedger()
    await ledger.init()
    const wrapper = mount(StatsView, { props: { active: false } })
    expect(chartMock.resize).not.toHaveBeenCalled()
    await wrapper.setProps({ active: true })
    await flushPromises()
    expect(chartMock.resize).toHaveBeenCalledTimes(1)
  })

  it('分类图在 canvas 外显示分类、金额和百分比，legend 同步提供金额占比', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const timestamp = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 2500, categoryId: 'e-food', note: '', timestamp })
    await ledger.addTx({ type: 'expense', amountFen: 7500, categoryId: 'e-shopping', note: '', timestamp: timestamp + 1 })
    const wrapper = mount(StatsView)
    await wrapper.findAll('.sub-tab')[2].trigger('click')

    const rows = wrapper.findAll('.category-summary-row').map(row => row.attributes('aria-label'))
    expect(rows).toEqual(['购物 ¥75.00 75.0%', '餐饮 ¥25.00 25.0%'])
    const calls = chartMock.setOption.mock.calls
    const [option] = calls[calls.length - 1]
    expect(option.legend.formatter('餐饮')).toBe('餐饮 ¥25.00 · 25.0%')
  })

  it('分类图没有数据时显示可读空状态', async () => {
    const ledger = useLedger()
    await ledger.init()
    const wrapper = mount(StatsView)
    await wrapper.findAll('.sub-tab')[2].trigger('click')
    expect(wrapper.find('.category-empty').text()).toBe('本月暂无支出记录')
  })
})
