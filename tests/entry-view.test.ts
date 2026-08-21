// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import EntryView from '../src/views/EntryView.vue'
import { useLedger } from '../src/stores/ledger'

describe('EntryView 单笔', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('空金额时保存按钮禁用', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    expect(w.find('.btn-save').attributes('disabled')).toBeDefined()
  })

  it('键盘输入金额并保存一笔', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    const keys = w.findAll('.key')
    const press = async (label: string) => {
      await keys.find(k => k.text() === label)!.trigger('click')
    }
    await press('1')
    await press('2')
    await press('.')
    await press('5')
    await w.find('.btn-save').trigger('click')
    // 修订注记：save() 为异步（等待 idb 落库），trigger 只等 nextTick，直接断言会竞态失败
    // （fake-indexeddb 事务经 setImmediate 宏任务完成）；用 vi.waitFor 等待保存完成
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
    expect(ledger.state.txs[0].amountFen).toBe(1250)
    expect(ledger.state.txs[0].type).toBe('expense')
    expect(w.text()).toContain('已记一笔')
  })

  it('保存后金额清空、分类保留', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    const keys = w.findAll('.key')
    await keys.find(k => k.text() === '5')!.trigger('click')
    // 先点餐饮分类
    const cats = w.findAll('.cat')
    await cats[1].trigger('click') // 餐饮
    await w.find('.btn-save').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
    expect(ledger.state.txs[0].categoryId).toBe('e-food')
    expect(w.find('.amount-display').text()).toContain('0.00')
  })

  it('切换到收入后分类变为收入类', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.find('.type-income').trigger('click')
    const cats = w.findAll('.cat')
    expect(cats[0].text()).toContain('工资')
  })
})
