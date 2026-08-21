<script setup lang="ts">
defineProps<{ active: string }>()
const emit = defineEmits<{ (e: 'select', tab: string): void }>()
const tabs = [
  { id: 'entry', label: '✏️ 记账' },
  { id: 'day', label: '📅 今日' },
  { id: 'calendar', label: '🗓️ 日历' },
  { id: 'stats', label: '📊 统计' },
]
</script>

<template>
  <nav class="tab-bar">
    <button
      v-for="t in tabs" :key="t.id"
      class="tab-item" :class="{ active: active === t.id }"
      @click="emit('select', t.id)"
    >{{ t.label }}</button>
  </nav>
</template>

<style scoped>
.tab-bar {
  display: flex;
  border-top: 1px solid var(--border);
  background: var(--bg-card);
  padding-bottom: var(--safe-bottom);
}
.tab-item {
  flex: 1;
  background: none;
  border: none;
  border-top: 2px solid transparent;
  padding: 9px 0 7px;
  font-size: 12px;
  color: var(--text-2);
}
.tab-item.active {
  color: var(--c-danger);
  border-top-color: var(--c-danger);
  font-weight: 700;
}
</style>
