<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLedger } from '../stores/ledger'
import { txsOfDay, totalsByType } from '../lib/stats'
import { todayKey, addDays, weekdayCn, fmtCn } from '../lib/date'
import type { Tx, NewTxInput } from '../lib/types'
import TxList from '../components/TxList.vue'
import TxEditor from '../components/TxEditor.vue'
import SummaryBar from '../components/SummaryBar.vue'

const ledger = useLedger()

const selectedKey = ref(todayKey())
const editing = ref<Tx | null>(null)
const editorBusy = ref(false)
const editorError = ref('')

const dayTxs = computed(() => txsOfDay(ledger.state.txs, selectedKey.value))
const totals = computed(() => totalsByType(dayTxs.value))

function prevDay() { selectedKey.value = addDays(selectedKey.value, -1) }
function nextDay() { selectedKey.value = addDays(selectedKey.value, 1) }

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
  <div class="day">
    <div class="day-head">
      <button class="nav" @click="prevDay">‹</button>
      <span class="day-title">{{ fmtCn(selectedKey) }} {{ weekdayCn(selectedKey) }}</span>
      <button class="nav" @click="nextDay">›</button>
    </div>
    <SummaryBar :expense="totals.expense" :income="totals.income" />
    <div class="card day-list">
      <TxList :txs="dayTxs" :categories="ledger.state.categories" @edit="openEditor" />
    </div>
    <TxEditor
      :tx="editing" :categories="ledger.state.categories" :busy="editorBusy" :error="editorError"
      @save="onSave" @delete="onDelete" @close="closeEditor"
    />
  </div>
</template>

<style scoped>
.day { padding: 8px 14px calc(70px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 10px; }
.day-head { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 4px 0; }
.day-title { font-size: 14px; font-weight: 700; }
.nav { border: none; background: none; color: var(--text-2); font-size: 18px; padding: 2px 8px; }
.day-list { padding: 2px 12px; }
</style>
