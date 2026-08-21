<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useLedger } from '../stores/ledger'
import { appendKey, removeKey, amountStrToFen } from '../lib/money'
import { todayKey, nowTimeOfDayMs, tsOf } from '../lib/date'
import { defaultCategoryId } from '../lib/categories'
import type { TxType } from '../lib/types'
import MoneyKeypad from '../components/MoneyKeypad.vue'
import CategoryGrid from '../components/CategoryGrid.vue'

const ledger = useLedger()

const mode = ref<'single' | 'batch'>('single')
const type = ref<TxType>('expense')
const amountStr = ref('')
const categoryId = ref('')
const note = ref('')
const dateKeyVal = ref(todayKey())
const toast = ref('')

const cats = computed(() => ledger.sortedCategories(type.value))
const canSave = computed(() => amountStrToFen(amountStr.value) > 0 && categoryId.value !== '')

watch(type, () => {
  categoryId.value = ledger.sortedCategories(type.value)[0]?.id ?? defaultCategoryId(type.value)
}, { immediate: true })

function onKey(k: string) {
  amountStr.value = k === 'back' ? removeKey(amountStr.value) : appendKey(amountStr.value, k)
}

async function save() {
  if (!canSave.value) return
  await ledger.addTx({
    type: type.value,
    amountFen: amountStrToFen(amountStr.value),
    categoryId: categoryId.value,
    note: note.value.trim(),
    timestamp: tsOf(dateKeyVal.value, nowTimeOfDayMs()),
  })
  toast.value = '已记一笔 ✓'
  amountStr.value = ''
  note.value = ''
  setTimeout(() => { toast.value = '' }, 1500)
}
</script>

<template>
  <div class="entry">
    <div class="entry-top">
      <div class="mode-switch">
        <button :class="{ on: mode === 'single' }" @click="mode = 'single'">单笔记</button>
        <button :class="{ on: mode === 'batch' }" @click="mode = 'batch'">批量记</button>
      </div>
      <div class="type-switch">
        <button class="type-expense" :class="{ on: type === 'expense' }" @click="type = 'expense'">支出</button>
        <button class="type-income" :class="{ on: type === 'income' }" @click="type = 'income'">收入</button>
      </div>
      <input v-model="dateKeyVal" type="date" class="date-input" />
    </div>

    <div class="amount-display">¥ {{ amountStr === '' ? '0.00' : amountStr }}</div>

    <template v-if="mode === 'single'">
      <div class="single-body">
        <MoneyKeypad @key="onKey" />
        <CategoryGrid
          :type="type" :categories="cats" :selected-id="categoryId"
          @select="categoryId = $event"
        />
        <input v-model="note" class="note-input" placeholder="备注（可选）" maxlength="50" />
        <button class="btn btn-save" :class="type === 'expense' ? 'btn-danger' : 'btn-income'" :disabled="!canSave" @click="save">
          保存
        </button>
      </div>
    </template>

    <template v-else>
      <!-- Task 11 实现批量模式 -->
      <p class="batch-placeholder">批量补记（下一任务实现）</p>
    </template>

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<style scoped>
.entry { padding: 8px 14px calc(70px + var(--safe-bottom)); }
.entry-top { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 6px 0 2px; }
.mode-switch, .type-switch {
  display: flex; background: #ececf0; border-radius: 10px; overflow: hidden;
}
.mode-switch button, .type-switch button {
  border: none; background: none; padding: 5px 14px; font-size: 12px; color: var(--text-2);
}
.mode-switch button.on { background: var(--c-accent); color: #fff; font-weight: 600; }
.type-expense.on { background: var(--c-danger); color: #fff; font-weight: 600; }
.type-income.on { background: var(--c-income); color: #fff; font-weight: 600; }
.date-input { border: none; background: none; font-size: 12px; color: var(--text-2); max-width: 110px; }
.amount-display {
  text-align: center; font-size: 30px; font-weight: 700; padding: 12px 0 10px;
}
.single-body { display: flex; flex-direction: column; gap: 10px; }
.note-input {
  background: var(--bg-card); border: 1px solid var(--border); border-radius: 8px;
  padding: 9px 12px; font-size: 14px;
}
.batch-placeholder { text-align: center; color: var(--text-2); padding: 40px 0; }
</style>
