<script setup lang="ts">
import { ref } from 'vue'
import type { Category, TxType } from '../lib/types'

const props = withDefaults(defineProps<{
  type: TxType
  categories: Category[]
  selectedId: string | null
  max?: number
}>(), { max: 8 })

const emit = defineEmits<{ (e: 'select', id: string): void }>()

const expanded = ref(false)

const visible = () => {
  if (expanded.value || props.categories.length <= props.max) return props.categories
  return props.categories.slice(0, props.max)
}
</script>

<template>
  <div class="cat-grid">
    <button
      v-for="c in visible()" :key="c.id"
      class="cat" :class="{ selected: selectedId === c.id }"
      @click="emit('select', c.id)"
    >
      <span class="cat-icon">{{ c.icon }}</span>
      <span class="cat-name">{{ c.name }}</span>
    </button>
    <button
      v-if="categories.length > max && !expanded"
      class="cat cat-more" @click="expanded = true"
    >
      <span class="cat-icon">＋</span>
      <span class="cat-name">更多</span>
    </button>
  </div>
</template>

<style scoped>
.cat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.cat {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 0 7px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  color: var(--text);
}
.cat.selected {
  background: #ffe9e7;
  border-color: var(--c-danger);
  color: var(--c-danger);
  font-weight: 600;
}
.cat-icon { font-size: 15px; }
.cat-name { font-size: 11px; }
.cat-more { color: var(--text-2); border-style: dashed; }
</style>
