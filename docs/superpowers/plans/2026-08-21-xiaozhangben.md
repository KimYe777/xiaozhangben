# 小账本 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建「小账本」——一个 iPhone 优先、完全离线、数据只存手机本地的记账 PWA（随花随记 + 批量补记 + 日历 + 统计 + 备份恢复）。

**Architecture:** Vue 3 + Vite 8 纯静态单页应用，无路由（Tab 切换用 v-show 保持各视图状态）。所有数据存本地 IndexedDB（idb 封装），应用无任何上传接口。ECharts 6 按需引入画统计图。vite-plugin-pwa 生成 Service Worker 实现离线与自动更新。核心逻辑（金额/日期/统计/备份/存储）全部纯函数化并单元测试；组件用 @vue/test-utils + jsdom 冒烟测试。base 使用相对路径 `./`，构建产物可部署到 GitHub Pages 任意仓库子路径；Gitee 仅作源码镜像（Gitee Pages 已下线）。

**Tech Stack:** vue ^3.5.41 · vite ^8.2.2 · @vitejs/plugin-vue ^6.0.8 · typescript ~5.9.3 · vue-tsc ^3.3.10 · vitest ^4.1.11 · @vue/test-utils ^2.4.11 · jsdom ^30.0.1 · fake-indexeddb ^6.2.5 · echarts ^6.1.0 · idb ^8.0.3 · vite-plugin-pwa ^1.3.0 · sharp ^0.35.3 · @types/node ^22

**Spec:** docs/superpowers/specs/2026-08-21-xiaozhangben-design.md

## Global Constraints

（以下规则对**每一个** Task 隐式生效，任何 Task 不得违反）

- 应用名「小账本」；所有用户可见文案为**简体中文**
- 支出统一红色 `#ff3b30`，收入统一绿色 `#34c759`（全应用一致，图表、按钮、金额文字都用这两个值）
- 金额一律整数**分**存储（字段名 `amountFen`），界面输入最多两位小数；空金额或 0 不可保存
- 数据只存本地 IndexedDB（库名 `xiaozhangben`）；代码中**不得出现**任何把用户数据发往外部的网络请求（fetch/XHR/WebSocket/beacon 一律禁止）
- 删除任何账目必须二次确认（`window.confirm`）；删除分类时旧账自动归入同类型「其他」；内置分类（`isBuiltin: true`）不可删除
- 目标环境 iPhone Safari（iOS 16+），安装后**完全离线可用**；布局必须适配 `viewport-fit=cover`（safe-area）
- 每个 Task 以 `git add` + `git commit` 收尾（commit message 格式见各 Task 步骤）
- Node 版本要求 ≥ 22.12（Vite 8 要求）；包管理器用 npm；依赖版本以 package.json 锁定的为准，不得随意升级主版本
- 项目根目录：`C:\Users\gnosn\xiaozhangben`；所有测试文件放 `tests/`，命名 `*.test.ts`

---

## 文件结构总览

```
xiaozhangben/
├── package.json / tsconfig.json / vite.config.ts / index.html
├── scripts/gen-icons.mjs          # sharp 生成 PWA 图标
├── public/icons/                  # icon-192 / icon-512 / maskable-512 / apple-touch-icon
├── src/
│   ├── main.ts                    # createApp 入口
│   ├── App.vue                    # Tab 壳 + 横幅（Task 15 组装）
│   ├── styles/base.css            # 全局变量与通用类
│   ├── lib/
│   │   ├── types.ts               # Tx / Category / Meta / NewTxInput（Task 1）
│   │   ├── money.ts               # 键盘输入与分↔元（Task 2）
│   │   ├── date.ts                # 日期键/月历网格/时间工具（Task 3）
│   │   ├── categories.ts          # 内置分类 + 高频排序（Task 4）
│   │   ├── stats.ts               # 汇总/分组/占比（Task 5）
│   │   ├── backup.ts              # 备份序列化/校验（Task 6）
│   │   └── db.ts                  # IndexedDB 数据层（Task 7）
│   ├── stores/ledger.ts           # 响应式账本单例（Task 8）
│   ├── components/
│   │   ├── TabBar.vue / MoneyKeypad.vue / CategoryGrid.vue / SummaryBar.vue   # Task 9
│   │   ├── TxList.vue / TxEditor.vue                                          # Task 12
│   │   └── CategoryPanel.vue / BackupPanel.vue                                # Task 15
│   └── views/
│       ├── EntryView.vue          # Task 10（单笔）+ Task 11（批量）
│       ├── DayView.vue            # Task 12
│       ├── CalendarView.vue       # Task 13
│       └── StatsView.vue          # Task 14
└── tests/                         # money/date/categories/stats/backup/db/ledger/components.test.ts
```

---

### Task 1: 项目脚手架与类型定义

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/App.vue`（占位壳）, `src/styles/base.css`, `src/lib/types.ts`, `.gitignore`
- Test: `tests/types.smoke.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `src/lib/types.ts`：
    ```ts
    export type TxType = 'expense' | 'income'
    export interface Tx {
      id: string
      type: TxType
      amountFen: number
      categoryId: string
      note: string
      timestamp: number
    }
    export interface Category {
      id: string
      name: string
      icon: string
      color: string
      type: TxType
      isBuiltin: boolean
    }
    export interface Meta {
      key: 'main'
      lastBackupAt: number
      schemaVersion: number
    }
    export type NewTxInput = Omit<Tx, 'id'>
    ```
  - 全局样式变量：`--c-danger: #ff3b30`、`--c-income: #34c759`、`--bg: #f8f8fa`、`--bg-card: #fff`、`--border: #e5e5ea`、`--text: #1d1d1f`、`--text-2: #8e8e93`、`--c-accent: #0071e3`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "xiaozhangben",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "icons": "node scripts/gen-icons.mjs"
  },
  "dependencies": {
    "echarts": "^6.1.0",
    "idb": "^8.0.3",
    "vue": "^3.5.41"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@vitejs/plugin-vue": "^6.0.8",
    "@vue/test-utils": "^2.4.11",
    "fake-indexeddb": "^6.2.5",
    "jsdom": "^30.0.1",
    "sharp": "^0.35.3",
    "typescript": "~5.9.3",
    "vite": "^8.2.2",
    "vite-plugin-pwa": "^1.3.0",
    "vitest": "^4.1.11",
    "vue-tsc": "^3.3.10"
  }
}
```

- [ ] **Step 2: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "verbatimModuleSyntax": true,
    "types": ["vite/client"],
    "noEmit": true
  },
  "include": ["src/**/*.ts", "src/**/*.vue", "tests/**/*.ts", "vite.config.ts"]
}
```

- [ ] **Step 3: 创建 vite.config.ts**（vitest 4 从 `vitest/config` 导出 defineConfig）

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './',
  plugins: [vue()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

说明：`base: './'` 是**硬性要求**——构建产物用相对路径，才能部署到 Pages 的任意子路径。PWA 插件配置在 Task 16 加入，现在不要加。

- [ ] **Step 4: 创建 index.html**

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>小账本</title>
  <meta name="theme-color" content="#ff3b30" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="小账本" />
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

- [ ] **Step 5: 创建 src/main.ts、src/lib/types.ts（内容见本 Task Interfaces）、src/styles/base.css、src/App.vue 占位壳**

`src/main.ts`：
```ts
import { createApp } from 'vue'
import App from './App.vue'
import './styles/base.css'

createApp(App).mount('#app')
```

`src/styles/base.css`：
```css
:root {
  --c-danger: #ff3b30;
  --c-income: #34c759;
  --c-accent: #0071e3;
  --bg: #f8f8fa;
  --bg-card: #ffffff;
  --border: #e5e5ea;
  --text: #1d1d1f;
  --text-2: #8e8e93;
  --radius: 12px;
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
}
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
html, body { height: 100%; }
body {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
  background: var(--bg);
  color: var(--text);
  font-size: 15px;
  line-height: 1.5;
  user-select: none;
  -webkit-user-select: none;
}
input, textarea { user-select: text; -webkit-user-select: text; font-family: inherit; font-size: 15px; }
.card { background: var(--bg-card); border-radius: var(--radius); }
.btn {
  display: block; width: 100%; border: none; border-radius: 10px;
  padding: 12px 0; font-size: 15px; font-weight: 600; color: #fff;
}
.btn-danger { background: var(--c-danger); }
.btn-income { background: var(--c-income); }
.btn:disabled { opacity: 0.4; }
.banner {
  padding: 8px 14px; font-size: 12px; background: #fff7e6; color: #8a5a00;
  border-bottom: 1px solid #ffe1a8; display: flex; align-items: center; gap: 8px;
}
.banner.danger { background: #ffeceb; color: #b3261e; border-color: #ffb3ae; }
.banner button {
  margin-left: auto; border: none; border-radius: 6px; padding: 4px 10px;
  background: var(--c-accent); color: #fff; font-size: 12px;
}
.banner .banner-close { margin-left: 8px; color: inherit; opacity: 0.6; }
.toast {
  position: fixed; left: 50%; bottom: 110px; transform: translateX(-50%);
  background: rgba(0,0,0,0.75); color: #fff; padding: 8px 18px; border-radius: 18px;
  font-size: 13px; z-index: 99; pointer-events: none;
}
```

`src/App.vue` 占位壳（本 Task 只验证脚手架能跑，Task 15 会重写）：
```vue
<template>
  <div class="app">
    <main>小账本脚手架就绪</main>
  </div>
</template>
```

`.gitignore`：
```
node_modules/
dist/
dev-dist/
*.local
```

- [ ] **Step 6: 写冒烟测试 tests/types.smoke.test.ts**

```ts
import { describe, it, expect } from 'vitest'
import type { Tx, Category, Meta, NewTxInput } from '../src/lib/types'

describe('types', () => {
  it('Meta key is fixed to main', () => {
    const m: Meta = { key: 'main', lastBackupAt: 0, schemaVersion: 1 }
    expect(m.key).toBe('main')
  })
  it('NewTxInput excludes id', () => {
    const input: NewTxInput = { type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: Date.now() }
    // @ts-expect-error id 不应存在
    input.id
    expect(input.amountFen).toBe(100)
  })
  it('Tx requires id', () => {
    const tx: Tx = { id: 'a', type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: 1 }
    expect(tx.id).toBe('a')
  })
})
```

- [ ] **Step 7: 安装依赖并跑通**

Run: `npm install`
Expected: 无报错，`node_modules` 生成。

- [ ] **Step 8: 跑测试与构建验证脚手架**

Run: `npx vitest run`
Expected: 3 tests PASS。

Run: `npm run build`
Expected: 生成 `dist/index.html`、`dist/assets/`，无 TS 报错。

Run: `npm run dev`（启动后浏览器打开 `http://localhost:5173` 看到"小账本脚手架就绪"，然后 Ctrl+C 停掉）
Expected: 页面显示占位文字。

- [ ] **Step 9: Commit**

```bash
git add .
git commit -m "chore: 脚手架与类型定义"
```

---

### Task 2: money.ts 金额核心

**Files:**
- Create: `src/lib/money.ts`
- Test: `tests/money.test.ts`

**Interfaces:**
- Consumes: 无（纯函数模块）
- Produces:
  ```ts
  export function appendKey(cur: string, key: string): string
  export function removeKey(cur: string): string
  export function amountStrToFen(s: string): number
  export function formatFen(fen: number): string
  export function formatYuan(fen: number): string
  ```

**行为约定**（写死，后续所有界面依赖这些规则）：
- `appendKey`：`key` 为数字或 `.`；已有小数点时忽略 `.`；小数最多 2 位；整数部分最多 7 位；当前为 `'0'` 时按数字键直接替换；空串按 `.` 得 `'0.'`；非法 key 原样返回
- `removeKey`：去掉最后一个字符
- `amountStrToFen`：`''`/`'.'`/非法 → `0`；`'12.3'` → `1230`；`'12.345'` → 四舍五入到分；三位小数按十进制精确舍入（`'1.005'` → `101`，禁用浮点乘法）
- `formatFen`：`1234` → `'12.34'`（无千分位）
- `formatYuan`：`123456` → `'1,234.56'`（千分位，用于展示）

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import { appendKey, removeKey, amountStrToFen, formatFen, formatYuan } from '../src/lib/money'

describe('appendKey', () => {
  it('空串追加数字', () => expect(appendKey('', '1')).toBe('1'))
  it('空串点号得 0.', () => expect(appendKey('', '.')).toBe('0.'))
  it('0 后按 5 直接替换', () => expect(appendKey('0', '5')).toBe('5'))
  it('只允许一个小数点', () => expect(appendKey('1.5', '.')).toBe('1.5'))
  it('小数最多两位', () => expect(appendKey('1.55', '6')).toBe('1.55'))
  it('整数最多七位', () => expect(appendKey('1234567', '8')).toBe('1234567'))
  it('非法键原样返回', () => expect(appendKey('1', 'a')).toBe('1'))
  it('连续输入', () => {
    let s = appendKey('', '1')
    s = appendKey(s, '2')
    s = appendKey(s, '.')
    s = appendKey(s, '5')
    expect(s).toBe('12.5')
  })
})

describe('removeKey', () => {
  it('删除末位', () => expect(removeKey('12.5')).toBe('12.'))
  it('空串安全', () => expect(removeKey('')).toBe(''))
})

describe('amountStrToFen', () => {
  it('空串为 0', () => expect(amountStrToFen('')).toBe(0))
  it('点号串为 0', () => expect(amountStrToFen('.')).toBe(0))
  it('非法字符串为 0', () => expect(amountStrToFen('abc')).toBe(0))
  it('0 为 0', () => expect(amountStrToFen('0')).toBe(0))
  it('负数为 0', () => expect(amountStrToFen('-5')).toBe(0))
  it('12.3 转为 1230 分', () => expect(amountStrToFen('12.3')).toBe(1230))
  it('12.345 四舍五入', () => expect(amountStrToFen('12.345')).toBe(1235))
  it('1.005 精确四舍五入为 101 分', () => expect(amountStrToFen('1.005')).toBe(101))
  it('整数', () => expect(amountStrToFen('3')).toBe(300))
})

describe('formatFen / formatYuan', () => {
  it('formatFen 补零', () => expect(formatFen(1234)).toBe('12.34'))
  it('formatYuan 千分位', () => expect(formatYuan(123456)).toBe('1,234.56'))
  it('formatYuan 负零容忍：0 分显示 0.00', () => expect(formatYuan(0)).toBe('0.00'))
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/money.test.ts`
Expected: FAIL（找不到模块 `../src/lib/money`）。

- [ ] **Step 3: 实现最小代码**

```ts
export function appendKey(cur: string, key: string): string {
  if (key === '.') {
    if (cur.includes('.')) return cur
    return cur === '' ? '0.' : cur + '.'
  }
  if (!/^\d$/.test(key)) return cur
  if (cur === '0') return key
  const [int, dec] = cur.split('.')
  if (dec !== undefined) {
    if (dec.length >= 2) return cur
    return cur + key
  }
  if (int.length >= 7) return cur
  return cur + key
}

export function removeKey(cur: string): string {
  return cur.slice(0, -1)
}

export function amountStrToFen(s: string): number {
  if (s === '' || s === '.') return 0
  // 十进制精确解析并舍入到分；浮点乘法对部分三位小数会静默少算 1 分（如 1.005*100=100.499…）
  const m = /^(\d+)(?:\.(\d*))?$/.exec(s)
  if (!m) return 0
  const intPart = Number(m[1])
  const decPart = (m[2] ?? '').padEnd(3, '0').slice(0, 3)
  return intPart * 100 + Math.round(parseInt(decPart, 10) / 10)
}

export function formatFen(fen: number): string {
  return (fen / 100).toFixed(2)
}

export function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/money.test.ts`
Expected: 全部 PASS（17 个断言）。

- [ ] **Step 5: Commit**

```bash
git add src/lib/money.ts tests/money.test.ts
git commit -m "feat: 金额输入与分元换算核心"
```

---

### Task 3: date.ts 日期核心

**Files:**
- Create: `src/lib/date.ts`
- Test: `tests/date.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  ```ts
  export const DAY_MS = 86_400_000
  export function dateKey(ts: number): string          // 'YYYY-MM-DD'（本地时区）
  export function todayKey(): string
  export function keyToDate(key: string): Date          // 本地时区解析
  export function addDays(key: string, n: number): string
  export function monthKeyOf(key: string): string       // 'YYYY-MM'
  export function yearMonthOf(key: string): { year: number; month: number }  // month 1-12
  export function addMonths(key: string, n: number): string  // 返回 'YYYY-MM-01'
  export function weekdayCn(key: string): string        // '星期日'..'星期六'
  export function fmtCn(key: string): string            // '8月20日'
  export interface MonthCell { key: string; day: number }  // day=0 表示空白格
  export function monthGrid(year: number, month: number): MonthCell[]  // 固定 42 格，周一开头
  export function lastNDayKeys(n: number, endKey: string): string[]  // 升序，含 endKey
  export function nowTimeOfDayMs(): number              // 自本地 0 点起的毫秒数
  export function tsOf(key: string, timeOfDayMs: number): number
  ```

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import {
  DAY_MS, dateKey, todayKey, keyToDate, addDays, monthKeyOf, yearMonthOf,
  addMonths, weekdayCn, fmtCn, monthGrid, lastNDayKeys, nowTimeOfDayMs, tsOf,
} from '../src/lib/date'

describe('dateKey', () => {
  it('格式化为 YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 7, 20, 8, 30).getTime())).toBe('2026-08-20')
  })
})

describe('addDays', () => {
  it('跨月进位', () => expect(addDays('2026-08-31', 1)).toBe('2026-09-01'))
  it('跨月退位', () => expect(addDays('2026-08-01', -1)).toBe('2026-07-31'))
  it('跨年', () => expect(addDays('2026-01-01', -1)).toBe('2025-12-31'))
})

describe('addMonths', () => {
  it('月份加一', () => expect(addMonths('2026-08-01', 1)).toBe('2026-09-01'))
  it('跨年', () => expect(addMonths('2026-01-01', -1)).toBe('2025-12-01'))
})

describe('weekdayCn / fmtCn', () => {
  it('2026-08-20 是星期四', () => expect(weekdayCn('2026-08-20')).toBe('星期四'))
  it('fmtCn', () => expect(fmtCn('2026-08-20')).toBe('8月20日'))
})

describe('monthGrid', () => {
  it('固定 42 格', () => expect(monthGrid(2026, 8).length).toBe(42))
  it('2026-08 前 5 格空白（8/1 是周六）', () => {
    const cells = monthGrid(2026, 8)
    expect(cells.slice(0, 5).every(c => c.day === 0)).toBe(true)
    expect(cells[5].key).toBe('2026-08-01')
  })
  it('周一起始：8/3（周一）在第 8 格', () => {
    const cells = monthGrid(2026, 8)
    expect(cells[7].key).toBe('2026-08-03')
  })
  it('2026-02 平年 28 天', () => {
    const cells = monthGrid(2026, 2)
    expect(cells.filter(c => c.day > 0).length).toBe(28)
  })
})

describe('lastNDayKeys', () => {
  it('升序且含 endKey', () => {
    const keys = lastNDayKeys(3, '2026-08-20')
    expect(keys).toEqual(['2026-08-18', '2026-08-19', '2026-08-20'])
  })
})

describe('tsOf / nowTimeOfDayMs', () => {
  it('tsOf 落在指定日', () => {
    const ts = tsOf('2026-08-20', 0)
    expect(dateKey(ts)).toBe('2026-08-20')
  })
  it('nowTimeOfDayMs 在一天范围内', () => {
    const t = nowTimeOfDayMs()
    expect(t).toBeGreaterThanOrEqual(0)
    expect(t).toBeLessThan(DAY_MS)
  })
})

describe('keyToDate / monthKeyOf / yearMonthOf / todayKey', () => {
  it('keyToDate 往返', () => expect(dateKey(keyToDate('2026-08-20').getTime())).toBe('2026-08-20'))
  it('monthKeyOf', () => expect(monthKeyOf('2026-08-20')).toBe('2026-08'))
  it('yearMonthOf', () => expect(yearMonthOf('2026-08-20')).toEqual({ year: 2026, month: 8 }))
  it('todayKey 格式', () => expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/date.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
export const DAY_MS = 86_400_000

const pad = (n: number) => String(n).padStart(2, '0')

export function dateKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey(): string {
  return dateKey(Date.now())
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = keyToDate(key)
  d.setDate(d.getDate() + n)
  return dateKey(d.getTime())
}

export function monthKeyOf(key: string): string {
  return key.slice(0, 7)
}

export function yearMonthOf(key: string): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number)
  return { year: y, month: m }
}

export function addMonths(key: string, n: number): string {
  const { year, month } = yearMonthOf(key)
  const d = new Date(year, month - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
}

const WEEKDAYS_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export function weekdayCn(key: string): string {
  return WEEKDAYS_CN[keyToDate(key).getDay()]
}

export function fmtCn(key: string): string {
  const d = keyToDate(key)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export interface MonthCell { key: string; day: number }

export function monthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(year, month - 1, 1)
  const lead = (first.getDay() + 6) % 7 // 周一开头：周日(0)→6，周一(1)→0
  const days = new Date(year, month, 0).getDate()
  const cells: MonthCell[] = []
  for (let i = 0; i < lead; i++) cells.push({ key: '', day: 0 })
  for (let d = 1; d <= days; d++) cells.push({ key: `${year}-${pad(month)}-${pad(d)}`, day: d })
  while (cells.length < 42) cells.push({ key: '', day: 0 })
  return cells
}

export function lastNDayKeys(n: number, endKey: string): string[] {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) keys.push(addDays(endKey, -i))
  return keys
}

export function nowTimeOfDayMs(): number {
  const now = new Date()
  return now.getHours() * 3_600_000
    + now.getMinutes() * 60_000
    + now.getSeconds() * 1_000
    + now.getMilliseconds()
}

export function tsOf(key: string, timeOfDayMs: number): number {
  return keyToDate(key).getTime() + timeOfDayMs
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/date.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/date.ts tests/date.test.ts
git commit -m "feat: 日期键与月历网格核心"
```

---

### Task 4: categories.ts 内置分类与高频排序

**Files:**
- Create: `src/lib/categories.ts`
- Test: `tests/categories.test.ts`

**Interfaces:**
- Consumes: `types.ts` 的 `Category` / `TxType`
- Produces:
  ```ts
  export const BUILTIN_EXPENSE: Category[]
  export const BUILTIN_INCOME: Category[]
  export const BUILTIN_CATEGORIES: Category[]
  export const OTHER_EXPENSE_ID = 'e-other'
  export const OTHER_INCOME_ID = 'i-other'
  export function defaultCategoryId(type: TxType): string   // 'e-commute' | 'i-salary'
  export function fallbackOtherId(type: TxType): string     // 'e-other' | 'i-other'
  export function sortByUsage(cats: Category[], usage: Map<string, number>): Category[]  // 频次降序，频次相同保持原顺序
  ```

**内置分类 id 固定**（写入数据，改不得）：`e-commute 通勤🚇#ff9f0a / e-food 餐饮🍜#ff3b30 / e-shopping 购物🛒#0071e3 / e-fun 娱乐🎮#af52de / e-home 居住🏠#34c759 / e-health 医疗💊#ff6482 / e-other 其他📦#8e8e93 / i-salary 工资💰#34c759 / i-parttime 兼职💼#0071e3 / i-invest 理财📈#ff9f0a / i-redpacket 红包🧧#ff3b30 / i-other 其他收入🎁#8e8e93`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import {
  BUILTIN_CATEGORIES, BUILTIN_EXPENSE, BUILTIN_INCOME,
  OTHER_EXPENSE_ID, OTHER_INCOME_ID,
  defaultCategoryId, fallbackOtherId, sortByUsage,
} from '../src/lib/categories'

describe('内置分类', () => {
  it('支出 7 个 + 收入 5 个 = 12 个', () => {
    expect(BUILTIN_EXPENSE).toHaveLength(7)
    expect(BUILTIN_INCOME).toHaveLength(5)
    expect(BUILTIN_CATEGORIES).toHaveLength(12)
  })
  it('全部 isBuiltin 且 id 唯一', () => {
    const ids = new Set(BUILTIN_CATEGORIES.map(c => c.id))
    expect(ids.size).toBe(12)
    expect(BUILTIN_CATEGORIES.every(c => c.isBuiltin)).toBe(true)
  })
  it('id 固定不可变', () => {
    expect(BUILTIN_CATEGORIES.map(c => c.id)).toContain('e-commute')
    expect(BUILTIN_CATEGORIES.map(c => c.id)).toContain('i-salary')
  })
})

describe('defaultCategoryId / fallbackOtherId', () => {
  it('默认支出=通勤，默认收入=工资', () => {
    expect(defaultCategoryId('expense')).toBe('e-commute')
    expect(defaultCategoryId('income')).toBe('i-salary')
  })
  it('兜底其他', () => {
    expect(fallbackOtherId('expense')).toBe(OTHER_EXPENSE_ID)
    expect(fallbackOtherId('income')).toBe(OTHER_INCOME_ID)
  })
})

describe('sortByUsage', () => {
  it('频次降序，频次相同保持原顺序', () => {
    const usage = new Map([['e-food', 10], ['e-commute', 20]])
    const sorted = sortByUsage(BUILTIN_EXPENSE, usage)
    expect(sorted[0].id).toBe('e-commute')
    expect(sorted[1].id).toBe('e-food')
    expect(sorted[2].id).toBe('e-shopping') // 0 频次，保持内置顺序
  })
  it('不修改原数组', () => {
    const before = [...BUILTIN_EXPENSE]
    sortByUsage(BUILTIN_EXPENSE, new Map())
    expect(BUILTIN_EXPENSE.map(c => c.id)).toEqual(before.map(c => c.id))
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/categories.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
import type { Category, TxType } from './types'

export const BUILTIN_EXPENSE: Category[] = [
  { id: 'e-commute', name: '通勤', icon: '🚇', color: '#ff9f0a', type: 'expense', isBuiltin: true },
  { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true },
  { id: 'e-shopping', name: '购物', icon: '🛒', color: '#0071e3', type: 'expense', isBuiltin: true },
  { id: 'e-fun', name: '娱乐', icon: '🎮', color: '#af52de', type: 'expense', isBuiltin: true },
  { id: 'e-home', name: '居住', icon: '🏠', color: '#34c759', type: 'expense', isBuiltin: true },
  { id: 'e-health', name: '医疗', icon: '💊', color: '#ff6482', type: 'expense', isBuiltin: true },
  { id: 'e-other', name: '其他', icon: '📦', color: '#8e8e93', type: 'expense', isBuiltin: true },
]

export const BUILTIN_INCOME: Category[] = [
  { id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true },
  { id: 'i-parttime', name: '兼职', icon: '💼', color: '#0071e3', type: 'income', isBuiltin: true },
  { id: 'i-invest', name: '理财', icon: '📈', color: '#ff9f0a', type: 'income', isBuiltin: true },
  { id: 'i-redpacket', name: '红包', icon: '🧧', color: '#ff3b30', type: 'income', isBuiltin: true },
  { id: 'i-other', name: '其他收入', icon: '🎁', color: '#8e8e93', type: 'income', isBuiltin: true },
]

export const BUILTIN_CATEGORIES: Category[] = [...BUILTIN_EXPENSE, ...BUILTIN_INCOME]

export const OTHER_EXPENSE_ID = 'e-other'
export const OTHER_INCOME_ID = 'i-other'

export function defaultCategoryId(type: TxType): string {
  return type === 'expense' ? 'e-commute' : 'i-salary'
}

export function fallbackOtherId(type: TxType): string {
  return type === 'expense' ? OTHER_EXPENSE_ID : OTHER_INCOME_ID
}

export function sortByUsage(cats: Category[], usage: Map<string, number>): Category[] {
  return [...cats].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0))
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/categories.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/categories.ts tests/categories.test.ts
git commit -m "feat: 内置分类与高频排序"
```

---

### Task 5: stats.ts 汇总统计

**Files:**
- Create: `src/lib/stats.ts`
- Test: `tests/stats.test.ts`

**Interfaces:**
- Consumes: `types.ts` 的 `Tx` / `TxType`；`date.ts` 的 `dateKey` / `monthKeyOf`
- Produces:
  ```ts
  export interface TypeTotals { expense: number; income: number }
  export function totalsByType(txs: Tx[]): TypeTotals
  export function groupByDay(txs: Tx[]): Map<string, TypeTotals>
  export function groupByMonth(txs: Tx[]): Map<string, TypeTotals>
  export function txsOfDay(txs: Tx[], key: string): Tx[]
  export function txsOfMonth(txs: Tx[], month: string): Tx[]
  export interface CategorySlice { categoryId: string; total: number }
  export function categoryBreakdown(txs: Tx[], type: TxType, month: string): CategorySlice[]  // total 降序
  ```

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import {
  totalsByType, groupByDay, groupByMonth, txsOfDay, txsOfMonth, categoryBreakdown,
} from '../src/lib/stats'
import type { Tx } from '../src/lib/types'

const mk = (id: string, type: 'expense' | 'income', amountFen: number, categoryId: string, ts: number, note = ''): Tx =>
  ({ id, type, amountFen, categoryId, note, timestamp: ts })

describe('totalsByType', () => {
  it('分类合计', () => {
    const txs = [
      mk('1', 'expense', 300, 'e-food', 1),
      mk('2', 'expense', 400, 'e-commute', 1),
      mk('3', 'income', 10000, 'i-salary', 1),
    ]
    expect(totalsByType(txs)).toEqual({ expense: 700, income: 10000 })
  })
  it('空数组', () => expect(totalsByType([])).toEqual({ expense: 0, income: 0 }))
})

describe('groupByDay / groupByMonth', () => {
  const d1 = new Date(2026, 7, 20, 9).getTime()
  const d2 = new Date(2026, 7, 21, 9).getTime()
  const d3 = new Date(2026, 8, 1, 9).getTime()
  const txs = [
    mk('1', 'expense', 300, 'e-food', d1),
    mk('2', 'expense', 400, 'e-commute', d1),
    mk('3', 'income', 1000, 'i-other', d2),
    mk('4', 'expense', 500, 'e-fun', d3),
  ]
  it('按日分组', () => {
    const m = groupByDay(txs)
    expect(m.get('2026-08-20')).toEqual({ expense: 700, income: 0 })
    expect(m.get('2026-08-21')).toEqual({ expense: 0, income: 1000 })
  })
  it('按月分组', () => {
    const m = groupByMonth(txs)
    expect(m.get('2026-08')).toEqual({ expense: 700, income: 1000 })
    expect(m.get('2026-09')).toEqual({ expense: 500, income: 0 })
  })
})

describe('txsOfDay / txsOfMonth', () => {
  const txs = [
    mk('1', 'expense', 300, 'e-food', new Date(2026, 7, 20, 9).getTime()),
    mk('2', 'expense', 400, 'e-commute', new Date(2026, 7, 21, 9).getTime()),
    mk('3', 'income', 1000, 'i-salary', new Date(2026, 8, 1, 9).getTime()),
  ]
  it('txsOfDay', () => expect(txsOfDay(txs, '2026-08-20').map(t => t.id)).toEqual(['1']))
  it('txsOfMonth', () => expect(txsOfMonth(txs, '2026-08').map(t => t.id)).toEqual(['1', '2']))
})

describe('categoryBreakdown', () => {
  it('按月按类型分组并降序', () => {
    const txs = [
      mk('1', 'expense', 300, 'e-food', new Date(2026, 7, 5).getTime()),
      mk('2', 'expense', 500, 'e-food', new Date(2026, 7, 10).getTime()),
      mk('3', 'expense', 200, 'e-commute', new Date(2026, 7, 12).getTime()),
      mk('4', 'expense', 999, 'e-fun', new Date(2026, 8, 1).getTime()), // 不属于 8 月
      mk('5', 'income', 1000, 'i-salary', new Date(2026, 7, 15).getTime()), // 不属于支出
    ]
    const slices = categoryBreakdown(txs, 'expense', '2026-08')
    expect(slices).toEqual([
      { categoryId: 'e-food', total: 800 },
      { categoryId: 'e-commute', total: 200 },
    ])
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/stats.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
import type { Tx, TxType } from './types'
import { dateKey, monthKeyOf } from './date'

export interface TypeTotals { expense: number; income: number }

const emptyTotals = (): TypeTotals => ({ expense: 0, income: 0 })

function add(t: TypeTotals, tx: Tx): TypeTotals {
  if (tx.type === 'expense') t.expense += tx.amountFen
  else t.income += tx.amountFen
  return t
}

export function totalsByType(txs: Tx[]): TypeTotals {
  let t = emptyTotals()
  for (const tx of txs) t = add(t, tx)
  return t
}

export function groupByDay(txs: Tx[]): Map<string, TypeTotals> {
  const m = new Map<string, TypeTotals>()
  for (const tx of txs) {
    const k = dateKey(tx.timestamp)
    m.set(k, add(m.get(k) ?? emptyTotals(), tx))
  }
  return m
}

export function groupByMonth(txs: Tx[]): Map<string, TypeTotals> {
  const m = new Map<string, TypeTotals>()
  for (const tx of txs) {
    const k = monthKeyOf(dateKey(tx.timestamp))
    m.set(k, add(m.get(k) ?? emptyTotals(), tx))
  }
  return m
}

export function txsOfDay(txs: Tx[], key: string): Tx[] {
  return txs.filter(t => dateKey(t.timestamp) === key)
}

export function txsOfMonth(txs: Tx[], month: string): Tx[] {
  return txs.filter(t => monthKeyOf(dateKey(t.timestamp)) === month)
}

export interface CategorySlice { categoryId: string; total: number }

export function categoryBreakdown(txs: Tx[], type: TxType, month: string): CategorySlice[] {
  const m = new Map<string, number>()
  for (const tx of txs) {
    if (tx.type !== type) continue
    if (monthKeyOf(dateKey(tx.timestamp)) !== month) continue
    m.set(tx.categoryId, (m.get(tx.categoryId) ?? 0) + tx.amountFen)
  }
  return [...m.entries()]
    .map(([categoryId, total]) => ({ categoryId, total }))
    .sort((a, b) => b.total - a.total)
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/stats.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/stats.ts tests/stats.test.ts
git commit -m "feat: 汇总统计核心"
```

---

### Task 6: backup.ts 备份编解码

**Files:**
- Create: `src/lib/backup.ts`
- Test: `tests/backup.test.ts`

**Interfaces:**
- Consumes: `types.ts` 的 `Tx` / `Category`
- Produces:
  ```ts
  export const BACKUP_SCHEMA_VERSION = 1
  export interface BackupFile {
    app: 'xiaozhangben'
    schemaVersion: number
    exportedAt: number
    categories: Category[]
    transactions: Tx[]
    lastBackupAt: number
  }
  export function buildBackup(categories: Category[], transactions: Tx[], lastBackupAt: number): BackupFile
  export function backupToJson(backup: BackupFile): string
  export function parseBackup(json: string): BackupFile  // 非法内容抛 Error
  export function backupFilename(exportedAt: number): string  // '小账本备份-2026-08-21.json'
  ```

**错误文案约定**：格式损坏/非本应用文件 → `Error('文件不是有效的账本备份')`；schemaVersion 不匹配 → `Error('备份文件版本不兼容，请更新应用后再导入')`。

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import {
  BACKUP_SCHEMA_VERSION, buildBackup, backupToJson, parseBackup, backupFilename,
} from '../src/lib/backup'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'
import type { Tx } from '../src/lib/types'

const tx: Tx = { id: 'a', type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: 1 }

describe('buildBackup / backupToJson / parseBackup', () => {
  it('往返一致', () => {
    const b = buildBackup(BUILTIN_CATEGORIES, [tx], 0)
    const parsed = parseBackup(backupToJson(b))
    expect(parsed.app).toBe('xiaozhangben')
    expect(parsed.schemaVersion).toBe(BACKUP_SCHEMA_VERSION)
    expect(parsed.transactions).toEqual([tx])
    expect(parsed.categories).toEqual(BUILTIN_CATEGORIES)
  })
  it('非 JSON 报错', () => {
    expect(() => parseBackup('不是json')).toThrow('文件不是有效的账本备份')
  })
  it('app 标记不符报错', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'other' }))).toThrow('文件不是有效的账本备份')
  })
  it('schemaVersion 不符报错', () => {
    const b = { ...buildBackup([], [], 0), schemaVersion: 999 }
    expect(() => parseBackup(JSON.stringify(b))).toThrow('备份文件版本不兼容，请更新应用后再导入')
  })
  it('交易字段损坏报错', () => {
    const b = buildBackup([], [{ id: 'x', type: 'expense', amountFen: -5, categoryId: '', note: '', timestamp: 1 }], 0)
    expect(() => parseBackup(backupToJson(b))).toThrow('文件不是有效的账本备份')
  })
  it('分类字段损坏报错', () => {
    const bad = { ...buildBackup([], [], 0), categories: [{ id: 1 }] }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('文件不是有效的账本备份')
  })
})

describe('backupFilename', () => {
  it('含日期', () => {
    const ts = new Date(2026, 7, 21, 12).getTime()
    expect(backupFilename(ts)).toBe('小账本备份-2026-08-21.json')
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/backup.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
import type { Tx, Category } from './types'

export const BACKUP_SCHEMA_VERSION = 1

export interface BackupFile {
  app: 'xiaozhangben'
  schemaVersion: number
  exportedAt: number
  categories: Category[]
  transactions: Tx[]
  lastBackupAt: number
}

const INVALID = '文件不是有效的账本备份'
const VERSION_MISMATCH = '备份文件版本不兼容，请更新应用后再导入'

function isTx(v: unknown): v is Tx {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string'
    && (o.type === 'expense' || o.type === 'income')
    && typeof o.amountFen === 'number'
    && Number.isInteger(o.amountFen)
    && o.amountFen > 0
    && typeof o.categoryId === 'string'
    && typeof o.note === 'string'
    && typeof o.timestamp === 'number'
}

function isCategory(v: unknown): v is Category {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string'
    && typeof o.name === 'string'
    && typeof o.icon === 'string'
    && typeof o.color === 'string'
    && (o.type === 'expense' || o.type === 'income')
    && typeof o.isBuiltin === 'boolean'
}

export function buildBackup(categories: Category[], transactions: Tx[], lastBackupAt: number): BackupFile {
  return {
    app: 'xiaozhangben',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: Date.now(),
    categories,
    transactions,
    lastBackupAt,
  }
}

export function backupToJson(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

export function parseBackup(json: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error(INVALID)
  }
  if (typeof raw !== 'object' || raw === null) throw new Error(INVALID)
  const o = raw as Record<string, unknown>
  if (o.app !== 'xiaozhangben') throw new Error(INVALID)
  if (o.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new Error(VERSION_MISMATCH)
  if (!Array.isArray(o.categories) || !o.categories.every(isCategory)) throw new Error(INVALID)
  if (!Array.isArray(o.transactions) || !o.transactions.every(isTx)) throw new Error(INVALID)
  if (typeof o.exportedAt !== 'number' || typeof o.lastBackupAt !== 'number') throw new Error(INVALID)
  return {
    app: 'xiaozhangben',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: o.exportedAt,
    categories: o.categories,
    transactions: o.transactions,
    lastBackupAt: o.lastBackupAt,
  }
}

export function backupFilename(exportedAt: number): string {
  const d = new Date(exportedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `小账本备份-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/backup.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/backup.ts tests/backup.test.ts
git commit -m "feat: 备份序列化与校验"
```

---

### Task 7: db.ts IndexedDB 数据层

**Files:**
- Create: `src/lib/db.ts`
- Test: `tests/db.test.ts`（顶部 `import 'fake-indexeddb/auto'`）

**Interfaces:**
- Consumes: `types.ts` 的 `Tx` / `Category` / `Meta`
- Produces:
  ```ts
  import type { IDBPDatabase } from 'idb'
  export const DB_NAME = 'xiaozhangben'
  export const DB_VERSION = 1
  export type LedgerDB = IDBPDatabase
  export function openLedger(): Promise<LedgerDB>   // stores: transactions(keyPath 'id') / categories(keyPath 'id') / meta(keyPath 'key')
  export function newId(): string
  export function loadTxs(db: LedgerDB): Promise<Tx[]>
  export function loadCategories(db: LedgerDB): Promise<Category[]>
  export function loadMeta(db: LedgerDB): Promise<Meta | undefined>
  export function putTx(db: LedgerDB, tx: Tx): Promise<void>
  export function putTxs(db: LedgerDB, txs: Tx[]): Promise<void>
  export function deleteTx(db: LedgerDB, id: string): Promise<void>
  export function putCategory(db: LedgerDB, cat: Category): Promise<void>
  export function deleteCategory(db: LedgerDB, id: string): Promise<void>
  export function putMeta(db: LedgerDB, meta: Meta): Promise<void>
  export function clearTxs(db: LedgerDB): Promise<void>
  export function clearCategories(db: LedgerDB): Promise<void>
  ```

- [ ] **Step 1: 写失败测试**

```ts
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  DB_NAME, openLedger, newId, loadTxs, loadCategories, loadMeta,
  putTx, putTxs, deleteTx, putCategory, deleteCategory, putMeta, clearTxs, clearCategories,
} from '../src/lib/db'
import type { Tx, Category, Meta } from '../src/lib/types'

const tx1: Tx = { id: 't1', type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: 1 }
const tx2: Tx = { id: 't2', type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: 2 }
const cat: Category = { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff3b30', type: 'expense', isBuiltin: true }

beforeEach(async () => {
  indexedDB = new IDBFactory() // 每个用例重置数据库
})

describe('db', () => {
  it('openLedger 创建三个 store', async () => {
    const db = await openLedger()
    expect(db.name).toBe(DB_NAME)
    expect(db.objectStoreNames.contains('transactions')).toBe(true)
    expect(db.objectStoreNames.contains('categories')).toBe(true)
    expect(db.objectStoreNames.contains('meta')).toBe(true)
    db.close()
  })

  it('交易增删查', async () => {
    const db = await openLedger()
    await putTx(db, tx1)
    await putTx(db, tx2)
    expect(await loadTxs(db)).toHaveLength(2)
    await deleteTx(db, 't1')
    expect((await loadTxs(db)).map(t => t.id)).toEqual(['t2'])
    db.close()
  })

  it('putTxs 批量写入', async () => {
    const db = await openLedger()
    await putTxs(db, [tx1, tx2])
    expect(await loadTxs(db)).toHaveLength(2)
    db.close()
  })

  it('分类增删', async () => {
    const db = await openLedger()
    await putCategory(db, cat)
    expect(await loadCategories(db)).toEqual([cat])
    await deleteCategory(db, 'e-food')
    expect(await loadCategories(db)).toEqual([])
    db.close()
  })

  it('meta 存取与清除', async () => {
    const db = await openLedger()
    expect(await loadMeta(db)).toBeUndefined()
    const meta: Meta = { key: 'main', lastBackupAt: 123, schemaVersion: 1 }
    await putMeta(db, meta)
    expect(await loadMeta(db)).toEqual(meta)
    await putTxs(db, [tx1])
    await clearTxs(db)
    expect(await loadTxs(db)).toEqual([])
    db.close()
  })

  it('newId 唯一且非空', () => {
    const a = newId(), b = newId()
    expect(a).toBeTruthy()
    expect(a).not.toBe(b)
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/db.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
import { openDB, type IDBPDatabase } from 'idb'
import type { Tx, Category, Meta } from './types'

export const DB_NAME = 'xiaozhangben'
export const DB_VERSION = 1

export type LedgerDB = IDBPDatabase

export function openLedger(): Promise<LedgerDB> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('transactions')) {
        db.createObjectStore('transactions', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' })
      }
    },
  })
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function loadTxs(db: LedgerDB): Promise<Tx[]> {
  return db.getAll('transactions') as Promise<Tx[]>
}

export async function loadCategories(db: LedgerDB): Promise<Category[]> {
  return db.getAll('categories') as Promise<Category[]>
}

export async function loadMeta(db: LedgerDB): Promise<Meta | undefined> {
  return (await db.get('meta', 'main')) as Meta | undefined
}

export async function putTx(db: LedgerDB, tx: Tx): Promise<void> {
  await db.put('transactions', tx)
}

export async function putTxs(db: LedgerDB, txs: Tx[]): Promise<void> {
  const tx = db.transaction('transactions', 'readwrite')
  for (const t of txs) void tx.store.put(t)
  await tx.done
}

export async function deleteTx(db: LedgerDB, id: string): Promise<void> {
  await db.delete('transactions', id)
}

export async function putCategory(db: LedgerDB, cat: Category): Promise<void> {
  await db.put('categories', cat)
}

export async function deleteCategory(db: LedgerDB, id: string): Promise<void> {
  await db.delete('categories', id)
}

export async function putMeta(db: LedgerDB, meta: Meta): Promise<void> {
  await db.put('meta', meta)
}

export async function clearTxs(db: LedgerDB): Promise<void> {
  await db.clear('transactions')
}

export async function clearCategories(db: LedgerDB): Promise<void> {
  await db.clear('categories')
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/db.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/db.ts tests/db.test.ts
git commit -m "feat: IndexedDB 数据层"
```

---

### Task 8: stores/ledger.ts 响应式账本单例

**Files:**
- Create: `src/stores/ledger.ts`
- Test: `tests/ledger.test.ts`（顶部 `import 'fake-indexeddb/auto'`）

**Interfaces:**
- Consumes: db.ts 全部函数、categories.ts（`BUILTIN_CATEGORIES` / `defaultCategoryId` / `fallbackOtherId` / `sortByUsage`）、backup.ts（`buildBackup` / `backupToJson` / `parseBackup` / `backupFilename` / `BACKUP_SCHEMA_VERSION`）、date.ts（`DAY_MS`）
- Produces（模块级单例，所有视图共享）:
  ```ts
  export const backupPanelOpen = ref(false)   // 跨视图打开备份面板的信号
  export function useLedger(): {
    state: { ready: boolean; txs: Tx[]; categories: Category[]; meta: Meta; dataLossSuspected: boolean }
    init(): Promise<void>
    addTx(input: NewTxInput): Promise<void>
    addMany(inputs: NewTxInput[]): Promise<void>
    updateTx(id: string, patch: Partial<NewTxInput>): Promise<void>
    removeTx(id: string): Promise<void>
    saveCategory(cat: Category): Promise<void>          // 新增或更新
    removeCategory(id: string): Promise<void>            // 内置分类不处理；旧账归入同类型「其他」
    sortedCategories(type: TxType): Category[]           // 按使用频次降序
    importBackup(file: File): Promise<void>              // 校验→confirm→覆盖导入；失败抛 Error（中文文案）；未知/跨类型分类账目归入同类型「其他」，缺失内置分类补回
    exportBackup(): Promise<void>                        // 下载 JSON 文件并更新 lastBackupAt
    resetForTests(): Promise<void>                       // 仅测试用：关闭 db 连接、清空单例内存态、允许重新 init（配合测试中更换全局 indexedDB 使用）
    backupOverdueDays: ComputedRef<number>               // 从未备份 -1；否则距今天数
  }
  ```
- `state` 是 `reactive` 对象；`backupOverdueDays` 是 computed。init() 幂等（多次调用只跑一次）；`resetForTests` 仅测试用，生产代码不调用。

**行为约定**：init 时若 categories 为空则写入内置分类（首次运行种子）；若 `meta.lastBackupAt > 0` 且 txs 为空 → `dataLossSuspected = true`（数据被 iOS 清理的启发式检测）。

- [ ] **Step 1: 写失败测试**（单例顺序场景测试：一个用例内串行断言）

```ts
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { useLedger } from '../src/stores/ledger'
import { BUILTIN_CATEGORIES } from '../src/lib/categories'

// 单例场景：按顺序执行，断言渐进状态
describe('ledger', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('完整生命周期：init→种子→记账→改→删→删分类归并', async () => {
    const ledger = useLedger()
    await ledger.init()
    expect(ledger.state.ready).toBe(true)
    // 首次运行：写入 12 个内置分类
    expect(ledger.state.categories).toHaveLength(BUILTIN_CATEGORIES.length)
    expect(ledger.state.txs).toEqual([])
    expect(ledger.state.dataLossSuspected).toBe(false)

    const t0 = new Date(2026, 7, 20, 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: t0 })
    await ledger.addMany([
      { type: 'expense', amountFen: 400, categoryId: 'e-commute', note: '', timestamp: t0 + 1 },
      { type: 'income', amountFen: 10000, categoryId: 'i-salary', note: '', timestamp: t0 + 2 },
    ])
    expect(ledger.state.txs).toHaveLength(3)

    // 高频排序：e-commute 与 e-food 各 1 次，i-salary 1 次
    const sorted = ledger.sortedCategories('expense')
    expect(sorted[0].id === 'e-commute' || sorted[0].id === 'e-food').toBe(true)

    const first = ledger.state.txs[0]
    await ledger.updateTx(first.id, { note: '改过的备注', amountFen: 350 })
    expect(ledger.state.txs.find(t => t.id === first.id)?.note).toBe('改过的备注')

    await ledger.removeTx(first.id)
    expect(ledger.state.txs).toHaveLength(2)

    // 自定义分类 + 删除归并
    await ledger.saveCategory({ id: 'c-coffee', name: '咖啡', icon: '☕', color: '#8e8e93', type: 'expense', isBuiltin: false })
    await ledger.addTx({ type: 'expense', amountFen: 900, categoryId: 'c-coffee', note: '', timestamp: t0 + 3 })
    await ledger.removeCategory('c-coffee')
    const moved = ledger.state.txs.find(t => t.amountFen === 900)
    expect(moved?.categoryId).toBe('e-other') // 归入支出「其他」
    expect(ledger.state.categories.find(c => c.id === 'c-coffee')).toBeUndefined()

    // 内置分类不可删除
    await ledger.removeCategory('e-food')
    expect(ledger.state.categories.find(c => c.id === 'e-food')).toBeDefined()

    // 导入兜底：缺内置分类补回、未知/跨类型 categoryId 归入同类型「其他」
    ;(globalThis as { window?: unknown }).window = { confirm: () => true } // node 环境无 window，测试内注入
    const missingBackup = JSON.stringify({
      app: 'xiaozhangben',
      schemaVersion: 1,
      exportedAt: t0 + 10,
      lastBackupAt: t0 + 10,
      categories: [
        { id: 'e-food', name: '餐饮', icon: '🍜', color: '#ff9500', type: 'expense', isBuiltin: true },
        { id: 'i-salary', name: '工资', icon: '💰', color: '#34c759', type: 'income', isBuiltin: true },
      ],
      transactions: [
        { id: 'x1', type: 'expense', amountFen: 100, categoryId: 'e-unknown', note: '', timestamp: t0 + 11 },
        { id: 'x2', type: 'expense', amountFen: 200, categoryId: 'i-salary', note: '', timestamp: t0 + 12 },
      ],
    })
    await ledger.importBackup(new File([missingBackup], 'b.json', { type: 'application/json' }))
    expect(ledger.state.categories.map(c => c.id)).toContain('e-other') // 缺失内置分类补回
    expect(ledger.state.txs.find(t => t.id === 'x1')?.categoryId).toBe('e-other') // 未知 → 支出「其他」
    expect(ledger.state.txs.find(t => t.id === 'x2')?.categoryId).toBe('e-other') // 跨类型 → 支出「其他」
    expect(ledger.state.dataLossSuspected).toBe(false)
  })

  it('resetForTests 重置单例后可重新初始化', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.addTx({ type: 'expense', amountFen: 100, categoryId: 'e-food', note: '', timestamp: Date.now() })
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现真隔离
    await ledger.resetForTests()
    expect(ledger.state.txs).toHaveLength(0)
    expect(ledger.state.ready).toBe(false)
    await ledger.init()
    expect(ledger.state.txs).toHaveLength(0) // 新库为空
    expect(ledger.state.categories.length).toBeGreaterThan(0) // 内置分类自动种入
  })
})
```

注意：由于是单例，测试文件里 `indexedDB = new IDBFactory()` 重置后，ledger 内部的 `db` 句柄仍指向旧库。因此上述顺序场景用例必须在**单个用例内**串行执行全部断言（如上）。之后的用例（resetForTests 用例、Tasks 10-15 的视图测试）改用组合：先换新库（`indexedDB = new IDBFactory()`）再 `await ledger.resetForTests()`，随后 `ledger.init()` 即从全新空库开始——视图测试的 beforeEach 一律用此组合实现用例隔离。

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/ledger.test.ts`
Expected: FAIL（找不到模块）。

- [ ] **Step 3: 实现最小代码**

```ts
import { reactive, computed, ref, type ComputedRef } from 'vue'
import {
  openLedger, type LedgerDB, newId, loadTxs, loadCategories, loadMeta,
  putTx, putTxs, deleteTx, putCategory, deleteCategory, putMeta, clearTxs, clearCategories,
} from '../lib/db'
import { BUILTIN_CATEGORIES, fallbackOtherId, sortByUsage } from '../lib/categories'
import { buildBackup, backupToJson, parseBackup, backupFilename, BACKUP_SCHEMA_VERSION } from '../lib/backup'
import { DAY_MS } from '../lib/date'
import type { Tx, TxType, Category, Meta, NewTxInput } from '../lib/types'

export const backupPanelOpen = ref(false)

const state = reactive({
  ready: false,
  txs: [] as Tx[],
  categories: [] as Category[],
  meta: { key: 'main', lastBackupAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION } as Meta,
  dataLossSuspected: false,
})

let db: LedgerDB | null = null
let initPromise: Promise<void> | null = null

const usageCounts = computed(() => {
  const m = new Map<string, number>()
  for (const t of state.txs) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1)
  return m
})

export function useLedger() {
  function sortedCategories(type: TxType): Category[] {
    const list = state.categories.filter(c => c.type === type)
    return sortByUsage(list, usageCounts.value)
  }

  async function init(): Promise<void> {
    if (initPromise) return initPromise
    initPromise = (async () => {
      try {
        db = await openLedger()
        let cats = await loadCategories(db)
        if (cats.length === 0) {
          cats = BUILTIN_CATEGORIES.map(c => ({ ...c }))
          for (const c of cats) await putCategory(db, c)
        }
        const txs = await loadTxs(db)
        const meta = await loadMeta(db)
        state.categories = cats
        state.txs = txs
        if (meta) state.meta = meta
        if (state.meta.lastBackupAt > 0 && txs.length === 0) state.dataLossSuspected = true
        state.ready = true
      } catch (e) {
        initPromise = null // 失败可重试；否则 rejection 被永久缓存
        throw e
      }
    })()
    return initPromise
  }

  async function addTx(input: NewTxInput): Promise<void> {
    const tx: Tx = { id: newId(), ...input }
    await putTx(db!, tx)
    state.txs.push(tx)
  }

  async function addMany(inputs: NewTxInput[]): Promise<void> {
    if (inputs.length === 0) return
    const txs: Tx[] = inputs.map(i => ({ id: newId(), ...i }))
    await putTxs(db!, txs)
    state.txs.push(...txs)
  }

  async function updateTx(id: string, patch: Partial<NewTxInput>): Promise<void> {
    const idx = state.txs.findIndex(t => t.id === id)
    if (idx === -1) return
    const next = { ...state.txs[idx], ...patch }
    await putTx(db!, next)
    state.txs[idx] = next
  }

  async function removeTx(id: string): Promise<void> {
    await deleteTx(db!, id)
    state.txs = state.txs.filter(t => t.id !== id)
  }

  async function saveCategory(cat: Category): Promise<void> {
    await putCategory(db!, cat)
    const i = state.categories.findIndex(c => c.id === cat.id)
    if (i === -1) state.categories.push(cat)
    else state.categories[i] = cat
  }

  async function removeCategory(id: string): Promise<void> {
    const cat = state.categories.find(c => c.id === id)
    if (!cat || cat.isBuiltin) return
    await deleteCategory(db!, id)
    state.categories = state.categories.filter(c => c.id !== id)
    const other = fallbackOtherId(cat.type)
    for (const t of state.txs) {
      if (t.categoryId === id) await updateTx(t.id, { categoryId: other })
    }
  }

  async function importBackup(file: File): Promise<void> {
    const json = await file.text()
    const backup = parseBackup(json) // 校验失败会抛中文 Error
    const ok = window.confirm(`将用备份覆盖当前账本（共 ${backup.transactions.length} 笔账），确定吗？`)
    if (!ok) return
    // 引用兜底（parseBackup 只做形状校验）：缺失的内置分类补回；未知或跨类型的 categoryId 归入同类型「其他」
    const cats = backup.categories.map(c => ({ ...c }))
    const ids = new Set(cats.map(c => c.id))
    for (const b of BUILTIN_CATEGORIES) {
      if (!ids.has(b.id)) { ids.add(b.id); cats.push({ ...b }) }
    }
    const txs = backup.transactions.map(t => {
      const cat = cats.find(c => c.id === t.categoryId)
      return cat && cat.type === t.type ? t : { ...t, categoryId: fallbackOtherId(t.type) }
    })
    await clearTxs(db!)
    await clearCategories(db!)
    for (const c of cats) await putCategory(db!, c)
    await putTxs(db!, txs)
    const meta: Meta = { key: 'main', lastBackupAt: backup.lastBackupAt, schemaVersion: BACKUP_SCHEMA_VERSION }
    await putMeta(db!, meta)
    state.txs = txs
    state.categories = cats
    state.meta = meta
    state.dataLossSuspected = false
  }

  async function exportBackup(): Promise<void> {
    const backup = buildBackup(state.categories, state.txs, state.meta.lastBackupAt)
    const blob = new Blob([backupToJson(backup)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFilename(backup.exportedAt)
    document.body.appendChild(a) // iOS Safari：未挂载 DOM 的锚点可能不触发下载
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000) // 立即 revoke 在 iOS Safari 可能中断下载
    state.meta = { ...state.meta, lastBackupAt: backup.exportedAt }
    await putMeta(db!, state.meta)
  }

  // 仅测试用：重置单例（关闭连接、清空内存态），配合测试中更换全局 indexedDB 使用
  async function resetForTests(): Promise<void> {
    db?.close()
    db = null
    initPromise = null
    state.txs = []
    state.categories = []
    state.ready = false
    state.meta = { key: 'main', lastBackupAt: 0, schemaVersion: BACKUP_SCHEMA_VERSION }
    state.dataLossSuspected = false
  }

  const backupOverdueDays: ComputedRef<number> = computed(() => {
    if (state.meta.lastBackupAt === 0) return -1
    return Math.floor((Date.now() - state.meta.lastBackupAt) / DAY_MS)
  })

  return {
    state, init, addTx, addMany, updateTx, removeTx,
    saveCategory, removeCategory, sortedCategories,
    importBackup, exportBackup, resetForTests, backupOverdueDays,
  }
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/ledger.test.ts`
Expected: 全部 PASS。

Run: `npx vitest run`
Expected: 之前所有测试仍 PASS（共 7 个测试文件）。

- [ ] **Step 5: Commit**

```bash
git add src/stores/ledger.ts tests/ledger.test.ts
git commit -m "feat: 响应式账本状态仓库"
```

---

### Task 9: 基础组件（TabBar / MoneyKeypad / CategoryGrid / SummaryBar）

**Files:**
- Create: `src/components/TabBar.vue`, `src/components/MoneyKeypad.vue`, `src/components/CategoryGrid.vue`, `src/components/SummaryBar.vue`
- Test: `tests/components.test.ts`（文件头 `// @vitest-environment jsdom`）

**Interfaces:**
- Consumes: `types.ts` 的 `TxType` / `Category`；base.css 的变量
- Produces:
  - `TabBar`：props `{ active: string }`；emit `(e: 'select', tab: string)`；tabs 固定顺序 `entry`(✏️ 记账) `day`(📅 今日) `calendar`(🗓️ 日历) `stats`(📊 统计)，选中项红色文字 + 顶部 2px 红条
  - `MoneyKeypad`：无 props；emit `(e: 'key', key: string)`，key ∈ `'0'..'9' | '.' | 'back'`；3 列布局 1-9、`.`、`0`、`⌫`
  - `CategoryGrid`：props `{ type: TxType; categories: Category[]; selectedId: string | null; max?: number }`（默认 max=8）；emit `(e: 'select', id: string)`；显示前 `max` 个，超过则显示「＋更多」格子，点按展开全部；选中格子红边红底
  - `SummaryBar`：props `{ expense: number; income: number; dark?: boolean }`；显示 支出/收入/结余 三栏；支出红、收入绿、结余 = income - expense（≥0 绿、<0 红）；dark 模式为深色底白字（日历页用）

- [ ] **Step 1: 写失败测试**

```ts
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TabBar from '../src/components/TabBar.vue'
import MoneyKeypad from '../src/components/MoneyKeypad.vue'
import CategoryGrid from '../src/components/CategoryGrid.vue'
import SummaryBar from '../src/components/SummaryBar.vue'
import { BUILTIN_EXPENSE } from '../src/lib/categories'

describe('TabBar', () => {
  it('渲染 4 个 tab 并触发 select', async () => {
    const w = mount(TabBar, { props: { active: 'day' } })
    const items = w.findAll('.tab-item')
    expect(items).toHaveLength(4)
    expect(items[1].classes()).toContain('active')
    await items[2].trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['calendar'])
  })
})

describe('MoneyKeypad', () => {
  it('点数字与退格触发 key 事件', async () => {
    const w = mount(MoneyKeypad)
    const keys = w.findAll('.key')
    const btn5 = keys.find(k => k.text() === '5')
    await btn5!.trigger('click')
    expect(w.emitted('key')?.[0]).toEqual(['5'])
    const back = keys.find(k => k.text() === '⌫')
    await back!.trigger('click')
    expect(w.emitted('key')?.[1]).toEqual(['back'])
  })
})

describe('CategoryGrid', () => {
  it('默认显示 8 个，点更多展开全部', async () => {
    // 7 内置 + 2 自定义 = 9 > max 8，才会出现「更多」格子
    const cats = [
      ...BUILTIN_EXPENSE,
      { id: 'c-x', name: '自定义', icon: '☕', color: '#000', type: 'expense' as const, isBuiltin: false },
      { id: 'c-y', name: '自定义2', icon: '🍵', color: '#000', type: 'expense' as const, isBuiltin: false },
    ]
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: cats, selectedId: null } })
    expect(w.findAll('.cat')).toHaveLength(9) // 8 + 更多
    expect(w.text()).not.toContain('自定义2') // 折叠态仅见前 8 个（评审裁决补强：锁住展开行为）
    await w.find('.cat-more').trigger('click')
    expect(w.findAll('.cat')).toHaveLength(9) // 展开后 9 个分类格子（更多按钮隐藏）
    expect(w.find('.cat-more').exists()).toBe(false)
    expect(w.text()).toContain('自定义2')
  })
  it('点击分类触发 select', async () => {
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: BUILTIN_EXPENSE, selectedId: null } })
    await w.findAll('.cat')[0].trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['e-commute'])
  })
  it('选中样式', () => {
    const w = mount(CategoryGrid, { props: { type: 'expense', categories: BUILTIN_EXPENSE, selectedId: 'e-food' } })
    expect(w.findAll('.cat')[1].classes()).toContain('selected')
  })
})

describe('SummaryBar', () => {
  it('三栏数值与符号', () => {
    const w = mount(SummaryBar, { props: { expense: 2550, income: 800000 } })
    const text = w.text()
    expect(text).toContain('支出')
    expect(text).toContain('¥25.50')
    expect(text).toContain('¥8,000.00')
    expect(text).toContain('结余')
  })
})
```

注意：`formatYuan` 依赖 `toLocaleString('zh-CN')`，jsdom/node 环境输出可能与手机略有差异；断言只检查 `¥25.50`、`¥8,000.00` 这种固定值（zh-CN 的千分位是逗号，稳定）。

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/components.test.ts`
Expected: FAIL（找不到组件模块）。

- [ ] **Step 3: 实现四个组件**

`src/components/TabBar.vue`：
```vue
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
```

`src/components/MoneyKeypad.vue`：
```vue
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
```

`src/components/CategoryGrid.vue`：
```vue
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
```

`src/components/SummaryBar.vue`：
```vue
<script setup lang="ts">
import { computed } from 'vue'
import { formatYuan } from '../lib/money'

const props = withDefaults(defineProps<{
  expense: number
  income: number
  dark?: boolean
}>(), { dark: false })

const balance = computed(() => props.income - props.expense)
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
    <div class="item">
      <div class="label">{{ dark ? '本月结余' : '结余' }}</div>
      <div class="value" :class="balance >= 0 ? 'income' : 'danger'">¥{{ formatYuan(Math.abs(balance)) }}</div>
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
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/components.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/components/TabBar.vue src/components/MoneyKeypad.vue src/components/CategoryGrid.vue src/components/SummaryBar.vue tests/components.test.ts
git commit -m "feat: 基础组件四件套"
```

---

### Task 10: EntryView 单笔记账（方案 A）

**Files:**
- Create: `src/views/EntryView.vue`
- Test: 追加到 `tests/components.test.ts`（新建 `tests/entry-view.test.ts`，文件头 jsdom + `import 'fake-indexeddb/auto'`）

**Interfaces:**
- Consumes: `useLedger`；`money.ts`（appendKey/removeKey/amountStrToFen）；`date.ts`（todayKey/nowTimeOfDayMs/tsOf）；`categories.ts`（defaultCategoryId）；组件 MoneyKeypad/CategoryGrid
- Produces: `EntryView.vue`（无 props/emits；自带「单笔记/批量记」切换，批量部分 Task 11 补全）

**行为约定**：
- 顶部：日期（`<input type="date">`，默认今天）+ 支出/收入大切换（默认支出）+ 单笔记/批量记切换
- 切换收支类型时，分类自动重置为该类型下高频第一个
- 金额为空/0 时保存按钮禁用；保存成功 → toast「已记一笔 ✓」1.5 秒后消失，金额与备注清空，分类保留
- 单笔时间戳 = 所选日期 + 当前时刻（`tsOf(dateKeyVal, nowTimeOfDayMs())`）

- [ ] **Step 1: 写失败测试**（`tests/entry-view.test.ts`）

```ts
// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import EntryView from '../src/views/EntryView.vue'
import { useLedger } from '../src/stores/ledger'

describe('EntryView 单笔', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('空金额时保存按钮禁用', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    expect(w.find('.btn-save').attributes('disabled')).toBeDefined()
  })

  it('键盘输入金额并保存一笔', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    const keys = w.findAll('.key')
    const press = async (label: string) => {
      await keys.find(k => k.text() === label)!.trigger('click')
    }
    await press('1')
    await press('2')
    await press('.')
    await press('5')
    await w.find('.btn-save').trigger('click')
    // save() 异步（等待 idb 落库），trigger 只等 nextTick，直接断言竞态失败（见 Task 10 注意）
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
    expect(ledger.state.txs[0].amountFen).toBe(1250)
    expect(ledger.state.txs[0].type).toBe('expense')
    expect(w.text()).toContain('已记一笔')
  })

  it('保存后金额清空、分类保留', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    const keys = w.findAll('.key')
    await keys.find(k => k.text() === '5')!.trigger('click')
    // 先点餐饮分类
    const cats = w.findAll('.cat')
    await cats[1].trigger('click') // 餐饮
    await w.find('.btn-save').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1)) // 竞态见 Task 10 注意
    expect(ledger.state.txs[0].categoryId).toBe('e-food')
    expect(w.find('.amount-display').text()).toContain('0.00')
  })

  it('切换到收入后分类变为收入类', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.find('.type-income').trigger('click')
    const cats = w.findAll('.cat')
    expect(cats[0].text()).toContain('工资')
  })
})
```

注意：视图测试中「点击后断言由 idb 异步链更新的 store 状态或 DOM」一律用 `await vi.waitFor(() => expect(...))` 包裹——`trigger` 只等 nextTick（微任务），而 fake-indexeddb 事务经 `setImmediate` 宏任务完成，直接断言确定性失败（Task 10 实证：`flushPromises()`×1 也不够）。Task 11/12/15 同模式断言已按此预修。

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/entry-view.test.ts`
Expected: FAIL（找不到 EntryView）。

- [ ] **Step 3: 实现 EntryView（单笔部分；批量 UI 占位在 Task 11）**

```vue
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useLedger } from '../stores/ledger'
import { appendKey, removeKey, amountStrToFen } from '../lib/money'
import { todayKey, nowTimeOfDayMs, tsOf } from '../lib/date'
import { defaultCategoryId } from '../lib/categories'
import type { TxType } from '../lib/types'
import MoneyKeypad from '../components/MoneyKeypad.vue'
import CategoryGrid from '../components/CategoryGrid.vue'

const ledger = useLedger()

const mode = ref<'single' | 'batch'>('single')
const type = ref<TxType>('expense')
const amountStr = ref('')
const categoryId = ref('')
const note = ref('')
const dateKeyVal = ref(todayKey())
const toast = ref('')

const cats = computed(() => ledger.sortedCategories(type.value))
const canSave = computed(() => amountStrToFen(amountStr.value) > 0 && categoryId.value !== '')

watch(type, () => {
  categoryId.value = ledger.sortedCategories(type.value)[0]?.id ?? defaultCategoryId(type.value)
}, { immediate: true })

function onKey(k: string) {
  amountStr.value = k === 'back' ? removeKey(amountStr.value) : appendKey(amountStr.value, k)
}

async function save() {
  if (!canSave.value) return
  await ledger.addTx({
    type: type.value,
    amountFen: amountStrToFen(amountStr.value),
    categoryId: categoryId.value,
    note: note.value.trim(),
    timestamp: tsOf(dateKeyVal.value, nowTimeOfDayMs()),
  })
  toast.value = '已记一笔 ✓'
  amountStr.value = ''
  note.value = ''
  setTimeout(() => { toast.value = '' }, 1500)
}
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
      <input v-model="dateKeyVal" type="date" class="date-input" />
    </div>

    <div class="amount-display">¥ {{ amountStr === '' ? '0.00' : amountStr }}</div>

    <template v-if="mode === 'single'">
      <div class="single-body">
        <MoneyKeypad @key="onKey" />
        <CategoryGrid
          :type="type" :categories="cats" :selected-id="categoryId"
          @select="categoryId = $event"
        />
        <input v-model="note" class="note-input" placeholder="备注（可选）" maxlength="50" />
        <button class="btn btn-save" :class="type === 'expense' ? 'btn-danger' : 'btn-income'" :disabled="!canSave" @click="save">
          保存
        </button>
      </div>
    </template>

    <template v-else>
      <!-- Task 11 实现批量模式 -->
      <p class="batch-placeholder">批量补记（下一任务实现）</p>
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
.batch-placeholder { text-align: center; color: var(--text-2); padding: 40px 0; }
</style>
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/entry-view.test.ts`
Expected: 全部 PASS。

Run: `npm run build`
Expected: 无 TS 报错（注意 `noUnusedLocals`）。

- [ ] **Step 5: Commit**

```bash
git add src/views/EntryView.vue tests/entry-view.test.ts
git commit -m "feat: 单笔记账界面"
```

---

### Task 11: EntryView 批量补记

**Files:**
- Modify: `src/views/EntryView.vue`（替换批量占位）
- Test: 追加用例到 `tests/entry-view.test.ts`

**Interfaces:**
- Consumes: Task 10 的一切 + `stats` 不需要
- Produces: 批量模式行编辑器

**行为约定**：
- 批量区顶部：整体日期（`<input type="date">`，默认今天）
- 行结构 `{ type: TxType; amountStr: string; categoryId: string }`；「＋再记一笔」追加行并设为当前编辑行；行可删除（×）
- 行内「支/收」小标签点按切换类型，切换时该行分类重置为对应类型高频第一个
- 当前编辑行高亮，底部 CategoryGrid 控制它的分类
- 每行金额由键盘输入：行激活时键盘按键写入该行（行内也放一个小的金额输入框，输入即激活该行）
- 底部实时「共 N 笔 · 合计 ¥X」+「全部保存（N 笔）」按钮（N=金额>0 的行数；N=0 禁用）
- 全部保存：所有有效行以 `tsOf(batchDate, nowTimeOfDayMs())` 为时间戳写入（各行同一时刻，可接受），保存后清空行列表，toast「已保存 N 笔 ✓」

- [ ] **Step 1: 写失败测试**（追加到 `tests/entry-view.test.ts`）

```ts
describe('EntryView 批量', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('加行→输金额→选分类→全部保存', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    // 切到批量
    const modeBtns = w.findAll('.mode-switch button')
    await modeBtns[1].trigger('click')
    // 初始无行，合计为 0
    expect(w.text()).toContain('共 0 笔')

    // 加两行
    await w.find('.add-row').trigger('click')
    await w.find('.add-row').trigger('click')
    const rows = w.findAll('.batch-row')
    expect(rows).toHaveLength(2)

    // 第一行输入金额 3 → 自动激活第一行；键盘再按 '.' 和 '5' → 3.5 元
    const amountInput = rows[0].find('input')
    await amountInput.setValue('3')
    const keys = w.findAll('.key')
    await keys.find(k => k.text() === '.')!.trigger('click')
    await keys.find(k => k.text() === '5')!.trigger('click')

    // 第一行仍是激活行 → 底部 CategoryGrid 选中「餐饮」（e-food）
    const cats = w.findAll('.batch-cat-grid .cat')
    await cats[1].trigger('click')

    // 第二行金额 18.5（激活行切到第二行，不影响第一行已选分类）
    const amountInput2 = rows[1].find('input')
    await amountInput2.setValue('18.5')

    expect(w.text()).toContain('共 2 笔')

    await w.find('.btn-save-all').trigger('click')
    // 竞态同 Task 10 注意：addMany 等待 idb 落库后才更新 state
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(2))
    const amounts = ledger.state.txs.map(t => t.amountFen).sort((a, b) => a - b)
    expect(amounts).toEqual([350, 1850])
    const food = ledger.state.txs.find(t => t.amountFen === 350)
    expect(food?.categoryId).toBe('e-food')
    // 保存后清空
    await vi.waitFor(() => expect(w.text()).toContain('共 0 笔'))
  })

  it('0 行时保存按钮禁用', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    expect(w.find('.btn-save-all').attributes('disabled')).toBeDefined()
  })

  it('手输金额最多两位小数', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    const input = w.find('.row-amount')
    await input.setValue('1.999')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(w.text()).toContain('共 0 笔')
    await input.setValue('1.99')
    expect((input.element as HTMLInputElement).value).toBe('1.99')
    expect(w.text()).toContain('共 1 笔')
  })

  it('非活动收入行显示收入分类与绿色状态', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    await w.find('.add-row').trigger('click') // 第二行为当前活动支出行
    const first = w.findAll('.batch-row')[0]
    await first.find('.row-type').trigger('click') // 第一行切为收入，但不激活
    expect(first.find('.row-cat').text()).toContain('工资')
    expect(first.find('.row-cat').classes()).toContain('income')
    expect(first.find('.row-amount').classes()).toContain('income')
  })

  it('连续点击全部保存不会重复写入', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(EntryView)
    await w.findAll('.mode-switch button')[1].trigger('click')
    await w.find('.add-row').trigger('click')
    await w.find('.row-amount').setValue('8.88')
    const save = w.find('.btn-save-all')
    await Promise.all([save.trigger('click'), save.trigger('click')])
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
  })
})
```

注意：行金额输入用 `<input>`（`inputmode="decimal"`）；手输走 `onRowAmountInput`，只接受最多 7 位整数和 2 位小数，非法输入恢复上一合法值；键盘按键走 `appendKey`。两条路径都激活当前行并维护同一 `amountStr`。

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/entry-view.test.ts`
Expected: 新增用例 FAIL（批量区是占位符）。

- [ ] **Step 3: 实现批量模式**（替换 EntryView 的批量 template + script 增量）

script 追加：
```ts
interface BatchRow { type: TxType; amountStr: string; categoryId: string }

const batchDate = ref(todayKey())
const rows = ref<BatchRow[]>([])
const activeRow = ref(-1)

function newRow(): BatchRow {
  return { type: 'expense', amountStr: '', categoryId: defaultCategoryId('expense') }
}

function addRow() {
  rows.value.push(newRow())
  activeRow.value = rows.value.length - 1
}

function removeRow(i: number) {
  rows.value.splice(i, 1)
  if (activeRow.value >= rows.value.length) activeRow.value = rows.value.length - 1
}

function rowAmountFen(r: BatchRow): number {
  return amountStrToFen(r.amountStr)
}

const validCount = computed(() => rows.value.filter(r => rowAmountFen(r) > 0).length)
const batchTotal = computed(() => rows.value.reduce((s, r) => s + rowAmountFen(r), 0))

function toggleRowType(i: number) {
  const r = rows.value[i]
  r.type = r.type === 'expense' ? 'income' : 'expense'
  r.categoryId = ledger.sortedCategories(r.type)[0]?.id ?? defaultCategoryId(r.type)
}

function onBatchKey(k: string) {
  if (activeRow.value < 0) return
  const r = rows.value[activeRow.value]
  r.amountStr = k === 'back' ? removeKey(r.amountStr) : appendKey(r.amountStr, k)
}

function onRowFocus(i: number) {
  activeRow.value = i
}

function onRowAmountInput(i: number, e: Event) {
  activeRow.value = i
  const input = e.target as HTMLInputElement
  if (/^\d{0,7}(\.\d{0,2})?$/.test(input.value)) {
    rows.value[i].amountStr = input.value
  } else {
    input.value = rows.value[i].amountStr
  }
}

function rowCategoryLabel(r: BatchRow): string {
  const c = ledger.sortedCategories(r.type).find(c => c.id === r.categoryId)
  return `${c?.icon ?? '📦'} ${c?.name ?? '其他'}`
}

const isSaving = ref(false)

async function saveAll() {
  if (validCount.value === 0 || isSaving.value) return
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
  isSaving.value = true
  try {
    await ledger.addMany(batch)
    toast.value = `已保存 ${batch.length} 笔 ✓`
    rows.value = []
    activeRow.value = -1
    setTimeout(() => { toast.value = '' }, 1500)
  } finally {
    isSaving.value = false
  }
}

const activeCats = computed(() => {
  if (activeRow.value < 0) return []
  return ledger.sortedCategories(rows.value[activeRow.value].type)
})
```

template 批量区替换：
```html
<template v-else>
  <div class="batch-body">
    <div class="batch-head">
      <span class="batch-title">批量补记</span>
      <input v-model="batchDate" type="date" class="date-input" />
    </div>
    <p class="batch-hint">默认记支出，点「支」可切换为收入</p>

    <div class="batch-rows">
      <div v-for="(r, i) in rows" :key="i" class="batch-row" :class="{ active: activeRow === i }">
        <button class="row-type" :class="r.type" @click="toggleRowType(i)">
          {{ r.type === 'expense' ? '支' : '收' }}
        </button>
        <input
          :value="r.amountStr" class="row-amount" :class="r.type" inputmode="decimal"
          placeholder="0.00" @focus="onRowFocus(i)" @input="onRowAmountInput(i, $event)"
        />
        <button class="row-cat" :class="r.type" @click="onRowFocus(i)">
          {{ rowCategoryLabel(r) }}
        </button>
        <button class="row-del" @click="removeRow(i)">×</button>
      </div>
      <button class="add-row" @click="addRow">＋ 再记一笔</button>
    </div>

    <CategoryGrid
      v-if="activeRow >= 0"
      class="batch-cat-grid"
      :type="rows[activeRow].type"
      :categories="activeCats"
      :selected-id="rows[activeRow].categoryId"
      @select="rows[activeRow].categoryId = $event"
    />

    <MoneyKeypad @key="onBatchKey" />

    <div class="batch-footer">
      <span>共 {{ validCount }} 笔 · 合计 ¥{{ (batchTotal / 100).toFixed(2) }}</span>
      <button
        class="btn btn-save-all btn-danger" :disabled="validCount === 0 || isSaving" @click="saveAll"
      >全部保存（{{ validCount }} 笔）</button>
      <span class="batch-after">保存后清空列表，可继续记下一批</span>
    </div>
  </div>
</template>
```

style 追加：
```css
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
.row-amount.expense { color: var(--c-danger); }
.row-amount.income { color: var(--c-income); }
.row-cat {
  border: 1px solid var(--border); background: #ffe9e7; color: var(--c-danger);
  border-radius: 7px; padding: 3px 8px; font-size: 11px; white-space: nowrap;
}
.row-cat.income { background: #e8f8ed; color: var(--c-income); }
.row-del { border: none; background: none; color: #c7c7cc; font-size: 16px; padding: 0 2px; }
.add-row {
  border: 1.5px dashed #c7c7cc; background: none; color: var(--text-2);
  border-radius: 10px; padding: 9px 0; font-size: 12px;
}
.batch-footer { display: flex; flex-direction: column; gap: 6px; font-size: 11px; color: var(--text-2); text-align: center; }
.batch-footer span:first-child { text-align: left; }
.batch-after { color: var(--text-2); }
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/entry-view.test.ts`
Expected: 全部 PASS（原单笔用例 + 新批量用例）。

Run: `npm run build`
Expected: 无 TS 报错。

- [ ] **Step 5: Commit**

```bash
git add src/views/EntryView.vue tests/entry-view.test.ts
git commit -m "feat: 批量补记模式"
```

---

### Task 12: TxList / TxEditor / DayView 今日页

**Files:**
- Create: `src/components/TxList.vue`, `src/components/TxEditor.vue`, `src/views/DayView.vue`
- Test: `tests/day-view.test.ts`（jsdom + fake-indexeddb）

**Interfaces:**
- Consumes: `useLedger`；`stats.ts`（txsOfDay/totalsByType）；`date.ts`（todayKey/addDays/weekdayCn/fmtCn/tsOf）；`money.ts`（formatYuan/amountStrToFen）
- Produces:
  - `TxList`：props `{ txs: Tx[]; categories: Category[] }`；emit `(e: 'edit', tx: Tx)`；按时间戳降序渲染（图标+分类名+备注+金额，支出红 `-`、收入绿 `+`）；空列表显示「这一天还没有记录」
  - `TxEditor`：props `{ tx: Tx | null; categories: Category[] }`（null = 关闭）；emit `(e: 'save', patch: Partial<NewTxInput>)`、`(e: 'delete', id: string)`、`(e: 'close')`；底部弹层编辑：类型切换、金额（`inputmode="decimal"`）、CategoryGrid、备注、日期、保存/删除按钮；打开时字段从 tx 复制；保存时金额 >0 校验（否则保存按钮禁用）；日期变化时保留原时刻（`timestamp % DAY_MS`）
  - `DayView`：内部 `selectedKey = todayKey()`；`‹ ›` 前后翻日（不限未来）；SummaryBar + TxList + TxEditor；删除走 `window.confirm`；编辑保存 `updateTx`

- [ ] **Step 1: 写失败测试**

```ts
// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DayView from '../src/views/DayView.vue'
import { useLedger } from '../src/stores/ledger'
import { todayKey, fmtCn, addDays, dateKey } from '../src/lib/date'

describe('DayView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('显示当天账目与合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const t1 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: t1 })
    await ledger.addTx({ type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: t1 + 1000 })
    const w = mount(DayView)
    expect(w.text()).toContain('午饭')
    expect(w.text()).toContain('09:00')
    expect(w.text()).toContain('¥3.00')
    expect(w.text()).toContain('¥50.00')
    expect(w.text()).toContain(fmtCn(todayKey())) // 标题含日期
  })

  it('点击一笔打开编辑并保存修改', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '午饭', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    expect(w.find('.tx-editor').exists()).toBe(true)
    const noteInput = w.find('.note-input')
    await noteInput.setValue('牛肉面')
    const amtInput = w.find('.amount-input')
    await amtInput.setValue('25')
    await w.findAll('.tx-editor .type-switch button')[1].trigger('click')
    const nextKey = addDays(todayKey(), 1)
    await w.find('.date-input').setValue(nextKey)
    await w.find('.btn-save').trigger('click')
    // 竞态同 Task 10 注意：编辑器关闭在 updateTx 落库之后
    await vi.waitFor(() => expect(w.find('.tx-editor').exists()).toBe(false))
    expect(ledger.state.txs[0].note).toBe('牛肉面')
    expect(ledger.state.txs[0].amountFen).toBe(2500)
    expect(ledger.state.txs[0].type).toBe('income')
    expect(ledger.state.txs[0].categoryId).toBe('i-salary')
    // 改日期后必须保留原本的本地时刻 09:00；不能用 timestamp % DAY_MS（UTC 日内偏移）
    expect(dateKey(ledger.state.txs[0].timestamp)).toBe(nextKey)
    expect(new Date(ledger.state.txs[0].timestamp).getHours()).toBe(9)
  })

  it('编辑金额最多两位小数且日期不能为空', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    const amount = w.find('.amount-input')
    await amount.setValue('1.999')
    expect((amount.element as HTMLInputElement).value).toBe('3.00')
    await w.find('.date-input').setValue('')
    expect(w.find('.btn-save').attributes('disabled')).toBeDefined()
  })

  it('删除需确认并生效', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true))
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 300, categoryId: 'e-food', note: '', timestamp: ts })
    const w = mount(DayView)
    await w.find('.tx-row').trigger('click')
    await w.find('.btn-delete').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(0)) // 竞态同 Task 10 注意
    vi.unstubAllGlobals()
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/day-view.test.ts`
Expected: FAIL（找不到组件）。

- [ ] **Step 3: 实现三个文件**

`src/components/TxList.vue`：
```vue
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
```

注意：无备注时第二行显示时刻，有备注时备注优先——保持列表信息密度。

`src/components/TxEditor.vue`：
```vue
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { Tx, Category, TxType, NewTxInput } from '../lib/types'
import { amountStrToFen, formatFen } from '../lib/money'
import { dateKey } from '../lib/date'
import CategoryGrid from './CategoryGrid.vue'

const props = defineProps<{ tx: Tx | null; categories: Category[] }>()
const emit = defineEmits<{
  (e: 'save', patch: Partial<NewTxInput>): void
  (e: 'delete', id: string): void
  (e: 'close'): void
}>()

const type = ref<TxType>('expense')
const amountStr = ref('')
const categoryId = ref('')
const note = ref('')
const dateKeyVal = ref('')

watch(() => props.tx, (tx) => {
  if (!tx) return
  type.value = tx.type
  amountStr.value = formatFen(tx.amountFen)
  categoryId.value = tx.categoryId
  note.value = tx.note
  dateKeyVal.value = dateKey(tx.timestamp)
})

const cats = computed(() => props.categories.filter(c => c.type === type.value))
const canSave = computed(() => amountStrToFen(amountStr.value) > 0 && categoryId.value !== '' && dateKeyVal.value !== '')

function switchType(next: TxType) {
  type.value = next
  categoryId.value = props.categories.find(c => c.type === next)?.id ?? ''
}

function onAmountInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (/^\d{0,7}(\.\d{0,2})?$/.test(input.value)) {
    amountStr.value = input.value
  } else {
    input.value = amountStr.value
  }
}

function save() {
  if (!props.tx || !canSave.value) return
  const original = new Date(props.tx.timestamp)
  const d = new Date(`${dateKeyVal.value}T00:00:00`)
  d.setHours(original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds())
  emit('save', {
    type: type.value,
    amountFen: amountStrToFen(amountStr.value),
    categoryId: categoryId.value,
    note: note.value.trim(),
    timestamp: d.getTime(),
  })
}
</script>

<template>
  <div v-if="tx" class="tx-editor">
    <div class="overlay" @click="emit('close')" />
    <div class="sheet">
      <div class="sheet-head">
        <span>编辑这笔账</span>
        <button class="sheet-close" @click="emit('close')">✕</button>
      </div>
      <div class="type-switch">
        <button :class="{ on: type === 'expense' }" @click="switchType('expense')">支出</button>
        <button :class="{ on: type === 'income' }" @click="switchType('income')">收入</button>
      </div>
      <div class="amount-row">
        <span class="cny">¥</span>
        <input :value="amountStr" class="amount-input" inputmode="decimal" placeholder="0.00" @input="onAmountInput" />
      </div>
      <CategoryGrid :type="type" :categories="cats" :selected-id="categoryId" @select="categoryId = $event" />
      <input v-model="note" class="note-input" placeholder="备注（可选）" maxlength="50" />
      <input v-model="dateKeyVal" type="date" class="date-input" />
      <div class="sheet-actions">
        <button class="btn-delete" @click="emit('delete', tx.id)">删除</button>
        <button class="btn btn-save" :class="type === 'expense' ? 'btn-danger' : 'btn-income'" :disabled="!canSave" @click="save">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 40; }
.sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 41;
  background: var(--bg); border-radius: 16px 16px 0 0;
  padding: 14px 16px calc(16px + var(--safe-bottom));
  display: flex; flex-direction: column; gap: 10px;
}
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.type-switch { display: flex; background: #ececf0; border-radius: 10px; overflow: hidden; width: fit-content; }
.type-switch button { border: none; background: none; padding: 5px 18px; font-size: 12px; color: var(--text-2); }
.type-switch button.on:first-child { background: var(--c-danger); color: #fff; font-weight: 600; }
.type-switch button.on:last-child { background: var(--c-income); color: #fff; font-weight: 600; }
.amount-row { display: flex; align-items: center; gap: 6px; font-size: 22px; font-weight: 700; }
.amount-input { flex: 1; border: none; background: none; font-size: 22px; font-weight: 700; }
.note-input, .date-input {
  background: var(--bg-card); border: 1px solid var(--border); border-radius: 8px; padding: 9px 12px;
}
.date-input { width: 100%; }
.sheet-actions { display: flex; gap: 10px; }
.btn-delete {
  border: 1px solid var(--c-danger); background: none; color: var(--c-danger);
  border-radius: 10px; padding: 11px 24px; font-size: 14px; flex-shrink: 0;
}
.btn-save { flex: 1; }
</style>
```

`src/views/DayView.vue`：
```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLedger } from '../stores/ledger'
import { txsOfDay, totalsByType } from '../lib/stats'
import { todayKey, addDays, weekdayCn, fmtCn } from '../lib/date'
import type { Tx, NewTxInput } from '../lib/types'
import TxList from '../components/TxList.vue'
import TxEditor from '../components/TxEditor.vue'
import SummaryBar from '../components/SummaryBar.vue'

const ledger = useLedger()

const selectedKey = ref(todayKey())
const editing = ref<Tx | null>(null)

const dayTxs = computed(() => txsOfDay(ledger.state.txs, selectedKey.value))
const totals = computed(() => totalsByType(dayTxs.value))

function prevDay() { selectedKey.value = addDays(selectedKey.value, -1) }
function nextDay() { selectedKey.value = addDays(selectedKey.value, 1) }

async function onSave(patch: Partial<NewTxInput>) {
  if (!editing.value) return
  await ledger.updateTx(editing.value.id, patch)
  editing.value = null
}

async function onDelete(id: string) {
  const ok = window.confirm('确定删除这笔账吗？')
  if (!ok) return
  await ledger.removeTx(id)
  editing.value = null
}
</script>

<template>
  <div class="day">
    <div class="day-head">
      <button class="nav" @click="prevDay">‹</button>
      <span class="day-title">{{ fmtCn(selectedKey) }} {{ weekdayCn(selectedKey) }}</span>
      <button class="nav" @click="nextDay">›</button>
    </div>
    <SummaryBar :expense="totals.expense" :income="totals.income" />
    <div class="card day-list">
      <TxList :txs="dayTxs" :categories="ledger.state.categories" @edit="editing = $event" />
    </div>
    <TxEditor
      :tx="editing" :categories="ledger.state.categories"
      @save="onSave" @delete="onDelete" @close="editing = null"
    />
  </div>
</template>

<style scoped>
.day { padding: 8px 14px calc(70px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 10px; }
.day-head { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 4px 0; }
.day-title { font-size: 14px; font-weight: 700; }
.nav { border: none; background: none; color: var(--text-2); font-size: 18px; padding: 2px 8px; }
.day-list { padding: 2px 12px; }
</style>
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/day-view.test.ts`
Expected: 全部 PASS。

Run: `npm run build`
Expected: 无 TS 报错。

- [ ] **Step 5: Commit**

```bash
git add src/components/TxList.vue src/components/TxEditor.vue src/views/DayView.vue tests/day-view.test.ts
git commit -m "feat: 今日页与账目编辑"
```

---

### Task 13: CalendarView 日历页

**Files:**
- Create: `src/views/CalendarView.vue`
- Test: `tests/calendar-view.test.ts`（jsdom + fake-indexeddb）

**Interfaces:**
- Consumes: `useLedger`；`stats.ts`（groupByDay/txsOfDay/totalsByType）；`date.ts`（todayKey/monthKeyOf/yearMonthOf/monthGrid/addMonths/fmtCn/weekdayCn）；组件 SummaryBar/TxList/TxEditor
- Produces: `CalendarView.vue`（无 props/emits）

**行为约定**：
- 月份游标 `cursorKey`（'YYYY-MM-01'）；`‹ ›` 翻月时 selectedKey 重置为该月 1 日
- 月历 42 格：空白格不可点；有账日期圆点（红=有支出、绿=有收入、两者都有显示两个点）；今天红圈；选中日蓝底白字
- 点击日期 → 下方显示该日流水（TxList + TxEditor 复用）+ 当日小计行
- 底部固定深色 SummaryBar（dark 模式）显示本月合计（本月 = 游标月份）

- [ ] **Step 1: 写失败测试**

```ts
// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarView from '../src/views/CalendarView.vue'
import { useLedger } from '../src/stores/ledger'
import { todayKey } from '../src/lib/date'

describe('CalendarView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('渲染月历 42 格与本月合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1250, categoryId: 'e-food', note: '', timestamp: ts })
    await ledger.addTx({ type: 'income', amountFen: 5000, categoryId: 'i-salary', note: '', timestamp: ts + 1000 })
    const w = mount(CalendarView)
    expect(w.findAll('.day-cell')).toHaveLength(42)
    // 本月合计显示 12.50
    expect(w.text()).toContain('本月支出')
    expect(w.text()).toContain('¥12.50')
    // 今天的格子带圆点标记
    expect(w.find('.day-cell.today .dot.expense').exists()).toBe(true)
    expect(w.find('.day-cell.today .dot.income').exists()).toBe(true)
    expect(w.find('.cal-month-total .summary.dark').exists()).toBe(true)
  })

  it('点击有账日期显示该日流水', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
    await ledger.addTx({ type: 'expense', amountFen: 800, categoryId: 'e-commute', note: '地铁', timestamp: new Date(y, m, d, 8).getTime() })
    const w = mount(CalendarView)
    const cell = w.findAll('.day-cell').find(c => c.text().trim() === String(d))
    await cell!.trigger('click')
    expect(w.text()).toContain('地铁')
    expect(w.text()).toContain('¥8.00')
  })

  it('翻月更新标题与合计', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const currentMonthTs = new Date(now.getFullYear(), now.getMonth(), 15, 9).getTime()
    const previousMonthTs = new Date(now.getFullYear(), now.getMonth() - 1, 15, 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1111, categoryId: 'e-food', note: '', timestamp: currentMonthTs })
    await ledger.addTx({ type: 'expense', amountFen: 4321, categoryId: 'e-food', note: '', timestamp: previousMonthTs })
    const w = mount(CalendarView)
    const before = w.find('.cal-title').text()
    expect(w.find('.cal-month-total').text()).toContain('¥11.11')
    expect(w.find('.cal-month-total').text()).not.toContain('¥43.21')
    await w.findAll('.nav')[0].trigger('click') // 上一月
    const after = w.find('.cal-title').text()
    expect(after).not.toBe(before)
    expect(w.find('.day-detail-title').text()).toContain('1日')
    expect(w.find('.cal-month-total').text()).toContain('¥43.21')
    expect(w.find('.cal-month-total').text()).not.toContain('¥11.11')
  })

  it('空白格不可点，日边界正确且删除受确认保护', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const nextStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 100, categoryId: 'e-food', note: '今日边界', timestamp: start })
    await ledger.addTx({ type: 'expense', amountFen: 200, categoryId: 'e-food', note: '次日边界', timestamp: nextStart })
    const w = mount(CalendarView)
    expect(w.find('.day-cell.blank').attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('今日边界')
    expect(w.text()).not.toContain('次日边界')
    await w.find('.tx-row').trigger('click')
    vi.stubGlobal('confirm', vi.fn(() => false))
    await w.find('.btn-delete').trigger('click')
    expect(ledger.state.txs).toHaveLength(2)
    vi.stubGlobal('confirm', vi.fn(() => true))
    await w.find('.btn-delete').trigger('click')
    await vi.waitFor(() => expect(ledger.state.txs).toHaveLength(1))
    vi.unstubAllGlobals()
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/calendar-view.test.ts`
Expected: FAIL（找不到组件）。

- [ ] **Step 3: 实现 CalendarView**

```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLedger } from '../stores/ledger'
import { groupByDay, txsOfDay, totalsByType } from '../lib/stats'
import { todayKey, dateKey, monthKeyOf, yearMonthOf, monthGrid, addMonths, fmtCn, weekdayCn } from '../lib/date'
import type { Tx, NewTxInput } from '../lib/types'
import TxList from '../components/TxList.vue'
import TxEditor from '../components/TxEditor.vue'
import SummaryBar from '../components/SummaryBar.vue'

const ledger = useLedger()

const today = todayKey()
const cursorKey = ref(`${today.slice(0, 7)}-01`)
const selectedKey = ref(today)
const editing = ref<Tx | null>(null)

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const cells = computed(() => {
  const { year, month } = yearMonthOf(cursorKey.value)
  return monthGrid(year, month)
})

const calTitle = computed(() => {
  const { year, month } = yearMonthOf(cursorKey.value)
  return `${year}年${month}月`
})

const dayTotalsMap = computed(() => groupByDay(ledger.state.txs))

const dayTxs = computed(() => txsOfDay(ledger.state.txs, selectedKey.value))
const dayTotals = computed(() => totalsByType(dayTxs.value))

const monthTotals = computed(() => {
  const month = monthKeyOf(cursorKey.value)
  return totalsByType(ledger.state.txs.filter(t => monthKeyOf(dateKey(t.timestamp)) === month))
})

function moveMonth(n: number) {
  cursorKey.value = addMonths(cursorKey.value, n)
  selectedKey.value = `${cursorKey.value.slice(0, 7)}-01`
}

function pickDay(key: string) {
  if (!key) return
  selectedKey.value = key
}

async function onSave(patch: Partial<NewTxInput>) {
  if (!editing.value) return
  await ledger.updateTx(editing.value.id, patch)
  editing.value = null
}

async function onDelete(id: string) {
  const ok = window.confirm('确定删除这笔账吗？')
  if (!ok) return
  await ledger.removeTx(id)
  editing.value = null
}
</script>

<template>
  <div class="cal">
    <div class="cal-head">
      <button class="nav" @click="moveMonth(-1)">‹</button>
      <span class="cal-title">{{ calTitle }}</span>
      <button class="nav" @click="moveMonth(1)">›</button>
    </div>

    <div class="card cal-grid">
      <div v-for="w in WEEKDAYS" :key="w" class="weekday" :class="{ sunday: w === '日' }">{{ w }}</div>
      <button
        v-for="(c, i) in cells" :key="c.key || `b${i}`"
        class="day-cell"
        :class="{ blank: c.day === 0, today: c.key === today, selected: c.key === selectedKey }"
        :disabled="c.day === 0"
        @click="pickDay(c.key)"
      >
        <span class="day-num">{{ c.day || '' }}</span>
        <span class="dots">
          <i v-if="c.key && (dayTotalsMap.get(c.key)?.expense ?? 0) > 0" class="dot expense" />
          <i v-if="c.key && (dayTotalsMap.get(c.key)?.income ?? 0) > 0" class="dot income" />
        </span>
      </button>
    </div>

    <div class="card day-detail">
      <div class="day-detail-head">
        <span class="day-detail-title">{{ fmtCn(selectedKey) }} {{ weekdayCn(selectedKey) }}</span>
        <span v-if="dayTxs.length > 0" class="day-detail-total">
          支出 ¥{{ (dayTotals.expense / 100).toFixed(2) }} · 收入 ¥{{ (dayTotals.income / 100).toFixed(2) }}
        </span>
      </div>
      <TxList :txs="dayTxs" :categories="ledger.state.categories" @edit="editing = $event" />
    </div>

    <div class="cal-month-total">
      <SummaryBar dark :expense="monthTotals.expense" :income="monthTotals.income" />
    </div>

    <TxEditor
      :tx="editing" :categories="ledger.state.categories"
      @save="onSave" @delete="onDelete" @close="editing = null"
    />
  </div>
</template>

<style scoped>
.cal { padding: 8px 14px calc(80px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 10px; }
.cal-head { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 4px 0; }
.cal-title { font-size: 14px; font-weight: 700; }
.nav { border: none; background: none; color: var(--text-2); font-size: 18px; padding: 2px 8px; }
.cal-grid {
  display: grid; grid-template-columns: repeat(7, 1fr); padding: 8px 6px 10px; row-gap: 2px;
}
.weekday { text-align: center; font-size: 10px; color: var(--text-2); padding: 3px 0; }
.weekday.sunday { color: var(--c-danger); }
.day-cell {
  border: none; background: none; padding: 4px 0; display: flex; flex-direction: column;
  align-items: center; gap: 1px; color: var(--text);
}
.day-cell.blank { pointer-events: none; }
.day-num {
  width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; font-size: 12px;
}
.day-cell.today .day-num { border: 2px solid var(--c-danger); color: var(--c-danger); font-weight: 600; }
.day-cell.selected .day-num { background: var(--c-accent); color: #fff; border: none; font-weight: 600; }
.dots { display: flex; gap: 2px; height: 4px; }
.dot { width: 4px; height: 4px; border-radius: 50%; }
.dot.expense { background: var(--c-danger); }
.dot.income { background: var(--c-income); }
.day-detail { padding: 10px 12px 2px; }
.day-detail-head { display: flex; justify-content: space-between; align-items: baseline; }
.day-detail-title { font-size: 13px; font-weight: 700; }
.day-detail-total { font-size: 11px; color: var(--text-2); }
.cal-month-total {
  position: fixed; left: 14px; right: 14px; bottom: calc(64px + var(--safe-bottom)); z-index: 20;
}
</style>
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/calendar-view.test.ts`
Expected: 全部 PASS。

Run: `npm run build`
Expected: 无 TS 报错。

- [ ] **Step 5: Commit**

```bash
git add src/views/CalendarView.vue tests/calendar-view.test.ts
git commit -m "feat: 日历页与本月合计"
```

---

### Task 14: StatsView 统计页（ECharts 按需引入）

**Files:**
- Create: `src/views/StatsView.vue`
- Test: `tests/stats-view.test.ts`（jsdom + fake-indexeddb；对 ECharts 用 mock 注入，不渲染真实 canvas）

**Interfaces:**
- Consumes: `useLedger`；`stats.ts`（groupByDay/groupByMonth/categoryBreakdown）；`date.ts`（lastNDayKeys/todayKey/addMonths/monthKeyOf）；`echarts/core` 按需注册
- Produces: `StatsView.vue`；三个子视图 tab：`d30`（近 30 天每日支出/收入双色柱状）、`monthly`（近 12 个月支出/收入柱状 + 结余折线）、`category`（本月分类占比环形图，支出/收入切换）；右上角「⚙️」按钮 → `backupPanelOpen.value = true`（面板在 Task 15 实现）

**ECharts 按需注册**（严格控制包体积）：
```ts
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
echarts.use([BarChart, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])
```

- [ ] **Step 1: 写失败测试**

```ts
// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import StatsView from '../src/views/StatsView.vue'
import { useLedger, backupPanelOpen } from '../src/stores/ledger'

// mock ECharts：不渲染 canvas，只记录 setOption
const chartMock = vi.hoisted(() => ({
  setOption: vi.fn(),
  resize: vi.fn(),
  dispose: vi.fn(),
}))
vi.mock('echarts/core', () => {
  return {
    init: () => chartMock,
    use: vi.fn(),
  }
})

describe('StatsView', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
    chartMock.setOption.mockClear()
    backupPanelOpen.value = false
  })

  it('三个子 tab 可切换', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(StatsView)
    const tabs = w.findAll('.sub-tab')
    expect(tabs).toHaveLength(3)
    await tabs[1].trigger('click')
    expect(tabs[1].classes()).toContain('on')
    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series.map((s: { type: string }) => s.type)).toEqual(['bar', 'bar', 'line'])
    expect(option.legend.data).toEqual(['支出', '收入', '结余'])
    expect(notMerge).toBe(true)
  })

  it('分类视图有支出/收入切换', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'income', amountFen: 2500, categoryId: 'i-parttime', note: '', timestamp: ts })
    const w = mount(StatsView)
    await w.findAll('.sub-tab')[2].trigger('click')
    const btns = w.findAll('.cat-type-switch button')
    expect(btns).toHaveLength(2)
    await btns[1].trigger('click')
    expect(btns[1].classes()).toContain('on')
    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series[0].type).toBe('pie')
    expect(option.series[0].data).toEqual([
      { name: '兼职', value: 25, itemStyle: { color: '#0071e3' } },
    ])
    expect(notMerge).toBe(true)
  })

  it('齿轮按钮打开备份面板信号', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(StatsView)
    await w.find('.gear').trigger('click')
    expect(backupPanelOpen.value).toBe(true)
  })

  it('30 天图以元为数据和刻度且切换时替换旧 option', async () => {
    const ledger = useLedger()
    await ledger.init()
    const now = new Date()
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9).getTime()
    await ledger.addTx({ type: 'expense', amountFen: 1250, categoryId: 'e-food', note: '', timestamp: ts })
    mount(StatsView)
    const calls = chartMock.setOption.mock.calls
    const [option, notMerge] = calls[calls.length - 1]
    expect(option.series[0].data[29]).toBe(12.5)
    expect(option.yAxis.axisLabel.formatter(12.5)).toBe('12.5')
    expect(notMerge).toBe(true)
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/stats-view.test.ts`
Expected: FAIL（找不到组件）。

- [ ] **Step 3: 实现 StatsView**

```vue
<script setup lang="ts">
import { ref, watchEffect, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { useLedger, backupPanelOpen } from '../stores/ledger'
import { groupByDay, groupByMonth, categoryBreakdown } from '../lib/stats'
import { lastNDayKeys, todayKey, addMonths, monthKeyOf } from '../lib/date'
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

function render() {
  if (!chart) return
  if (subTab.value === 'd30') {
    const keys = lastNDayKeys(30, todayKey())
    const map = groupByDay(ledger.state.txs)
    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['支出', '收入'], top: 0 },
      grid: { left: 8, right: 8, top: 30, bottom: 22, containLabel: true },
      xAxis: { type: 'category', data: keys.map(shortLabel), axisLabel: { interval: 4, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { fontSize: 10, formatter: (v: number) => `${v}` } },
      series: [
        { name: '支出', type: 'bar', data: keys.map(k => (map.get(k)?.expense ?? 0) / 100), itemStyle: { color: '#ff3b30', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 10 },
        { name: '收入', type: 'bar', data: keys.map(k => (map.get(k)?.income ?? 0) / 100), itemStyle: { color: '#34c759', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 10 },
      ],
    }, true)
  } else if (subTab.value === 'monthly') {
    const months: string[] = []
    for (let i = 11; i >= 0; i--) months.push(monthKeyOf(addMonths(`${todayKey().slice(0, 7)}-01`, -i)))
    const map = groupByMonth(ledger.state.txs)
    const expense = months.map(m => (map.get(m)?.expense ?? 0) / 100)
    const income = months.map(m => (map.get(m)?.income ?? 0) / 100)
    const balance = months.map((_, i) => income[i] - expense[i])
    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['支出', '收入', '结余'], top: 0 },
      grid: { left: 8, right: 8, top: 30, bottom: 22, containLabel: true },
      xAxis: { type: 'category', data: months.map(m => m.slice(2)), axisLabel: { interval: 1, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { fontSize: 10, formatter: (v: number) => `${v}` } },
      series: [
        { name: '支出', type: 'bar', data: expense, itemStyle: { color: '#ff3b30', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 12 },
        { name: '收入', type: 'bar', data: income, itemStyle: { color: '#34c759', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 12 },
        { name: '结余', type: 'line', data: balance, itemStyle: { color: '#0071e3' }, symbolSize: 5 },
      ],
    }, true)
  } else {
    const month = todayKey().slice(0, 7)
    const slices = categoryBreakdown(ledger.state.txs, catType.value, month)
    const cats = ledger.state.categories
    const data = slices.map(s => {
      const c = cats.find(x => x.id === s.categoryId)
      return {
        name: c?.name ?? '未分类',
        value: s.total / 100,
        itemStyle: { color: c?.color ?? '#8e8e93' },
      }
    })
    chart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
      legend: { bottom: 0, textStyle: { fontSize: 10 } },
      series: [{ type: 'pie', radius: ['42%', '66%'], center: ['50%', '42%'], data, label: { show: false } }],
    }, true)
  }
}

function onResize() { chart?.resize() }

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
        <button v-for="t in (['d30', 'monthly', 'category'] as const)" :key="t" class="sub-tab"
          :class="{ on: subTab === t }" @click="subTab = t">
          {{ { d30: '30天', monthly: '月度', category: '分类' }[t] }}
        </button>
      </div>
      <button class="gear" @click="backupPanelOpen = true">⚙️</button>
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
.cat-type-switch button {
  border: 1px solid var(--border); background: var(--bg-card); border-radius: 8px;
  padding: 4px 14px; font-size: 12px; color: var(--text-2);
}
.cat-type-switch button.on { background: #ffe9e7; border-color: var(--c-danger); color: var(--c-danger); font-weight: 600; }
.cat-type-switch button:last-child.on { background: #e9f9ef; border-color: var(--c-income); color: var(--c-income); }
.chart { width: 100%; height: 340px; }
</style>
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/stats-view.test.ts`
Expected: 全部 PASS。

Run: `npm run build` 然后检查产物大小：
Run: `ls -la dist/assets/*.js`（Windows 下 `Get-ChildItem dist/assets`）
Expected: 主 JS 不应超过 600 KB（按需引入 ECharts 的效果；若超过 1 MB 说明把整个 echarts 打进去了，检查 import 是否从 `echarts/core`）。

- [ ] **Step 5: Commit**

```bash
git add src/views/StatsView.vue tests/stats-view.test.ts
git commit -m "feat: 统计页三视图"
```

---

### Task 15: 分类管理、备份面板与 App 组装

**Files:**
- Create: `src/components/CategoryPanel.vue`, `src/components/BackupPanel.vue`
- Modify: `src/App.vue`（占位壳 → 完整组装）
- Test: `tests/panels.test.ts`（jsdom + fake-indexeddb）

**Interfaces:**
- Consumes: `useLedger` / `backupPanelOpen`；`db.ts` 的 `newId`；`types.ts` 的 `Category`
- Produces:
  - `CategoryPanel`：props `{ open: boolean }`；emit `(e: 'close')`；支出/收入分类列表（图标+名称+颜色点）；内置分类显示「内置」标签、编辑入口（改名/换图标/换颜色）、不可删除；「＋新增分类」；删除需 confirm
  - `BackupPanel`：props `{ open: boolean }`；emit `(e: 'close')`；显示上次备份时间、[导出备份] [导入备份（覆盖）]；导入失败显示中文错误
  - `App.vue`：TabBar + 四视图（`v-show` 保持状态）+ 两条横幅（数据疑似丢失 / 超过 30 天未备份）+ CategoryPanel/BackupPanel 挂载 + `ledger.init()`

**App 组装规格**：
- `v-show` 切换（不是 v-if！切 Tab 不能丢 EntryView 正在输入的金额）
- 横幅 1（danger，最高优先）：`state.dataLossSuspected` → 「本地账本疑似被系统清理，请恢复备份」+ 按钮「恢复备份」（跳 stats tab 并打开备份面板）
- 横幅 2：`backupOverdueDays > 30` 且本会话未点掉 → 「已 N 天未备份」+「去备份」+ ✕
- CategoryPanel 入口：StatsView 齿轮旁边？——放在备份面板内做二级入口：BackupPanel 里加「分类管理」按钮打开 CategoryPanel。StatsView 齿轮打开 BackupPanel。

- [ ] **Step 1: 写失败测试**

```ts
// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../src/App.vue'
import BackupPanel from '../src/components/BackupPanel.vue'
import CategoryPanel from '../src/components/CategoryPanel.vue'
import { useLedger, backupPanelOpen } from '../src/stores/ledger'

// App 会挂载 StatsView，mock 掉 ECharts 避免 jsdom 无 canvas 报错
vi.mock('echarts/core', () => ({
  init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() }),
  use: vi.fn(),
}))

describe('App 组装', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
    backupPanelOpen.value = false
  })

  it('渲染 4 个 tab 并可切换视图', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(App)
    const items = w.findAll('.tab-item')
    expect(items).toHaveLength(4)
    const five = w.findAll('.key').find(k => k.text() === '5')!
    await five.trigger('click')
    expect(w.find('.amount-display').text()).toContain('5')
    await items[2].trigger('click')
    expect(w.find('.cal').exists()).toBe(true)
    await items[3].trigger('click')
    expect(w.find('.stats').exists()).toBe(true)
    await items[0].trigger('click')
    expect(w.find('.amount-display').text()).toContain('5')
  })

  it('数据疑似丢失时显示危险横幅', async () => {
    const ledger = useLedger()
    await ledger.init()
    // 模拟：有备份记录但账本为空
    ledger.state.meta = { key: 'main', lastBackupAt: Date.now(), schemaVersion: 1 }
    ledger.state.dataLossSuspected = true
    const w = mount(App)
    expect(w.find('.banner.danger').exists()).toBe(true)
    expect(w.text()).toContain('恢复备份')
  })

  it('账本 ready 前不挂载视图，初始化后再显示记账页', async () => {
    const ledger = useLedger()
    const w = mount(App)
    expect(w.find('.entry').exists()).toBe(false)
    expect(w.text()).toContain('正在加载账本')
    await vi.waitFor(() => expect(ledger.state.ready).toBe(true))
    await vi.waitFor(() => expect(w.find('.entry').exists()).toBe(true))
    expect(w.find('.cat.selected').exists()).toBe(true)
  })
})

describe('BackupPanel', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory() // 换新库 + resetForTests 组合实现单例用例隔离（见 Task 8 注意）
    const ledger = useLedger()
    await ledger.resetForTests()
    backupPanelOpen.value = false
  })

  it('导出按钮调用导出', async () => {
    const ledger = useLedger()
    await ledger.init()
    const exportSpy = vi.spyOn(ledger, 'exportBackup').mockResolvedValue()
    const w = mount(BackupPanel, { props: { open: true } })
    await w.find('.btn-export').trigger('click')
    expect(exportSpy).toHaveBeenCalled()
  })

  it('导入损坏文件显示错误', async () => {
    const ledger = useLedger()
    await ledger.init()
    vi.stubGlobal('confirm', vi.fn(() => true))
    const w = mount(BackupPanel, { props: { open: true } })
    const input = w.find('input[type="file"]')
    const bad = new File(['垃圾内容'], 'bad.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { value: [bad] })
    await input.trigger('change')
    // File.text() 与错误态渲染同为异步链（竞态同 Task 10 注意）
    await vi.waitFor(() => expect(w.text()).toContain('文件不是有效的账本备份'))
    vi.unstubAllGlobals()
  })

  it('分类管理按钮打开分类面板', async () => {
    const ledger = useLedger()
    await ledger.init()
    const w = mount(BackupPanel, { props: { open: true } })
    await w.find('.btn-manage-cats').trigger('click')
    expect(w.text()).toContain('内置')
  })
})

describe('CategoryPanel', () => {
  beforeEach(async () => {
    indexedDB = new IDBFactory()
    const ledger = useLedger()
    await ledger.resetForTests()
  })

  it('删除自定义分类先确认，取消不删、确认后删除', async () => {
    const ledger = useLedger()
    await ledger.init()
    await ledger.saveCategory({
      id: 'custom-test', name: '测试分类', icon: '🧪', color: '#8e8e93', type: 'expense', isBuiltin: false,
    })
    const w = mount(CategoryPanel, { props: { open: true } })
    const row = w.findAll('.cat-row').find(r => r.text().includes('测试分类'))!
    vi.stubGlobal('confirm', vi.fn(() => false))
    await row.find('.danger').trigger('click')
    expect(ledger.state.categories.some(c => c.id === 'custom-test')).toBe(true)
    vi.stubGlobal('confirm', vi.fn(() => true))
    await row.find('.danger').trigger('click')
    await vi.waitFor(() => expect(ledger.state.categories.some(c => c.id === 'custom-test')).toBe(false))
    vi.unstubAllGlobals()
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/panels.test.ts`
Expected: FAIL（App.vue 还是占位壳）。

- [ ] **Step 3: 实现三个文件**

`src/components/BackupPanel.vue`：
```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useLedger } from '../stores/ledger'
import { dateKey } from '../lib/date'
import CategoryPanel from './CategoryPanel.vue'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const ledger = useLedger()
const error = ref('')
const showCats = ref(false)

function lastBackupText(): string {
  if (ledger.state.meta.lastBackupAt === 0) return '还没有备份过'
  return `上次备份：${dateKey(ledger.state.meta.lastBackupAt)}`
}

async function onExport() {
  error.value = ''
  await ledger.exportBackup()
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    await ledger.importBackup(file)
    error.value = ''
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导入失败'
  }
}
</script>

<template>
  <div v-if="open" class="panel">
    <div class="overlay" @click="emit('close')" />
    <div class="sheet">
      <div class="sheet-head">
        <span>设置</span>
        <button class="sheet-close" @click="emit('close')">✕</button>
      </div>
      <p class="hint">账本只存在这部手机里，建议定期导出备份，防止数据丢失。</p>
      <p class="last">{{ lastBackupText() }}</p>
      <button class="btn btn-danger btn-export" @click="onExport">导出备份</button>
      <label class="btn btn-plain">
        导入备份（覆盖当前账本）
        <input type="file" accept=".json,application/json" style="display:none" @change="onFile" />
      </label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="link btn-manage-cats" @click="showCats = true">分类管理</button>
    </div>
    <CategoryPanel :open="showCats" @close="showCats = false" />
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 40; }
.sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 41;
  background: var(--bg); border-radius: 16px 16px 0 0;
  padding: 14px 16px calc(16px + var(--safe-bottom));
  display: flex; flex-direction: column; gap: 10px;
}
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.hint { font-size: 12px; color: var(--text-2); }
.last { font-size: 12px; color: var(--text-2); }
.btn-plain {
  background: var(--bg-card); border: 1px solid var(--border); color: var(--text);
  text-align: center; cursor: pointer;
}
.error { font-size: 12px; color: var(--c-danger); }
.link { border: none; background: none; color: var(--c-accent); font-size: 13px; text-align: center; padding: 6px 0; }
</style>
```

`src/components/CategoryPanel.vue`：
```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLedger } from '../stores/ledger'
import { newId } from '../lib/db'
import type { Category, TxType } from '../lib/types'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const ledger = useLedger()
const editing = ref<Category | null>(null)

const list = computed(() => {
  const cats = ledger.state.categories
  return { expense: cats.filter(c => c.type === 'expense'), income: cats.filter(c => c.type === 'income') }
})

function openNew(type: TxType) {
  editing.value = { id: '', name: '', icon: '📦', color: '#8e8e93', type, isBuiltin: false }
}

async function save() {
  const e = editing.value
  if (!e || !e.name.trim()) return
  await ledger.saveCategory({
    ...e,
    id: e.id || newId(),
    name: e.name.trim(),
    icon: e.icon || '📦',
  })
  editing.value = null
}

async function remove(id: string) {
  const c = ledger.state.categories.find(x => x.id === id)
  if (!c || c.isBuiltin) return
  const ok = window.confirm(`删除分类「${c.name}」？该分类下已有账目将归入「其他」`)
  if (!ok) return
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
        <div v-for="c in list.expense" :key="c.id" class="cat-row">
          <span class="dot" :style="{ background: c.color }" />
          <span class="cat-name">{{ c.icon }} {{ c.name }}</span>
          <span v-if="c.isBuiltin" class="builtin-tag">内置</span>
          <button class="row-btn" @click="editing = { ...c }">编辑</button>
          <button v-if="!c.isBuiltin" class="row-btn danger" @click="remove(c.id)">删除</button>
        </div>
      </div>
      <div class="group">
        <h4>收入分类</h4>
        <div v-for="c in list.income" :key="c.id" class="cat-row">
          <span class="dot" :style="{ background: c.color }" />
          <span class="cat-name">{{ c.icon }} {{ c.name }}</span>
          <span v-if="c.isBuiltin" class="builtin-tag">内置</span>
          <button class="row-btn" @click="editing = { ...c }">编辑</button>
          <button v-if="!c.isBuiltin" class="row-btn danger" @click="remove(c.id)">删除</button>
        </div>
      </div>
      <button class="btn btn-plain" @click="openNew('expense')">＋ 新增支出分类</button>
      <button class="btn btn-plain" @click="openNew('income')">＋ 新增收入分类</button>

      <!-- 编辑/新建弹层 -->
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
.overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 50; }
.sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 51;
  background: var(--bg); border-radius: 16px 16px 0 0;
  padding: 14px 16px calc(16px + var(--safe-bottom));
  display: flex; flex-direction: column; gap: 8px;
  max-height: 70vh; overflow-y: auto;
}
.sheet-head { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; }
.sheet-close { border: none; background: none; color: var(--text-2); font-size: 16px; }
.group { display: flex; flex-direction: column; gap: 4px; }
.group h4 { font-size: 12px; color: var(--text-2); margin-top: 4px; }
.cat-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f0f0f2; font-size: 13px; }
.dot { width: 10px; height: 10px; border-radius: 50%; }
.cat-name { flex: 1; }
.builtin-tag { font-size: 10px; color: var(--text-2); background: var(--border); border-radius: 4px; padding: 1px 5px; }
.row-btn { border: none; background: none; color: var(--c-accent); font-size: 12px; }
.row-btn.danger { color: var(--c-danger); }
.btn-plain { background: var(--bg-card); border: 1px solid var(--border); color: var(--text); text-align: center; }
.field {
  background: var(--bg-card); border: 1px solid var(--border); border-radius: 8px; padding: 9px 12px; width: 100%;
}
.field.color { height: 40px; padding: 4px; }
.editor { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
.editor-actions { display: flex; gap: 10px; }
.editor-actions .btn { flex: 1; }
</style>
```

`src/App.vue` 重写：
```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useLedger, backupPanelOpen } from './stores/ledger'
import TabBar from './components/TabBar.vue'
import BackupPanel from './components/BackupPanel.vue'
import EntryView from './views/EntryView.vue'
import DayView from './views/DayView.vue'
import CalendarView from './views/CalendarView.vue'
import StatsView from './views/StatsView.vue'

const ledger = useLedger()
ledger.init()

const activeTab = ref('entry')
const reminderDismissed = ref(false)

function openBackup() {
  activeTab.value = 'stats'
  backupPanelOpen.value = true
}
</script>

<template>
  <div class="app">
    <div v-if="!ledger.state.ready" class="loading">正在加载账本…</div>
    <template v-else>
    <div v-if="ledger.state.dataLossSuspected" class="banner danger">
      <span>本地账本疑似被系统清理，请恢复备份</span>
      <button @click="openBackup">恢复备份</button>
    </div>
    <div v-else-if="ledger.backupOverdueDays > 30 && !reminderDismissed" class="banner">
      <span>已 {{ ledger.backupOverdueDays }} 天未备份，建议导出一份备份</span>
      <button @click="openBackup">去备份</button>
      <span class="banner-close" @click="reminderDismissed = true">✕</span>
    </div>

    <main v-show="activeTab === 'entry'"><EntryView /></main>
    <main v-show="activeTab === 'day'"><DayView /></main>
    <main v-show="activeTab === 'calendar'"><CalendarView /></main>
    <main v-show="activeTab === 'stats'"><StatsView /></main>

    <TabBar :active="activeTab" @select="activeTab = $event" />
    <BackupPanel :open="backupPanelOpen" @close="backupPanelOpen = false" />
    </template>
  </div>
</template>

<style scoped>
.app { display: flex; flex-direction: column; min-height: 100vh; }
.loading { padding: 40px 16px; text-align: center; color: var(--text-2); font-size: 13px; }
main { flex: 1; }
.app > .tab-bar { position: sticky; bottom: 0; }
</style>
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/panels.test.ts`
Expected: 全部 PASS。

Run: `npx vitest run`
Expected: 所有测试文件全绿。

Run: `npm run dev`，浏览器手动走查：四个 Tab 切换、记一笔、批量记、日历点击、统计图渲染、设置面板导出/导入、分类增删改。
Expected: 无控制台报错；切 Tab 时 EntryView 已输入的金额不丢。

- [ ] **Step 5: Commit**

```bash
git add src/App.vue src/components/BackupPanel.vue src/components/CategoryPanel.vue tests/panels.test.ts
git commit -m "feat: 分类管理、备份面板与 App 组装"
```

---

### Task 16: PWA 外壳、图标、README 与真机走查

**Files:**
- Create: `scripts/gen-icons.mjs`, `public/icons/`（生成产物）, `README.md`
- Create: `.github/workflows/deploy.yml`（GitHub Pages 自动测试、构建与发布）
- Modify: `vite.config.ts`（加 PWA 插件）、`index.html`（加 apple-touch-icon）

**Interfaces:**
- Consumes: sharp；vite-plugin-pwa
- Produces: 可安装 PWA：manifest + Service Worker + 图标

- [ ] **Step 1: 创建图标生成脚本 scripts/gen-icons.mjs**

```js
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/icons'
await mkdir(OUT, { recursive: true })

function svg(size, maskable = false) {
  const rx = maskable ? 0 : Math.round(size * 0.22)
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" rx="${rx}" fill="#ff3b30"/>
  <text x="50%" y="${Math.round(size * 0.545)}" text-anchor="middle" dominant-baseline="middle"
    font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="${Math.round(size * 0.5)}"
    font-weight="700" fill="#ffffff">¥</text>
</svg>`
}

const jobs = [
  [192, 'icon-192.png', false],
  [512, 'icon-512.png', false],
  [512, 'icon-maskable-512.png', true],
  [180, 'apple-touch-icon.png', false],
]

for (const [size, file, maskable] of jobs) {
  await sharp(Buffer.from(svg(size, maskable))).png().toFile(`${OUT}/${file}`)
  console.log(`✓ ${file}`)
}
```

- [ ] **Step 2: 运行生成图标**

Run: `npm run icons`
Expected: `public/icons/` 下生成 4 个 PNG，控制台输出 4 个 ✓。

- [ ] **Step 3: 修改 vite.config.ts 加入 PWA 插件**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: '小账本',
        short_name: '小账本',
        description: '每天几笔，随花随记',
        lang: 'zh-CN',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#f8f8fa',
        theme_color: '#ff3b30',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

- [ ] **Step 4: index.html 加 apple-touch-icon**

在 `<head>` 中 `<title>` 之后加：
```html
<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />
```

- [ ] **Step 5: 构建验证**

Run: `npm run build`
Expected: `dist/` 中出现 `sw.js`、`manifest.webmanifest`、`index.html`（含 manifest link）；无报错。

Run: `npm run preview`，浏览器打开预览地址 → 开发者工具 → Application → Service Workers 已激活；断网刷新页面仍可用。
Expected: 离线可用。

- [ ] **Step 6: 写 README.md**

```markdown
# 小账本

iPhone 优先的本地记账 PWA：随花随记 + 批量补记 + 日历 + 统计 + 备份恢复。
所有数据只存本机浏览器（IndexedDB），应用没有任何联网上传接口。

## 本地开发

```bash
npm install
npm run dev        # http://localhost:5173
npm run test       # 单元测试
npm run build      # 产出 dist/（纯静态）
npm run icons      # 重新生成 PWA 图标
```

## 部署

### GitHub Pages（推荐）

仓库内置 `.github/workflows/deploy.yml`，推送到 `main` 后会依次运行测试、构建并发布 `dist/`：

1. 在 GitHub 新建公开仓库并把代码推送到默认分支 `main`
2. 仓库 Settings → Pages → Source 选择 **GitHub Actions**
3. 打开 Actions 查看「部署 GitHub Pages」工作流；也可用 `workflow_dispatch` 手动运行
4. 发布后访问 `https://<用户名>.github.io/<仓库名>/`

官方说明：[GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

### Gitee（仅源码镜像）

Gitee Pages 已下线，不能再承担本项目的静态站点发布。若需要国内代码镜像，可在 Gitee 新建仓库后仅推送源码；线上 PWA 仍以 GitHub Pages 为准。

官方说明：[Gitee Pages 功能下线](https://gitee.com/help/articles/4136?skip_mobile=true)

## iPhone 安装与使用

1. Safari 打开部署好的网址
2. 分享按钮 → 「添加到主屏幕」→ 得到独立 App 图标
3. 之后完全离线可用；代码更新后下次打开自动生效，数据不受影响

## 备份与恢复（重要）

- 账本只存在手机浏览器里，iOS 可能清理长期不用的网站数据
- 定期：统计页 ⚙️ → 导出备份 → 存到「文件」App 或发微信「文件传输助手」
- 换手机/数据丢失：统计页 ⚙️ → 导入备份（覆盖）→ 选备份文件
- 超过 30 天未备份应用内会出现提醒条

## 真机走查清单（发布前必须逐项过一遍）

- [ ] Safari 打开网址 → 添加到主屏幕 → 桌面出现「小账本」图标
- [ ] 从主屏幕图标启动，全屏无浏览器地址栏
- [ ] 记一笔支出/收入（键盘、分类选择、保存、toast）
- [ ] 批量补记：加行、删行、改行类型、全部保存、保存后清空
- [ ] 今日页：翻日期、点一笔修改（金额/分类/备注/日期）、删除（有二次确认）
- [ ] 日历页：翻月、点日期看流水、底部本月合计随月变化
- [ ] 统计页：30 天图、月度图、分类图、支出/收入切换
- [ ] 设置：导出备份成功（文件出现在「文件」App）、导入备份恢复、导入损坏文件报错
- [ ] 分类管理：新增、改名、换图标、换颜色、删除自定义分类（旧账归入其他）
- [ ] 开飞行模式 → 从主屏幕启动 → 全部功能可用（离线）
- [ ] 部署新版本 → 重新打开 → 自动更新且旧数据还在
```

- [ ] **Step 7: 全量回归 + Commit**

创建 `.github/workflows/deploy.yml`：监听 `main` 与手动触发，赋予最小 Pages 权限；build job 使用 `actions/checkout@v6`、`actions/setup-node@v6`（Node 24）、`actions/configure-pages@v5`、`actions/upload-pages-artifact@v4`，依次执行 `npm ci`、`npm test`、`npm run build`；deploy job 使用 `actions/deploy-pages@v4` 发布 `dist/`。

Run: `npm test` → 全部 PASS；`npm run build` → 无报错；检查 `dist/sw.js`、`dist/manifest.webmanifest`、`dist/index.html` 与 4 个 PNG 图标均存在。

```bash
git add vite.config.ts index.html scripts/gen-icons.mjs public/icons README.md .github/workflows/deploy.yml
git commit -m "feat: PWA 外壳、图标与部署文档"
```

- [ ] **Step 8: 部署（需要用户参与）**

本任务只准备可发布产物和自动化工作流，不代替用户推送或发布。需要用户登录 GitHub、创建/选择仓库并授权推送；发布完成后请用户在 iPhone 上按真机走查清单逐项验证，把结果反馈给实施者。

---

### Task 17: 最终审查数据安全与发布就绪修复

**Files:**
- Modify: `src/lib/types.ts`, `src/lib/categories.ts`, `src/lib/date.ts`, `src/lib/backup.ts`, `src/lib/db.ts`, `src/stores/ledger.ts`
- Modify: `src/views/EntryView.vue`, `src/views/StatsView.vue`, `src/views/DayView.vue`, `src/components/SummaryBar.vue`, `src/components/BackupPanel.vue`, `src/components/TxEditor.vue`, `src/App.vue`, `src/styles/base.css`
- Modify: `.github/workflows/deploy.yml`, `README.md`
- Modify/Create: `tests/*.test.ts`（只增加真实行为回归，不写原始源码文本断言）

**Goal:** 消除最终审查发现的数据丢失窗口和非法记录入口，并补齐可自动验证的发布就绪缺口；不得推送、发布或伪造 iPhone 真机结果。

- [ ] **Step 1: RED — 数据入口、迁移与原子事务回归**

先增加失败测试，至少锁定：

- 严格 `isValidDateKey`：空值、溢出日期和非 `YYYY-MM-DD` 返回 false；`tsOf` 用本地年月日与本地时分秒构造，DST 环境不使用固定毫秒相加。
- 单笔/批量日期清空后保存按钮禁用；store 的 add/addMany/update 拒绝非正整数金额、非有限 timestamp、未知分类和跨类型分类。
- 备份解析拒绝非有限时间戳、非有限导出时间、重复交易 ID、重复分类 ID；旧 v1 分类缺少 `sortOrder` 时按文件顺序确定性补齐。
- 覆盖导入在一个 `transactions/categories/meta` readwrite 事务中完成；故障时旧三库数据保持完整，成功后才替换响应式状态。
- 分类删除与受影响账目归入同类型「其他」在同一个多 store 事务中完成。
- 初始化在单个事务内补齐所有缺失内置分类，并为旧分类记录回填稳定 `sortOrder`；真实关闭/重开数据库后同频顺序不漂移。
- 当前导出的文件以本次 `exportedAt` 作为 `lastBackupAt`；`Meta.firstUsedAt` 为旧库确定性迁移，未备份用户也会在 30 天后提醒。

- [ ] **Step 2: GREEN — 最小数据层实现**

- `Category` 增加持久化 `sortOrder`；内置分类使用声明顺序，自定义分类追加到同类型末尾。保持 schemaVersion 1 备份可向后读，缺失字段在解析/初始化边界规范化。
- 在 `db.ts` 增加批量种子、原子全量替换、原子分类归并 helper；不得在事务成功前更新 Vue 响应式状态。
- `ledger.ts` 统一验证 mutation 输入与分类类型；初始化暴露中文错误状态并允许重试；导入先完成纯校验/规范化，再确认、再执行单个原子事务。
- 完全清除整个 IndexedDB origin 后无法由同源标记可靠区分首次安装与系统清理；保留已有“meta 仍在但账目消失”启发式，并在 README 明确备份是最终恢复手段，不伪造百分百检测能力。

- [ ] **Step 3: RED/GREEN — 交互回归**

- 单笔保存增加 pending guard、保存中禁用与中文失败提示；失败必须保留输入。Day/编辑、分类保存/删除与导入失败同样显示可见中文错误。
- 批量行使用稳定 ID 与 activeRowId；删除活动行前面的行不得把键盘焦点悄悄切到另一条记录。分类被删除后，单笔和批量选择自动修复到同类型有效分类。
- 负结余保留负号并增加负/零回归。
- `StatsView` 接收 active 状态，首次显示后的 `nextTick` 调用 `resize()`；分类图 legend 显示金额占比，并在 canvas 外提供可读的分类/金额/百分比文本与空状态。
- 修复选中今天仍保留 today 标记与 toast 旧计时器提前清除新提示。

- [ ] **Step 4: 发布与基础无障碍修复**

- Pages workflow 同时监听现有 `master` 和 README 推荐的 `main`，避免本地基线合并后不触发。
- 应用壳消费 `--safe-top`；备份提醒关闭改为带 `aria-label` 的 button。
- BackupPanel/TxEditor 增加 dialog、标题关联和关闭按钮 aria；file input 使用 visually-hidden 而非 `display:none`；关键日期、金额、备注控件具备可访问名称。
- 指定支出红 `#ff3b30` / 收入绿 `#34c759` 是用户明确全局约束，本轮不擅自更改品牌色；通过正负号、文案、aria-label 避免只依赖颜色传达收支/结余。
- iPhone Safari 添加主屏幕、冷启动离线、Blob 下载、safe-area、虚拟键盘和更新保留数据仍由用户在真实发布 URL 上逐项验收，不得以 jsdom 代替。

- [ ] **Step 5: 全量验证与 Commit**

Run: `npm test` → 全部 PASS。

Run: `npm run build` → 成功并重新生成 `dist/sw.js`、`dist/manifest.webmanifest`。

Run: `git diff --check` → 无错误；源码扫描无 `fetch`/XHR/WebSocket/beacon 用户数据网络路径。

```bash
git add src tests .github/workflows/deploy.yml README.md
git commit -m "fix: 加固账本数据安全与发布就绪"
```

---

## 计划自审（Self-Review）

- **Spec 覆盖**：方案 B 部署（Task 16）✓；收支双记录（Task 10/11）✓；金额分存储（Task 2/8）✓；高频分类排序（Task 4/8）✓；五个界面（Task 10/11/12/13/14）✓；日历本月合计（Task 13）✓；备份/恢复/30 天提醒（Task 6/15）✓；删除分类归并（Task 8/15）✓；任意日期补记（Task 10/11 日期输入）✓；空金额禁存（Task 10/12）✓；数据清理检测（Task 8/15 横幅）✓；单元测试与真机清单（各 Task + Task 16）✓；非目标未实现（预算/同步/导入/搜索/CSV 均未出现）✓
- **占位符扫描**：无 TBD/TODO；所有代码步骤均有完整代码。
- **类型一致性**：`Tx`/`Category`/`Meta`/`NewTxInput`（types.ts）全计划统一；`amountFen` 全程整数分；`appendKey/removeKey/amountStrToFen/formatYuan` 签名一致；`useLedger` 返回结构在 Task 10-15 中的调用（`ledger.state.txs`/`sortedCategories`/`addTx`/`addMany`/`updateTx`/`removeTx`/`saveCategory`/`removeCategory`/`importBackup`/`exportBackup`/`backupOverdueDays`）与 Task 8 定义一致；组件 emit 事件名（`key`/`select`/`edit`/`save`/`delete`/`close`）在实现与测试中一致；`backupPanelOpen` 模块级导出在 StatsView/App/BackupPanel/测试中用法一致。
- **已知取舍**（有意为之）：批量行时间戳统一为保存时刻（可接受）；编辑改日期保留原时刻；CategoryGrid 展开状态不复位（跨类型切换时由父组件重新传入 categories 即可）；统计页月度图为近 12 个月固定窗口（不做月份翻页）。
