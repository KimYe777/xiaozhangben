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

describe('EntryView 批量', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('加行→输金额→选分类→全部保存', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    // 切到批量
    const modeBtns = w.findAll('.mode-switch button')
    await modeBtns[1].trigger('click')
    // 初始无行，合计为 0
    expect(w.text()).toContain('共 0 笔')

    // 加两行
    await w.find('.add-row').trigger('click')
    await w.find('.add-row').trigger('click')
    const rows = w.findAll('.batch-row')
    expect(rows).toHaveLength(2)

    // 第一行输入金额 3 → 自动激活第一行；键盘再按 '.' 和 '5' → 3.5 元
    const amountInput = rows[0].find('input')
    await amountInput.setValue('3')
    const keys = w.findAll('.key')
    await keys.find(k => k.text() === '.')!.trigger('click')
    await keys.find(k => k.text() === '5')!.trigger('click')

    // 第一行仍是激活行 → 底部 CategoryGrid 选中「餐饮」（e-food）
    const cats = w.findAll('.batch-cat-grid .cat')
    await cats[1].trigger('click')

    // 第二行金额 18.5（激活行切到第二行，不影响第一行已选分类）
    const amountInput2 = rows[1].find('input')
    await amountInput2.setValue('18.5')

    expect(w.text()).toContain('共 2 笔')

    await w.find('.btn-save-all').trigger('click')
    // 竞态同 Task 10 注意：addMany 等待 idb 落库后才更新 state
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(2))
    const amounts = ledger.state.txs.map(t => t.amountFen).sort((a, b) => a - b)
    expect(amounts).toEqual([350, 1850])
    const food = ledger.state.txs.find(t => t.amountFen === 350)
    expect(food?.categoryId).toBe('e-food')
    // 保存后清空
    await vi.waitFor(() => expect(w.text()).toContain('共 0 笔'))
  })

  it('0 行时保存按钮禁用', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    expect(w.find('.btn-save-all').attributes('disabled')).toBeDefined()
  })

  it('手输金额最多两位小数', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    const input = w.find('.row-amount')
    await input.setValue('1.999')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(w.text()).toContain('共 0 笔')
    await input.setValue('1.99')
    expect((input.element as HTMLInputElement).value).toBe('1.99')
    expect(w.text()).toContain('共 1 笔')
  })

  it('非活动收入行显示收入分类与绿色状态', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    await w.find('.add-row').trigger('click') // 第二行为当前活动支出行
    const first = w.findAll('.batch-row')[0]
    await first.find('.row-type').trigger('click') // 第一行切为收入，但不激活
    expect(first.find('.row-cat').text()).toContain('工资')
    expect(first.find('.row-cat').classes()).toContain('income')
    expect(first.find('.row-amount').classes()).toContain('income')
  })

  it('连续点击全部保存不会重复写入', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    await w.find('.row-amount').setValue('8.88')
    const save = w.find('.btn-save-all')
    await Promise.all([save.trigger('click'), save.trigger('click')])
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
  })
})
