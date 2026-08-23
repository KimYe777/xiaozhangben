# 日历补记历史日期消费 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task with review checkpoints.

**Goal:** 让用户从日历选中任意历史日期后进入现有单笔记账页，并自动带入日期、填写金额和备注后保存。

**Architecture:** `CalendarView` 在当天明细头部发出带 `dateKey` 的 `record` 事件；`App` 保存一次性日期请求并切换到 entry tab；`EntryView` 通过 prop/watch 消费请求，设置单笔日期而保留金额、分类、备注草稿。IndexedDB 和交易模型不变。

**Tech Stack:** Vue 3 `<script setup>`、TypeScript、Vue Test Utils、Vitest、fake-indexeddb。

**Spec:** `docs/superpowers/specs/2026-08-23-calendar-past-entry-design.md`

## Global Constraints

- 应用名「小账本」；用户可见文案全部简体中文。
- 金额继续以整数分 `amountFen` 保存，空值或 0 不保存。
- 数据只存本地 IndexedDB `xiaozhangben`，不增加网络调用。
- 测试使用 `npm test`，不要使用 `npx vitest`；Node ≥ 22.12。
- 不随意升级依赖主版本，不改变现有编辑/删除确认和单笔/批量记账行为。

### Task 1: 日历补记入口与事件

**Files:**
- Modify: `src/views/CalendarView.vue`（当天明细标题区域和 script setup）
- Test: `tests/calendar-view.test.ts`

**Interfaces:**
- Produces: `record` component event with payload `string` containing the currently selected `YYYY-MM-DD` key.

- [ ] **Step 1: Write the failing test**

Add a test that mounts `CalendarView`, selects a known calendar cell, finds `.record-day` in the detail header, clicks it, and asserts the wrapper emitted `record` with that selected date key. Also assert the button text contains `补记一笔`.

```ts
it('选中历史日期后可发起补记并携带日期', async () => {
  const ledger = useLedger()
  await ledger.init()
  const w = mount(CalendarView)
  const target = w.findAll('.day-cell').find(cell => cell.find('.day-num').text().trim() === '15')!
  await target.trigger('click')
  const selected = target.attributes('data-date')
  await w.find('.record-day').trigger('click')
  expect(w.text()).toContain('补记一笔')
  expect(w.emitted('record')?.[0]).toEqual([selected])
})
```

The implementation must add `:data-date="c.key"` to nonblank day buttons (or use the selected key from the test fixture) so the test can identify the exact date without relying on the current day.

- [ ] **Step 2: Run test to verify it fails**

Run `cmd /c npm.cmd test -- tests/calendar-view.test.ts`.
Expected: FAIL because `.record-day` and the `record` event do not exist.

- [ ] **Step 3: Write minimal implementation**

In `CalendarView.vue`, import `defineEmits` only if needed by the project’s Vue compiler setup and declare:

```ts
const emit = defineEmits<{ record: [dateKey: string] }>()
function recordSelectedDay() {
  if (selectedKey.value) emit('record', selectedKey.value)
}
```

Add a button with class `record-day`, Chinese label `＋补记一笔`, and `@click="recordSelectedDay"` next to the selected date title. Keep `TxList` and editor behavior unchanged. Add only local styling consistent with the existing card/header controls.

- [ ] **Step 4: Run test to verify it passes**

Run `cmd /c npm.cmd test -- tests/calendar-view.test.ts`.
Expected: all calendar tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/views/CalendarView.vue tests/calendar-view.test.ts
git commit -m "feat: add calendar past-date entry action"
```

### Task 2: 记账页消费日期请求并保留备注

**Files:**
- Modify: `src/views/EntryView.vue`（props、watch 和日期状态）
- Test: `tests/entry-view.test.ts`

**Interfaces:**
- Consumes: optional prop `requestedDate?: string` from `App`.
- Produces: single-entry date input reflects the latest valid request; existing `.note-input` remains editable and its value is included in `ledger.addTx`.

- [ ] **Step 1: Write the failing tests**

Add a test mounting `EntryView` with `{ props: { requestedDate: '2026-08-15' } }`, assert the single date input has that value, assert single mode is active, enter a note, enter an amount, save, and assert the stored transaction has the requested date and trimmed note.

```ts
it('从日历补记时带入日期并可填写备注', async () => {
  const ledger = useLedger()
  await ledger.init()
  const w = mount(EntryView, { props: { requestedDate: '2026-08-15' } })
  expect((w.find('.entry-top .date-input').element as HTMLInputElement).value).toBe('2026-08-15')
  expect(w.find('.mode-switch button.on').text()).toContain('单笔')
  await w.find('.note-input').setValue('周末午餐')
  await w.findAll('.key').find(key => key.text() === '8')!.trigger('click')
  await w.find('.btn-save').trigger('click')
  await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
  expect(ledger.state.txs[0].note).toBe('周末午餐')
  expect(new Date(ledger.state.txs[0].timestamp).toISOString().slice(0, 10)).toBe('2026-08-15')
})
```

Add a second assertion path that changes the prop from one valid date to another and verifies the date input updates, proving the `v-show`-mounted page handles repeated requests.

- [ ] **Step 2: Run tests to verify they fail**

Run `cmd /c npm.cmd test -- tests/entry-view.test.ts`.
Expected: TypeScript/Vue test failure because `requestedDate` is not an accepted prop and the date remains today.

- [ ] **Step 3: Write minimal implementation**

Declare `requestedDate` as an optional string prop. Watch it with `immediate: true`; when it is valid via `isValidDateKey`, set `dateKeyVal.value = requestedDate` and `mode.value = 'single'`. Do not clear `amountStr`, `categoryId`, or `note`, so an in-progress draft is preserved. Keep `.note-input` as the single-mode editable field and keep `note: note.value.trim()` in `save()`.

- [ ] **Step 4: Run tests to verify they pass**

Run `cmd /c npm.cmd test -- tests/entry-view.test.ts`.
Expected: all entry tests PASS, including the new date-and-note test.

- [ ] **Step 5: Commit**

```bash
git add src/views/EntryView.vue tests/entry-view.test.ts
git commit -m "feat: accept calendar entry date requests"
```

### Task 3: App 连接日历与记账页

**Files:**
- Modify: `src/App.vue`（待记账日期状态、事件处理、组件绑定）
- Modify: `src/views/CalendarView.vue` only if TypeScript template event inference requires an explicit handler type
- Test: add or extend `tests/app.test.ts` if an existing App test harness is present; otherwise verify through the existing component tests and build.

**Interfaces:**
- Consumes: `CalendarView` `record(dateKey: string)` event.
- Produces: `EntryView` prop `requested-date` and active tab `entry` after the event.

- [ ] **Step 1: Write the failing integration test**

Mount `App` with the existing ledger test setup, emit the calendar event with `calendar.vm.$emit('record', '2026-08-15')`, then assert the entry view receives `requested-date="2026-08-15"` and the entry date input shows that date. If no App test harness exists, add a focused test using stubs for `TabBar`, `CalendarView`, and `EntryView` that verifies the event handler changes `activeTab` and prop.

- [ ] **Step 2: Run test to verify it fails**

Run the focused App test with `cmd /c npm.cmd test -- tests/app.test.ts` (or the chosen test file).
Expected: FAIL because `App` currently renders `<EntryView />` and `<CalendarView />` without the event/prop connection.

- [ ] **Step 3: Write minimal implementation**

In `App.vue`, add `const requestedEntryDate = ref<string | undefined>()` and:

```ts
function openEntryForDate(dateKey: string) {
  requestedEntryDate.value = dateKey
  activeTab.value = 'entry'
}
```

Render `<EntryView :requested-date="requestedEntryDate" />` and `<CalendarView @record="openEntryForDate" />`. Keep all views mounted with `v-show`; do not introduce route changes.

- [ ] **Step 4: Run focused and full tests**

Run `cmd /c npm.cmd test -- tests/app.test.ts` (or the chosen integration test), then `cmd /c npm.cmd test`.
Expected: focused test and all existing tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/App.vue tests
git commit -m "feat: connect calendar past-date entry flow"
```

### Task 4: Verification and delivery

**Files:**
- Verify: all changed files and generated build output; no new source files expected.

- [ ] **Step 1: Run formatting and test checks**

Run `git diff --check` and `cmd /c npm.cmd test`.
Expected: exit code 0 and all tests PASS.

- [ ] **Step 2: Run production build**

Run `cmd /c npm.cmd run build`.
Expected: exit code 0 with PWA precache/build artifacts generated.

- [ ] **Step 3: Inspect final diff**

Run `git status --short` and `git diff HEAD~3 --stat` (adjust commit range if an existing App test caused an extra commit). Confirm only the calendar entry flow, tests, and design/plan docs changed; confirm no network API was introduced.

- [ ] **Step 4: Commit verification metadata if needed**

If build output is ignored and the tree is clean, make no empty commit. If a tracked test/doc correction is needed, commit it with a focused message.
