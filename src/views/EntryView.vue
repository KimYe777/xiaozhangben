<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useLedger } from '../stores/ledger'
import { appendKey, removeKey, amountStrToFen } from '../lib/money'
import { todayKey, nowTimeOfDayMs, tsOf, isValidDateKey } from '../lib/date'
import { defaultCategoryId } from '../lib/categories'
import { newId } from '../lib/db'
import type { TxType } from '../lib/types'
import MoneyKeypad from '../components/MoneyKeypad.vue'
import CategoryGrid from '../components/CategoryGrid.vue'

const ledger = useLedger()
const props = defineProps<{ requestedDate?: string }>()

const mode = ref<'single' | 'batch'>('single')
const type = ref<TxType>('expense')
const amountStr = ref('')
const categoryId = ref('')
const note = ref('')
const dateKeyVal = ref(todayKey())
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
const isSavingSingle = ref(false)
const singleError = ref('')

watch(() => props.requestedDate, (requestedDate) => {
  if (!requestedDate || !isValidDateKey(requestedDate)) return
  dateKeyVal.value = requestedDate
  mode.value = 'single'
}, { immediate: true })

const cats = computed(() => ledger.sortedCategories(type.value))
const canSave = computed(() => amountStrToFen(amountStr.value) > 0
  && categoryId.value !== ''
  && isValidDateKey(dateKeyVal.value)
  && !isSavingSingle.value)

watch([type, cats], ([currentType, currentCategories]) => {
  if (!currentCategories.some(category => category.id === categoryId.value)) {
    categoryId.value = currentCategories[0]?.id ?? defaultCategoryId(currentType)
  }
}, { immediate: true })

function showToast(message: string) {
  if (toastTimer !== undefined) clearTimeout(toastTimer)
  toast.value = message
  toastTimer = setTimeout(() => {
    toast.value = ''
    toastTimer = undefined
  }, 1500)
}

function onKey(k: string) {
  amountStr.value = k === 'back' ? removeKey(amountStr.value) : appendKey(amountStr.value, k)
}

async function save() {
  if (!canSave.value || isSavingSingle.value) return
  isSavingSingle.value = true
  singleError.value = ''
  try {
    await ledger.addTx({
      type: type.value,
      amountFen: amountStrToFen(amountStr.value),
      categoryId: categoryId.value,
      note: note.value.trim(),
      timestamp: tsOf(dateKeyVal.value, nowTimeOfDayMs()),
    })
    amountStr.value = ''
    note.value = ''
    showToast('已记一笔 ✓')
  } catch {
    singleError.value = '保存失败，请重试'
  } finally {
    isSavingSingle.value = false
  }
}

interface BatchRow { id: string; type: TxType; amountStr: string; categoryId: string }

const batchDate = ref(todayKey())
const rows = ref<BatchRow[]>([])
const activeRowId = ref<string | null>(null)

function newRow(): BatchRow {
  return { id: newId(), type: 'expense', amountStr: '', categoryId: defaultCategoryId('expense') }
}

function addRow() {
  const row = newRow()
  rows.value.push(row)
  activeRowId.value = row.id
}

function removeRow(id: string) {
  const index = rows.value.findIndex(row => row.id === id)
  if (index < 0) return
  const wasActive = activeRowId.value === id
  rows.value.splice(index, 1)
  if (wasActive) activeRowId.value = rows.value[Math.min(index, rows.value.length - 1)]?.id ?? null
}

function rowAmountFen(r: BatchRow): number {
  return amountStrToFen(r.amountStr)
}

const validCount = computed(() => rows.value.filter(r => rowAmountFen(r) > 0).length)
const batchTotal = computed(() => rows.value.reduce((s, r) => s + rowAmountFen(r), 0))

function toggleRowType(id: string) {
  const r = rows.value.find(row => row.id === id)
  if (!r) return
  r.type = r.type === 'expense' ? 'income' : 'expense'
  r.categoryId = ledger.sortedCategories(r.type)[0]?.id ?? defaultCategoryId(r.type)
}

function onBatchKey(k: string) {
  const r = rows.value.find(row => row.id === activeRowId.value)
  if (!r) return
  r.amountStr = k === 'back' ? removeKey(r.amountStr) : appendKey(r.amountStr, k)
}

function onRowFocus(id: string) {
  activeRowId.value = id
}

function onRowAmountInput(id: string, e: Event) {
  activeRowId.value = id
  const row = rows.value.find(item => item.id === id)
  if (!row) return
  const input = e.target as HTMLInputElement
  if (/^\d{0,7}(\.\d{0,2})?$/.test(input.value)) {
    row.amountStr = input.value
  } else {
    input.value = row.amountStr
  }
}

function rowCategoryLabel(r: BatchRow): string {
  const c = ledger.sortedCategories(r.type).find(c => c.id === r.categoryId)
  return `${c?.icon ?? '📦'} ${c?.name ?? '其他'}`
}

const isSaving = ref(false)
const batchError = ref('')
const canSaveAll = computed(() => validCount.value > 0 && isValidDateKey(batchDate.value) && !isSaving.value)

async function saveAll() {
  if (!canSaveAll.value || isSaving.value) return
  isSaving.value = true
  batchError.value = ''
  const t = nowTimeOfDayMs()
  const batch = rows.value
      .filter(r => rowAmountFen(r) > 0)
      .map(r => ({
        type: r.type,
        amountFen: rowAmountFen(r),
        categoryId: r.categoryId,
        note: '',
        timestamp: tsOf(batchDate.value, t),
      }))
  try {
    await ledger.addMany(batch)
    rows.value = []
    activeRowId.value = null
    showToast(`已保存 ${batch.length} 笔 ✓`)
  } catch {
    batchError.value = '批量保存失败，请重试'
  } finally {
    isSaving.value = false
  }
}

const activeCats = computed(() => {
  const row = rows.value.find(item => item.id === activeRowId.value)
  return row ? ledger.sortedCategories(row.type) : []
})

const activeRow = computed(() => rows.value.find(row => row.id === activeRowId.value) ?? null)

function selectActiveCategory(id: string) {
  if (activeRow.value) activeRow.value.categoryId = id
}

watch(() => ledger.state.categories.map(category => `${category.id}:${category.type}`).join('|'), () => {
  for (const row of rows.value) {
    const valid = ledger.state.categories.some(category => category.id === row.categoryId && category.type === row.type)
    if (!valid) row.categoryId = ledger.sortedCategories(row.type)[0]?.id ?? defaultCategoryId(row.type)
  }
})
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
      <input v-model="dateKeyVal" type="date" class="date-input" aria-label="记账日期" />
    </div>

    <div class="amount-display">¥ {{ amountStr === '' ? '0.00' : amountStr }}</div>

    <template v-if="mode === 'single'">
      <div class="single-body">
        <MoneyKeypad @key="onKey" />
        <CategoryGrid
          :type="type" :categories="cats" :selected-id="categoryId"
          @select="categoryId = $event"
        />
        <input v-model="note" class="note-input" aria-label="备注" placeholder="备注（可选）" maxlength="50" />
        <p v-if="singleError" class="operation-error" role="alert">{{ singleError }}</p>
        <button class="btn btn-save" :class="type === 'expense' ? 'btn-danger' : 'btn-income'" :disabled="!canSave" @click="save">
          {{ isSavingSingle ? '保存中…' : '保存' }}
        </button>
      </div>
    </template>

    <template v-else>
      <div class="batch-body">
        <div class="batch-head">
          <span class="batch-title">批量补记</span>
          <input v-model="batchDate" type="date" class="date-input" aria-label="批量记账日期" />
        </div>
        <p class="batch-hint">默认记支出，点「支」可切换为收入</p>

        <div class="batch-rows">
          <div v-for="r in rows" :key="r.id" class="batch-row" :class="{ active: activeRowId === r.id }">
            <button class="row-type" :class="r.type" :aria-label="r.type === 'expense' ? '切换支出类型' : '切换收入类型'" @click="toggleRowType(r.id)">
              {{ r.type === 'expense' ? '支' : '收' }}
            </button>
            <input
              :value="r.amountStr" class="row-amount" :class="r.type" inputmode="decimal"
              :aria-label="r.type === 'expense' ? '支出金额' : '收入金额'"
              placeholder="0.00" @focus="onRowFocus(r.id)" @input="onRowAmountInput(r.id, $event)"
            />
            <button class="row-cat" :class="r.type" @click="onRowFocus(r.id)">
              {{ rowCategoryLabel(r) }}
            </button>
            <button class="row-del" aria-label="删除这行" @click="removeRow(r.id)">×</button>
          </div>
          <button class="add-row" @click="addRow">＋ 再记一笔</button>
        </div>

        <CategoryGrid
          v-if="activeRow"
          class="batch-cat-grid"
          :type="activeRow.type"
          :categories="activeCats"
          :selected-id="activeRow.categoryId"
          @select="selectActiveCategory"
        />

        <MoneyKeypad @key="onBatchKey" />

        <div class="batch-footer">
          <span>共 {{ validCount }} 笔 · 合计 ¥{{ (batchTotal / 100).toFixed(2) }}</span>
          <button
            class="btn btn-save-all btn-danger" :disabled="!canSaveAll" @click="saveAll"
          >{{ isSaving ? '保存中…' : `全部保存（${validCount} 笔）` }}</button>
          <span v-if="batchError" class="operation-error" role="alert">{{ batchError }}</span>
          <span class="batch-after">保存后清空列表，可继续记下一批</span>
        </div>
      </div>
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
.batch-body { display: flex; flex-direction: column; gap: 10px; }
.batch-head { display: flex; justify-content: space-between; align-items: center; }
.batch-title { font-size: 14px; font-weight: 700; }
.batch-hint { font-size: 11px; color: var(--text-2); margin-top: -8px; }
.batch-rows { display: flex; flex-direction: column; gap: 6px; }
.batch-row {
  display: flex; align-items: center; gap: 6px;
  background: var(--bg-card); border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px;
}
.batch-row.active { border-color: var(--c-accent); }
.row-type {
  border: none; border-radius: 6px; padding: 2px 6px; font-size: 11px; color: #fff;
  background: var(--c-danger);
}
.row-type.income { background: var(--c-income); }
.row-amount {
  flex: 1; min-width: 0; border: none; background: none; font-size: 15px; font-weight: 700;
}
.row-amount.expense { color: #ff3b30; }
.row-amount.income { color: #34c759; }
.row-cat {
  border: 1px solid var(--border); background: #ffe9e7; color: #ff3b30;
  border-radius: 7px; padding: 3px 8px; font-size: 11px; white-space: nowrap;
}
.row-cat.income { background: #e8f8ed; color: #34c759; }
.row-del { border: none; background: none; color: #c7c7cc; font-size: 16px; padding: 0 2px; }
.add-row {
  border: 1.5px dashed #c7c7cc; background: none; color: var(--text-2);
  border-radius: 10px; padding: 9px 0; font-size: 12px;
}
.batch-footer { display: flex; flex-direction: column; gap: 6px; font-size: 11px; color: var(--text-2); text-align: center; }
.batch-footer span:first-child { text-align: left; }
.batch-after { color: var(--text-2); }
</style>
