<script setup lang="ts">
import { computed } from 'vue'
import type { Tx, Category } from '../lib/types'
import { formatYuan } from '../lib/money'

const props = defineProps<{ txs: Tx[]; categories: Category[] }>()
const emit = defineEmits<{ (e: 'edit', tx: Tx): void }>()

const sorted = computed(() => [...props.txs].sort((a, b) => b.timestamp - a.timestamp))

function catOf(tx: Tx): Category | undefined {
  return props.categories.find(c => c.id === tx.categoryId)
}

function timeOf(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
</script>

<template>
  <div class="tx-list">
    <p v-if="sorted.length === 0" class="empty">这一天还没有记录</p>
    <button v-for="tx in sorted" :key="tx.id" class="tx-row" @click="emit('edit', tx)">
      <span class="tx-icon">{{ catOf(tx)?.icon ?? '📦' }}</span>
      <span class="tx-main">
        <span class="tx-name">{{ catOf(tx)?.name ?? '其他' }}</span>
        <span class="tx-note">{{ timeOf(tx.timestamp) }}<template v-if="tx.note"> · {{ tx.note }}</template></span>
      </span>
      <span class="tx-amount" :class="tx.type === 'expense' ? 'danger' : 'income'">
        {{ tx.type === 'expense' ? '-' : '+' }}{{ formatYuan(tx.amountFen) }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.tx-list { display: flex; flex-direction: column; }
.empty { text-align: center; color: var(--text-2); padding: 24px 0; font-size: 13px; }
.tx-row {
  display: flex; align-items: center; gap: 10px; background: none; border: none;
  border-bottom: 1px solid #f0f0f2; padding: 9px 2px; text-align: left; color: var(--text);
}
.tx-icon {
  width: 30px; height: 30px; background: var(--bg-card); border: 1px solid var(--border);
  border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 15px;
  flex-shrink: 0;
}
.tx-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.tx-name { font-size: 13px; font-weight: 600; }
.tx-note { font-size: 11px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tx-amount { font-size: 14px; font-weight: 700; }
.tx-amount.danger { color: var(--c-danger); }
.tx-amount.income { color: var(--c-income); }
</style>
