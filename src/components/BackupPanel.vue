<script setup lang="ts">
import { ref } from 'vue'
import { dateKey } from '../lib/date'
import { useLedger } from '../stores/ledger'
import CategoryPanel from './CategoryPanel.vue'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const ledger = useLedger()
const error = ref('')
const showCats = ref(false)
const isExporting = ref(false)

function lastBackupText(): string {
  return ledger.state.meta.lastBackupAt === 0
    ? '还没有备份过'
    : `上次备份：${dateKey(ledger.state.meta.lastBackupAt)}`
}

async function onExport() {
  if (isExporting.value) return
  error.value = ''
  isExporting.value = true
  try {
    await ledger.exportBackup()
  } catch {
    error.value = '导出失败，请重试'
  } finally {
    isExporting.value = false
  }
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    await ledger.importBackup(file)
    error.value = ''
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '导入失败'
  }
}
</script>

<template>
  <div v-if="open" class="panel">
    <div class="overlay" @click="emit('close')" />
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="backup-panel-title" :aria-busy="isExporting">
      <div class="sheet-head">
        <span id="backup-panel-title">设置</span>
        <button class="sheet-close" type="button" aria-label="关闭设置" @click="emit('close')">✕</button>
      </div>
      <p class="hint">账本只存在这部手机里，建议定期导出备份，防止数据丢失。</p>
      <p class="last">{{ lastBackupText() }}</p>
      <button class="btn btn-danger btn-export" :disabled="isExporting" @click="onExport">{{ isExporting ? '导出中…' : '导出备份' }}</button>
      <label class="btn btn-plain">
        导入备份（覆盖当前账本）
        <input class="visually-hidden" type="file" accept=".json,application/json" aria-label="选择账本备份文件" @change="onFile" />
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="link btn-manage-cats" @click="showCats = true">分类管理</button>
    </div>
    <CategoryPanel :open="showCats" @close="showCats = false" />
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 40; background: rgb(0 0 0 / 40%); }
.sheet { position: fixed; right: 0; bottom: 0; left: 0; z-index: 41; display: flex; flex-direction: column; gap: 10px; padding: 14px 16px calc(16px + var(--safe-bottom)); border-radius: 16px 16px 0 0; background: var(--bg); }
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.hint, .last { color: var(--text-2); font-size: 12px; }
.btn-plain { border: 1px solid var(--border); background: var(--bg-card); color: var(--text); text-align: center; cursor: pointer; }
.error { color: var(--c-danger); font-size: 12px; }
.link { border: none; background: none; padding: 6px 0; color: var(--c-accent); font-size: 13px; text-align: center; }
</style>
