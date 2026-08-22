<script setup lang="ts">
import { computed } from 'vue'
import { formatYuan } from '../lib/money'

const props = withDefaults(defineProps<{
  expense: number
  income: number
  dark?: boolean
}>(), { dark: false })

const balance = computed(() => props.income - props.expense)
const balanceText = computed(() => `${balance.value < 0 ? '-' : ''}¥${formatYuan(Math.abs(balance.value))}`)
const balanceAriaLabel = computed(() => {
  const state = balance.value < 0 ? '负' : balance.value > 0 ? '正' : '零'
  return `结余为${state} ${formatYuan(Math.abs(balance.value))} 元`
})
</script>

<template>
  <div class="summary" :class="{ dark }">
    <div class="item">
      <div class="label">{{ dark ? '本月支出' : '支出' }}</div>
      <div class="value danger">¥{{ formatYuan(expense) }}</div>
    </div>
    <div class="divider" />
    <div class="item">
      <div class="label">{{ dark ? '本月收入' : '收入' }}</div>
      <div class="value income">¥{{ formatYuan(income) }}</div>
    </div>
    <div class="divider" />
    <div class="item" :aria-label="balanceAriaLabel">
      <div class="label">{{ dark ? '本月结余' : '结余' }}</div>
      <div class="value" :class="balance >= 0 ? 'income' : 'danger'">{{ balanceText }}</div>
    </div>
  </div>
</template>

<style scoped>
.summary {
  display: flex;
  justify-content: space-between;
  background: var(--bg-card);
  border-radius: var(--radius);
  padding: 10px 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.item { flex: 1; text-align: center; }
.label { font-size: 10px; color: var(--text-2); }
.value { font-size: 15px; font-weight: 700; }
.value.danger { color: var(--c-danger); }
.value.income { color: var(--c-income); }
.divider { width: 1px; background: var(--border); }
.summary.dark {
  background: #1d1d1f;
  box-shadow: none;
}
.summary.dark .label { color: #aeaeb2; }
.summary.dark .divider { background: #3d3d3f; }
.summary.dark .value.danger { color: #ff453a; }
.summary.dark .value.income { color: #30d158; }
</style>
