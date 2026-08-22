// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TabBar from '../src/components/TabBar.vue'
import MoneyKeypad from '../src/components/MoneyKeypad.vue'
import CategoryGrid from '../src/components/CategoryGrid.vue'
import SummaryBar from '../src/components/SummaryBar.vue'
import { BUILTIN_EXPENSE } from '../src/lib/categories'

describe('TabBar', () => {
  it('渲染 4 个 tab 并触发 select', async () => {
    const w = mount(TabBar, { props: { active: 'day' } })
    const items = w.findAll('.tab-item')
    expect(items).toHaveLength(4)
    expect(items[1].classes()).toContain('active')
    await items[2].trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['calendar'])
  })
})

describe('MoneyKeypad', () => {
  it('点数字与退格触发 key 事件', async () => {
    const w = mount(MoneyKeypad)
    const keys = w.findAll('.key')
    const btn5 = keys.find(k => k.text() === '5')
    await btn5!.trigger('click')
    expect(w.emitted('key')?.[0]).toEqual(['5'])
    const back = keys.find(k => k.text() === '⌫')
    await back!.trigger('click')
    expect(w.emitted('key')?.[1]).toEqual(['back'])
  })
})

describe('CategoryGrid', () => {
  it('默认显示 8 个，点更多展开全部', async () => {
    // 7 内置 + 2 自定义 = 9 > max 8，才会出现「更多」格子
    const cats = [
      ...BUILTIN_EXPENSE,
      { id: 'c-x', name: '自定义', icon: '☕', color: '#000', type: 'expense' as const, isBuiltin: false, sortOrder: 7 },
      { id: 'c-y', name: '自定义2', icon: '🍵', color: '#000', type: 'expense' as const, isBuiltin: false, sortOrder: 8 },
    ]
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: cats, selectedId: null } })
    expect(w.findAll('.cat')).toHaveLength(9) // 8 + 更多
    expect(w.text()).not.toContain('自定义2') // 折叠态仅见前 8 个（评审裁决补强：锁住展开行为）
    await w.find('.cat-more').trigger('click')
    expect(w.findAll('.cat')).toHaveLength(9) // 展开后 9 个分类格子（更多按钮隐藏）
    expect(w.find('.cat-more').exists()).toBe(false)
    expect(w.text()).toContain('自定义2')
  })
  it('点击分类触发 select', async () => {
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: BUILTIN_EXPENSE, selectedId: null } })
    await w.findAll('.cat')[0].trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['e-commute'])
  })
  it('选中样式', () => {
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: BUILTIN_EXPENSE, selectedId: 'e-food' } })
    expect(w.findAll('.cat')[1].classes()).toContain('selected')
  })
})

describe('SummaryBar', () => {
  it('三栏数值与符号', () => {
    const w = mount(SummaryBar, { props: { expense: 2550, income: 800000 } })
    const text = w.text()
    expect(text).toContain('支出')
    expect(text).toContain('¥25.50')
    expect(text).toContain('¥8,000.00')
    expect(text).toContain('结余')
  })

  it('负结余保留负号，零结余不显示负号', async () => {
    const w = mount(SummaryBar, { props: { expense: 2550, income: 1000 } })
    const balance = w.findAll('.item')[2]
    expect(balance.text()).toContain('-¥15.50')
    expect(balance.attributes('aria-label')).toBe('结余为负 15.50 元')

    await w.setProps({ expense: 1000, income: 1000 })
    expect(balance.text()).toContain('¥0.00')
    expect(balance.text()).not.toContain('-¥')
    expect(balance.attributes('aria-label')).toBe('结余为零 0.00 元')
  })
})
