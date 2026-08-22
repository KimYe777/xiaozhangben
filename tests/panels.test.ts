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
    ledger.state.meta = { key: 'main', lastBackupAt: Date.now(), firstUsedAt: Date.now(), schemaVersion: 1 }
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

  it('备份提醒关闭控件是具名按钮', async () => {
    const ledger = useLedger()
    await ledger.init()
    ledger.state.meta = { key: 'main', lastBackupAt: 1, firstUsedAt: 1, schemaVersion: 1 }
    const w = mount(App)
    const close = w.find('.banner-close')
    expect(close.element.tagName).toBe('BUTTON')
    expect(close.attributes('aria-label')).toBe('关闭备份提醒')
  })

  it('未备份用户满 30 天即显示提醒', async () => {
    const now = 30 * 86_400_000 + 10_000
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const ledger = useLedger()
    await ledger.init()
    ledger.state.meta = { key: 'main', lastBackupAt: 0, firstUsedAt: 10_000, schemaVersion: 1 }
    const w = mount(App)
    expect(w.text()).toContain('已 30 天未备份')
    vi.restoreAllMocks()
  })

  it('初始化失败显示中文错误并可点击重试', async () => {
    ;(globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined
    const w = mount(App)
    await vi.waitFor(() => expect(w.text()).toContain('账本加载失败，请重试'))
    expect(w.find('.retry-init').exists()).toBe(true)

    indexedDB = new IDBFactory()
    await w.find('.retry-init').trigger('click')
    await vi.waitFor(() => expect(w.find('.entry').exists()).toBe(true))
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

  it('提供具名对话框、可访问关闭按钮和可聚焦文件输入', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(BackupPanel, { props: { open: true } })
    const dialog = w.find('[role="dialog"]')
    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(dialog.attributes('aria-labelledby')).toBe('backup-panel-title')
    expect(w.find('#backup-panel-title').text()).toBe('设置')
    expect(w.find('.sheet-close').attributes('aria-label')).toBe('关闭设置')
    const file = w.find('input[type="file"]')
    expect(file.classes()).toContain('visually-hidden')
    expect(file.attributes('style')).toBeUndefined()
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
      sortOrder: 7,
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

  it('分类保存失败显示中文错误并保留编辑表单', async () => {
    const ledger = useLedger()
    await ledger.init()
    vi.spyOn(ledger, 'saveCategory').mockRejectedValueOnce(new Error('写入失败'))
    vi.spyOn(ledgerModule, 'useLedger').mockReturnValue(ledger)
    const w = mount(CategoryPanel, { props: { open: true } })
    await w.findAll('.btn-plain').find(button => button.text().includes('新增支出分类'))!.trigger('click')
    await w.find('.editor input[placeholder="分类名称"]').setValue('不能丢的分类')
    await w.find('.editor .btn-danger').trigger('click')
    await vi.waitFor(() => expect(w.find('[role="alert"]').exists()).toBe(true))
    expect(w.find('[role="alert"]').text()).toContain('分类保存失败，请重试')
    expect((w.find('.editor input[placeholder="分类名称"]').element as HTMLInputElement).value).toBe('不能丢的分类')
    vi.restoreAllMocks()
  })

  it('分类删除失败显示中文错误且分类仍在列表', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true))
    const ledger = useLedger()
    await ledger.init()
    await ledger.saveCategory({
      id: 'custom-fail', name: '删不掉', icon: '🧪', color: '#8e8e93', type: 'expense', isBuiltin: false,
      sortOrder: 7,
    })
    vi.spyOn(ledger, 'removeCategory').mockRejectedValueOnce(new Error('删除失败'))
    vi.spyOn(ledgerModule, 'useLedger').mockReturnValue(ledger)
    const w = mount(CategoryPanel, { props: { open: true } })
    const row = w.findAll('.cat-row').find(item => item.text().includes('删不掉'))!
    await row.find('.danger').trigger('click')
    await vi.waitFor(() => expect(w.find('[role="alert"]').exists()).toBe(true))
    expect(w.find('[role="alert"]').text()).toContain('分类删除失败，请重试')
    expect(w.text()).toContain('删不掉')
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
})
