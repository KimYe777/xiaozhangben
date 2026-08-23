<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLedger } from '../stores/ledger'
import { groupByDay, txsOfDay, totalsByType } from '../lib/stats'
import { todayKey, dateKey, monthKeyOf, yearMonthOf, monthGrid, addMonths, fmtCn, weekdayCn } from '../lib/date'
import type { Tx, NewTxInput } from '../lib/types'
import TxList from '../components/TxList.vue'
import TxEditor from '../components/TxEditor.vue'
import SummaryBar from '../components/SummaryBar.vue'

const ledger = useLedger()

const today = todayKey()
const cursorKey = ref(`${today.slice(0, 7)}-01`)
const selectedKey = ref(today)
const editing = ref<Tx | null>(null)
const editorBusy = ref(false)
const editorError = ref('')
const emit = defineEmits<{ record: [dateKey: string] }>()

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const cells = computed(() => {
  const { year, month } = yearMonthOf(cursorKey.value)
  return monthGrid(year, month)
})

const calTitle = computed(() => {
  const { year, month } = yearMonthOf(cursorKey.value)
  return `${year}年${month}月`
})

const dayTotalsMap = computed(() => groupByDay(ledger.state.txs))

const dayTxs = computed(() => txsOfDay(ledger.state.txs, selectedKey.value))
const dayTotals = computed(() => totalsByType(dayTxs.value))

const monthTotals = computed(() => {
  const month = monthKeyOf(cursorKey.value)
  return totalsByType(ledger.state.txs.filter(t => monthKeyOf(dateKey(t.timestamp)) === month))
})

function moveMonth(n: number) {
  cursorKey.value = addMonths(cursorKey.value, n)
  selectedKey.value = `${cursorKey.value.slice(0, 7)}-01`
}

function pickDay(key: string) {
  if (!key) return
  selectedKey.value = key
}

function recordSelectedDay() {
  if (selectedKey.value) emit('record', selectedKey.value)
}

function openEditor(transaction: Tx) {
  editorError.value = ''
  editing.value = transaction
}

function closeEditor() {
  if (editorBusy.value) return
  editorError.value = ''
  editing.value = null
}

async function onSave(patch: Partial<NewTxInput>) {
  if (!editing.value || editorBusy.value) return
  editorBusy.value = true
  editorError.value = ''
  try {
    await ledger.updateTx(editing.value.id, patch)
    editing.value = null
  } catch {
    editorError.value = '修改失败，请重试'
  } finally {
    editorBusy.value = false
  }
}

async function onDelete(id: string) {
  if (editorBusy.value) return
  const ok = window.confirm('确定删除这笔账吗？')
  if (!ok) return
  editorBusy.value = true
  editorError.value = ''
  try {
    await ledger.removeTx(id)
    editing.value = null
  } catch {
    editorError.value = '删除失败，请重试'
  } finally {
    editorBusy.value = false
  }
}
</script>

<template>
  <div class="cal">
    <div class="cal-head">
      <button class="nav" @click="moveMonth(-1)">‹</button>
      <span class="cal-title">{{ calTitle }}</span>
      <button class="nav" @click="moveMonth(1)">›</button>
    </div>

    <div class="card cal-grid">
      <div v-for="w in WEEKDAYS" :key="w" class="weekday" :class="{ sunday: w === '日' }">{{ w }}</div>
      <button
        v-for="(c, i) in cells" :key="c.key || `b${i}`"
        class="day-cell"
        :class="{ blank: c.day === 0, today: c.key === today, selected: c.key === selectedKey }"
        :disabled="c.day === 0"
        @click="pickDay(c.key)"
      >
        <span class="day-num">{{ c.day || '' }}</span>
        <span v-if="c.key === today" class="today-marker visually-hidden">今天</span>
        <span class="dots">
          <i v-if="c.key && (dayTotalsMap.get(c.key)?.expense ?? 0) > 0" class="dot expense" />
          <i v-if="c.key && (dayTotalsMap.get(c.key)?.income ?? 0) > 0" class="dot income" />
        </span>
      </button>
    </div>

    <div class="card day-detail">
      <div class="day-detail-head">
        <span class="day-detail-title">{{ fmtCn(selectedKey) }} {{ weekdayCn(selectedKey) }}</span>
        <div class="day-detail-actions">
          <span v-if="dayTxs.length > 0" class="day-detail-total">
            支出 ¥{{ (dayTotals.expense / 100).toFixed(2) }} · 收入 ¥{{ (dayTotals.income / 100).toFixed(2) }}
          </span>
          <button class="record-day" @click="recordSelectedDay">＋补记一笔</button>
        </div>
      </div>
      <TxList :txs="dayTxs" :categories="ledger.state.categories" @edit="openEditor" />
    </div>

    <div class="cal-month-total">
      <SummaryBar dark :expense="monthTotals.expense" :income="monthTotals.income" />
    </div>

    <TxEditor
      :tx="editing" :categories="ledger.state.categories" :busy="editorBusy" :error="editorError"
      @save="onSave" @delete="onDelete" @close="closeEditor"
    />
  </div>
</template>

<style scoped>
.cal { padding: 8px 14px calc(80px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 10px; }
.cal-head { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 4px 0; }
.cal-title { font-size: 14px; font-weight: 700; }
.nav { border: none; background: none; color: var(--text-2); font-size: 18px; padding: 2px 8px; }
.cal-grid {
  display: grid; grid-template-columns: repeat(7, 1fr); padding: 8px 6px 10px; row-gap: 2px;
}
.weekday { text-align: center; font-size: 10px; color: var(--text-2); padding: 3px 0; }
.weekday.sunday { color: var(--c-danger); }
.day-cell {
  border: none; background: none; padding: 4px 0; display: flex; flex-direction: column;
  align-items: center; gap: 1px; color: var(--text);
}
.day-cell.blank { pointer-events: none; }
.day-num {
  width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; font-size: 12px;
}
.day-cell.today .day-num { border: 2px solid var(--c-danger); color: var(--c-danger); font-weight: 600; }
.day-cell.selected .day-num { background: var(--c-accent); color: #fff; border: none; font-weight: 600; }
.day-cell.today.selected .day-num { box-shadow: 0 0 0 2px var(--bg-card), 0 0 0 4px var(--c-danger); }
.dots { display: flex; gap: 2px; height: 4px; }
.dot { width: 4px; height: 4px; border-radius: 50%; }
.dot.expense { background: var(--c-danger); }
.dot.income { background: var(--c-income); }
.day-detail { padding: 10px 12px 2px; }
.day-detail-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.day-detail-actions { display: flex; align-items: center; gap: 8px; }
.day-detail-title { font-size: 13px; font-weight: 700; }
.day-detail-total { font-size: 11px; color: var(--text-2); }
.record-day { border: none; background: none; color: var(--c-accent); font-size: 12px; font-weight: 600; padding: 2px 0; white-space: nowrap; }
.cal-month-total {
  position: fixed; left: 14px; right: 14px; bottom: calc(64px + var(--safe-bottom)); z-index: 20;
}
</style>
