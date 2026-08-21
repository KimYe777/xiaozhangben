// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../src/App.vue'
import BackupPanel from '../src/components/BackupPanel.vue'
import CategoryPanel from '../src/components/CategoryPanel.vue'
import { useLedger, backupPanelOpen } from '../src/stores/ledger'
import * as ledgerModule from '../src/stores/ledger'

vi.mock('echarts/core', () => ({
  init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() }),
  use: vi.fn(),
}))

describe('App 组装', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
    backupPanelOpen.value = false
  })

  it('渲染 4 个 tab 并可切换视图且保留记账金额', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(App)
    const items = w.findAll('.tab-item')
    expect(items).toHaveLength(4)
    const five = w.findAll('.key').find(k => k.text() === '5')!
    await five.trigger('click')
    expect(w.find('.amount-display').text()).toContain('5')
    await items[2].trigger('click')
    expect(w.find('.cal').exists()).toBe(true)
    await items[3].trigger('click')
    expect(w.find('.stats').exists()).toBe(true)
    await items[0].trigger('click')
    expect(w.find('.amount-display').text()).toContain('5')
  })

  it('数据疑似丢失时显示危险横幅', async () => {
    const ledger = useLedger()
    await ledger.init()
    ledger.state.meta = { key: 'main', lastBackupAt: Date.now(), schemaVersion: 1 }
    ledger.state.dataLossSuspected = true
    const w = mount(App)
    expect(w.find('.banner.danger').exists()).toBe(true)
    expect(w.text()).toContain('恢复备份')
  })

  it('账本 ready 前不挂载视图，初始化后再显示记账页', async () => {
    const ledger = useLedger()
    const w = mount(App)
    expect(w.find('.entry').exists()).toBe(false)
    expect(w.text()).toContain('正在加载账本')
    await vi.waitFor(() => expect(ledger.state.ready).toBe(true))
    await vi.waitFor(() => expect(w.find('.entry').exists()).toBe(true))
    expect(w.find('.cat.selected').exists()).toBe(true)
  })
})

describe('BackupPanel', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
    backupPanelOpen.value = false
  })

  it('导出按钮调用导出', async () => {
    const ledger = useLedger()
    await ledger.init()
    const exportSpy = vi.spyOn(ledger, 'exportBackup').mockResolvedValue()
    vi.spyOn(ledgerModule, 'useLedger').mockReturnValue(ledger)
    const w = mount(BackupPanel, { props: { open: true } })
    await w.find('.btn-export').trigger('click')
    expect(exportSpy).toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it('导入损坏文件显示错误', async () => {
    const ledger = useLedger()
    await ledger.init()
    vi.stubGlobal('confirm', vi.fn(() => true))
    const w = mount(BackupPanel, { props: { open: true } })
    const input = w.find('input[type="file"]')
    const bad = new File(['垃圾内容'], 'bad.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { value: [bad] })
    await input.trigger('change')
    await vi.waitFor(() => expect(w.text()).toContain('文件不是有效的账本备份'))
    vi.unstubAllGlobals()
  })

  it('分类管理按钮打开分类面板', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(BackupPanel, { props: { open: true } })
    await w.find('.btn-manage-cats').trigger('click')
    expect(w.text()).toContain('内置')
  })
})

describe('CategoryPanel', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('删除自定义分类先确认，取消不删、确认后删除', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.saveCategory({
      id: 'custom-test', name: '测试分类', icon: '🧪', color: '#8e8e93', type: 'expense', isBuiltin: false,
    })
    const w = mount(CategoryPanel, { props: { open: true } })
    const row = w.findAll('.cat-row').find(r => r.text().includes('测试分类'))!
    vi.stubGlobal('confirm', vi.fn(() => false))
    await row.find('.danger').trigger('click')
    expect(ledger.state.categories.some(c => c.id === 'custom-test')).toBe(true)
    vi.stubGlobal('confirm', vi.fn(() => true))
    await row.find('.danger').trigger('click')
    await vi.waitFor(() => expect(ledger.state.categories.some(c => c.id === 'custom-test')).toBe(false))
    vi.unstubAllGlobals()
  })
})
