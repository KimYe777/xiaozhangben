<script setup lang="ts">
const emit = defineEmits<{ (e: 'key', key: string): void }>()
const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'back']]
</script>

<template>
  <div class="keypad">
    <div v-for="(row, i) in rows" :key="i" class="keypad-row">
      <button v-for="k in row" :key="k" class="key" @click="emit('key', k)">
        {{ k === 'back' ? '⌫' : k }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.keypad { display: flex; flex-direction: column; gap: 6px; }
.keypad-row { display: flex; gap: 6px; }
.key {
  flex: 1;
  background: var(--bg-card);
  border: none;
  border-radius: 8px;
  padding: 11px 0;
  font-size: 17px;
  color: var(--text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.key:active { background: var(--border); }
</style>
