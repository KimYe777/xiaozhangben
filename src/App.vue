<script setup lang="ts">
import { ref } from 'vue'
import BackupPanel from './components/BackupPanel.vue'
import TabBar from './components/TabBar.vue'
import { backupPanelOpen, useLedger } from './stores/ledger'
import CalendarView from './views/CalendarView.vue'
import DayView from './views/DayView.vue'
import EntryView from './views/EntryView.vue'
import StatsView from './views/StatsView.vue'

const ledger = useLedger()
void ledger.init()

const activeTab = ref('entry')
const requestedEntryDate = ref<string | undefined>()
const reminderDismissed = ref(false)

function openEntryForDate(dateKey: string) {
  requestedEntryDate.value = dateKey
  activeTab.value = 'entry'
}

function openBackup() {
  activeTab.value = 'stats'
  backupPanelOpen.value = true
}

async function retryInit() {
  await ledger.init()
}
</script>

<template>
  <div class="app">
    <div v-if="!ledger.state.ready" class="loading" role="status">
      <template v-if="ledger.state.initError">
        <p>{{ ledger.state.initError }}</p>
        <button class="retry-init" @click="retryInit">重新加载</button>
      </template>
      <template v-else>正在加载账本…</template>
    </div>
    <template v-else>
      <div v-if="ledger.state.dataLossSuspected" class="banner danger">
        <span>本地账本疑似被系统清理，请恢复备份</span>
        <button @click="openBackup">恢复备份</button>
      </div>
      <div v-else-if="ledger.backupOverdueDays.value >= 30 && !reminderDismissed" class="banner">
        <span>已 {{ ledger.backupOverdueDays.value }} 天未备份，建议导出一份备份</span>
        <button @click="openBackup">去备份</button>
        <button class="banner-close" aria-label="关闭备份提醒" @click="reminderDismissed = true">✕</button>
      </div>

      <main v-show="activeTab === 'entry'"><EntryView :requested-date="requestedEntryDate" /></main>
      <main v-show="activeTab === 'day'"><DayView /></main>
      <main v-show="activeTab === 'calendar'"><CalendarView @record="openEntryForDate" /></main>
      <main v-show="activeTab === 'stats'"><StatsView :active="activeTab === 'stats'" /></main>

      <TabBar :active="activeTab" @select="activeTab = $event" />
      <BackupPanel :open="backupPanelOpen" @close="backupPanelOpen = false" />
    </template>
  </div>
</template>

<style scoped>
.app { display: flex; min-height: 100vh; flex-direction: column; padding-top: var(--safe-top); }
.loading { padding: 40px 16px; color: var(--text-2); font-size: 13px; text-align: center; }
.retry-init { margin-top: 10px; border: none; border-radius: 8px; padding: 8px 14px; background: var(--c-accent); color: #fff; }
main { flex: 1; }
.app > .tab-bar { position: sticky; bottom: 0; }
.banner { display: flex; align-items: center; gap: 8px; padding: 8px 14px; background: #fff4ce; color: #765500; font-size: 12px; }
.banner.danger { background: #ffe9e7; color: var(--c-danger); }
.banner button { margin-left: auto; border: none; background: none; color: inherit; font-size: 12px; font-weight: 700; }
.banner-close { margin-left: 0 !important; padding: 2px 4px !important; background: none !important; cursor: pointer; font-size: 15px !important; }
</style>
