<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { Tx, Category, TxType, NewTxInput } from '../lib/types'
import { amountStrToFen, formatFen } from '../lib/money'
import { dateKey, isValidDateKey } from '../lib/date'
import CategoryGrid from './CategoryGrid.vue'

const props = withDefaults(defineProps<{
  tx: Tx | null
  categories: Category[]
  busy?: boolean
  error?: string
}>(), { busy: false, error: '' })
const emit = defineEmits<{
  (e: 'save', patch: Partial<NewTxInput>): void
  (e: 'delete', id: string): void
  (e: 'close'): void
}>()

const type = ref<TxType>('expense')
const amountStr = ref('')
const categoryId = ref('')
const note = ref('')
const dateKeyVal = ref('')

watch(() => props.tx, (tx) => {
  if (!tx) return
  type.value = tx.type
  amountStr.value = formatFen(tx.amountFen)
  categoryId.value = tx.categoryId
  note.value = tx.note
  dateKeyVal.value = dateKey(tx.timestamp)
})

const cats = computed(() => props.categories.filter(c => c.type === type.value))
const canSave = computed(() => amountStrToFen(amountStr.value) > 0
  && categoryId.value !== ''
  && isValidDateKey(dateKeyVal.value)
  && !props.busy)

function switchType(next: TxType) {
  type.value = next
  categoryId.value = props.categories.find(c => c.type === next)?.id ?? ''
}

function onAmountInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (/^\d{0,7}(\.\d{0,2})?$/.test(input.value)) {
    amountStr.value = input.value
  } else {
    input.value = amountStr.value
  }
}

function save() {
  if (!props.tx || !canSave.value) return
  const original = new Date(props.tx.timestamp)
  const d = new Date(`${dateKeyVal.value}T00:00:00`)
  d.setHours(original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds())
  emit('save', {
    type: type.value,
    amountFen: amountStrToFen(amountStr.value),
    categoryId: categoryId.value,
    note: note.value.trim(),
    timestamp: d.getTime(),
  })
}
</script>

<template>
  <div v-if="tx" class="tx-editor">
    <div class="overlay" @click="emit('close')" />
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="tx-editor-title" :aria-busy="busy">
      <div class="sheet-head">
        <span id="tx-editor-title">编辑这笔账</span>
        <button class="sheet-close" type="button" aria-label="关闭账目编辑" @click="emit('close')">✕</button>
      </div>
      <div class="type-switch">
        <button :class="{ on: type === 'expense' }" @click="switchType('expense')">支出</button>
        <button :class="{ on: type === 'income' }" @click="switchType('income')">收入</button>
      </div>
      <div class="amount-row">
        <span class="cny">¥</span>
        <input :value="amountStr" class="amount-input" inputmode="decimal" aria-label="金额" placeholder="0.00" @input="onAmountInput" />
      </div>
      <CategoryGrid :type="type" :categories="cats" :selected-id="categoryId" @select="categoryId = $event" />
      <input v-model="note" class="note-input" aria-label="备注" placeholder="备注（可选）" maxlength="50" />
      <input v-model="dateKeyVal" type="date" class="date-input" aria-label="记账日期" />
      <p v-if="error" class="operation-error" role="alert">{{ error }}</p>
      <div class="sheet-actions">
        <button class="btn-delete" :disabled="busy" @click="emit('delete', tx.id)">删除</button>
        <button class="btn btn-save" :class="type === 'expense' ? 'btn-danger' : 'btn-income'" :disabled="!canSave" @click="save">
          {{ busy ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 40; }
.sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 41;
  background: var(--bg); border-radius: 16px 16px 0 0;
  padding: 14px 16px calc(16px + var(--safe-bottom));
  display: flex; flex-direction: column; gap: 10px;
}
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.type-switch { display: flex; background: #ececf0; border-radius: 10px; overflow: hidden; width: fit-content; }
.type-switch button { border: none; background: none; padding: 5px 18px; font-size: 12px; color: var(--text-2); }
.type-switch button.on:first-child { background: var(--c-danger); color: #fff; font-weight: 600; }
.type-switch button.on:last-child { background: var(--c-income); color: #fff; font-weight: 600; }
.amount-row { display: flex; align-items: center; gap: 6px; font-size: 22px; font-weight: 700; }
.amount-input { flex: 1; border: none; background: none; font-size: 22px; font-weight: 700; }
.note-input, .date-input {
  background: var(--bg-card); border: 1px solid var(--border); border-radius: 8px; padding: 9px 12px;
}
.date-input { width: 100%; }
.sheet-actions { display: flex; gap: 10px; }
.btn-delete {
  border: 1px solid var(--c-danger); background: none; color: var(--c-danger);
  border-radius: 10px; padding: 11px 24px; font-size: 14px; flex-shrink: 0;
}
.btn-save { flex: 1; }
</style>
