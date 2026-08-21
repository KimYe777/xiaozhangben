<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { backupPanelOpen, useLedger } from '../stores/ledger'
import { categoryBreakdown, groupByDay, groupByMonth } from '../lib/stats'
import { addMonths, lastNDayKeys, monthKeyOf, todayKey } from '../lib/date'
import type { TxType } from '../lib/types'

echarts.use([BarChart, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const ledger = useLedger()
const subTab = ref<'d30' | 'monthly' | 'category'>('d30')
const catType = ref<TxType>('expense')
const chartEl = ref<HTMLDivElement | null>(null)
let chart: ReturnType<typeof echarts.init> | null = null

function shortLabel(key: string): string {
  return `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`
}

function render(): void {
  if (!chart) return

  if (subTab.value === 'd30') {
    const keys = lastNDayKeys(30, todayKey())
    const totals = groupByDay(ledger.state.txs)
    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['支出', '收入'], top: 0 },
      grid: { left: 8, right: 8, top: 30, bottom: 22, containLabel: true },
      xAxis: { type: 'category', data: keys.map(shortLabel), axisLabel: { interval: 4, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { fontSize: 10, formatter: (value: number) => `${value}` } },
      series: [
        { name: '支出', type: 'bar', data: keys.map(key => (totals.get(key)?.expense ?? 0) / 100), itemStyle: { color: '#ff3b30', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 10 },
        { name: '收入', type: 'bar', data: keys.map(key => (totals.get(key)?.income ?? 0) / 100), itemStyle: { color: '#34c759', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 10 },
      ],
    }, true)
    return
  }

  if (subTab.value === 'monthly') {
    const months: string[] = []
    for (let i = 11; i >= 0; i--) {
      months.push(monthKeyOf(addMonths(`${todayKey().slice(0, 7)}-01`, -i)))
    }
    const totals = groupByMonth(ledger.state.txs)
    const expense = months.map(month => (totals.get(month)?.expense ?? 0) / 100)
    const income = months.map(month => (totals.get(month)?.income ?? 0) / 100)
    const balance = months.map((_, index) => income[index] - expense[index])

    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['支出', '收入', '结余'], top: 0 },
      grid: { left: 8, right: 8, top: 30, bottom: 22, containLabel: true },
      xAxis: { type: 'category', data: months.map(month => month.slice(2)), axisLabel: { interval: 1, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { fontSize: 10, formatter: (value: number) => `${value}` } },
      series: [
        { name: '支出', type: 'bar', data: expense, itemStyle: { color: '#ff3b30', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 12 },
        { name: '收入', type: 'bar', data: income, itemStyle: { color: '#34c759', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 12 },
        { name: '结余', type: 'line', data: balance, itemStyle: { color: '#0071e3' }, symbolSize: 5 },
      ],
    }, true)
    return
  }

  const month = todayKey().slice(0, 7)
  const slices = categoryBreakdown(ledger.state.txs, catType.value, month)
  const data = slices.map(slice => {
    const category = ledger.state.categories.find(item => item.id === slice.categoryId)
    return {
      name: category?.name ?? '未分类',
      value: slice.total / 100,
      itemStyle: { color: category?.color ?? '#8e8e93' },
    }
  })
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
    legend: { bottom: 0, textStyle: { fontSize: 10 } },
    series: [{ type: 'pie', radius: ['42%', '66%'], center: ['50%', '42%'], data, label: { show: false } }],
  }, true)
}

function onResize(): void {
  chart?.resize()
}

onMounted(() => {
  chart = echarts.init(chartEl.value!)
  window.addEventListener('resize', onResize)
  watchEffect(render)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="stats">
    <div class="stats-head">
      <div class="sub-tabs">
        <button
          v-for="tab in (['d30', 'monthly', 'category'] as const)"
          :key="tab"
          class="sub-tab"
          :class="{ on: subTab === tab }"
          @click="subTab = tab"
        >
          {{ { d30: '30天', monthly: '月度', category: '分类' }[tab] }}
        </button>
      </div>
      <button class="gear" aria-label="打开备份面板" @click="backupPanelOpen = true">⚙️</button>
    </div>

    <div v-if="subTab === 'category'" class="cat-type-switch">
      <button :class="{ on: catType === 'expense' }" @click="catType = 'expense'">支出</button>
      <button :class="{ on: catType === 'income' }" @click="catType = 'income'">收入</button>
    </div>

    <div ref="chartEl" class="chart" />
  </div>
</template>

<style scoped>
.stats { padding: 8px 14px calc(70px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 8px; }
.stats-head { display: flex; justify-content: space-between; align-items: center; }
.sub-tabs { display: flex; background: #ececf0; border-radius: 10px; overflow: hidden; }
.sub-tab { border: none; background: none; padding: 5px 16px; font-size: 12px; color: var(--text-2); }
.sub-tab.on { background: var(--bg-card); color: var(--c-accent); font-weight: 600; }
.gear { border: none; background: none; font-size: 18px; padding: 4px 6px; }
.cat-type-switch { display: flex; gap: 8px; }
.cat-type-switch button { border: 1px solid var(--border); background: var(--bg-card); border-radius: 8px; padding: 4px 14px; font-size: 12px; color: var(--text-2); }
.cat-type-switch button.on { background: #ffe9e7; border-color: var(--c-danger); color: var(--c-danger); font-weight: 600; }
.cat-type-switch button:last-child.on { background: #e9f9ef; border-color: var(--c-income); color: var(--c-income); }
.chart { width: 100%; height: 340px; }
</style>
