<script setup lang="ts">
import { computed, ref } from 'vue'
import { newId } from '../lib/db'
import type { Category, TxType } from '../lib/types'
import { useLedger } from '../stores/ledger'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const ledger = useLedger()
const editing = ref<Category | null>(null)
const list = computed(() => ({
  expense: ledger.state.categories.filter(category => category.type === 'expense'),
  income: ledger.state.categories.filter(category => category.type === 'income'),
}))

function openNew(type: TxType) {
  editing.value = { id: '', name: '', icon: '📦', color: '#8e8e93', type, isBuiltin: false }
}

async function save() {
  const category = editing.value
  if (!category || !category.name.trim()) return
  await ledger.saveCategory({
    ...category,
    id: category.id || newId(),
    name: category.name.trim(),
    icon: category.icon || '📦',
  })
  editing.value = null
}

async function remove(id: string) {
  const category = ledger.state.categories.find(item => item.id === id)
  if (!category || category.isBuiltin) return
  const confirmed = window.confirm(`删除分类「${category.name}」？该分类下已有账目将归入「其他」`)
  if (!confirmed) return
  await ledger.removeCategory(id)
}
</script>

<template>
  <div v-if="open" class="panel">
    <div class="overlay" @click="emit('close')" />
    <div class="sheet">
      <div class="sheet-head">
        <span>分类管理</span>
        <button class="sheet-close" @click="emit('close')">✕</button>
      </div>

      <div class="group">
        <h4>支出分类</h4>
        <div v-for="category in list.expense" :key="category.id" class="cat-row">
          <span class="dot" :style="{ background: category.color }" />
          <span class="cat-name">{{ category.icon }} {{ category.name }}</span>
          <span v-if="category.isBuiltin" class="builtin-tag">内置</span>
          <button class="row-btn" @click="editing = { ...category }">编辑</button>
          <button v-if="!category.isBuiltin" class="row-btn danger" @click="remove(category.id)">删除</button>
        </div>
      </div>

      <div class="group">
        <h4>收入分类</h4>
        <div v-for="category in list.income" :key="category.id" class="cat-row">
          <span class="dot" :style="{ background: category.color }" />
          <span class="cat-name">{{ category.icon }} {{ category.name }}</span>
          <span v-if="category.isBuiltin" class="builtin-tag">内置</span>
          <button class="row-btn" @click="editing = { ...category }">编辑</button>
          <button v-if="!category.isBuiltin" class="row-btn danger" @click="remove(category.id)">删除</button>
        </div>
      </div>

      <button class="btn btn-plain" @click="openNew('expense')">＋ 新增支出分类</button>
      <button class="btn btn-plain" @click="openNew('income')">＋ 新增收入分类</button>

      <div v-if="editing" class="editor">
        <input v-model="editing.name" class="field" placeholder="分类名称" maxlength="8" />
        <input v-model="editing.icon" class="field" placeholder="图标 emoji" maxlength="4" />
        <input v-model="editing.color" type="color" class="field color" />
        <div class="editor-actions">
          <button class="btn btn-plain" @click="editing = null">取消</button>
          <button class="btn btn-danger" :disabled="!editing.name.trim()" @click="save">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 50; background: rgb(0 0 0 / 40%); }
.sheet { position: fixed; right: 0; bottom: 0; left: 0; z-index: 51; display: flex; max-height: 70vh; flex-direction: column; gap: 8px; overflow-y: auto; padding: 14px 16px calc(16px + var(--safe-bottom)); border-radius: 16px 16px 0 0; background: var(--bg); }
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.group { display: flex; flex-direction: column; gap: 4px; }
.group h4 { margin-top: 4px; font-size: 12px; color: var(--text-2); }
.cat-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f0f0f2; font-size: 13px; }
.dot { width: 10px; height: 10px; border-radius: 50%; }
.cat-name { flex: 1; }
.builtin-tag { padding: 1px 5px; border-radius: 4px; background: var(--border); color: var(--text-2); font-size: 10px; }
.row-btn { border: none; background: none; color: var(--c-accent); font-size: 12px; }
.row-btn.danger { color: var(--c-danger); }
.btn-plain { border: 1px solid var(--border); background: var(--bg-card); color: var(--text); text-align: center; }
.field { width: 100%; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); padding: 9px 12px; }
.field.color { height: 40px; padding: 4px; }
.editor { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
.editor-actions { display: flex; gap: 10px; }
.editor-actions .btn { flex: 1; }
</style>
