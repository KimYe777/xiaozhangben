# 小账本 — 项目交付总结（2026-08-22）

> 本文记录「小账本」SDD 开发流水线的完整闭环：完成范围、关键裁决、最终审查结果、验证证据、已知边界与剩余步骤。权威交接入口仍是 `.superpowers/sdd/2026-08-21-xiaozhangben/HANDOFF.md`。

## 一、项目概述

每日记账 PWA，面向 iPhone Safari（iOS 16+，添加到主屏幕、离线可用）。

- 技术栈：Vue 3.5 + Vite 8 + TypeScript ~5.9（strict、noUnusedLocals）+ ECharts 6（echarts/core 按需引入）+ idb 8 + vite-plugin-pwa 1.3 + vitest 4（jsdom + fake-indexeddb）
- 无 vue-router：四个界面用 v-show 切换
- 金额一律以整数分 `amountFen` 存储，最多两位小数；空值或 0 不保存
- 数据只存本地 IndexedDB `xiaozhangben`；云端只有公开代码，禁止任何把用户数据发往外部的网络路径
- 硬约束（用户指定，全程绑定）：应用名「小账本」；文案简体中文；支出 `#ff3b30`、收入 `#34c759`；分类自有颜色仅用于分类标识/饼图切片；删除账目与删除自定义分类必须确认，删分类后旧账归同类型「其他」，内置分类不可删除；Node ≥ 22.12，不随意升级依赖主版本

## 二、完成范围（Tasks 1–17，39 个提交，约 13.3k 行）

| Task | 内容 |
|------|------|
| 1 | 类型系统（Tx/Category/Meta/NewTxInput）、tsconfig strict、`base: './'`、测试脚手架 |
| 2 | 金额库：字符串→分十进制精确解析（`'1.005'`→101）、两位小数门禁、formatYuan |
| 3 | 日期库：dateKey/monthGrid/tsOf 等，全本地时区构造，DST 安全 |
| 4 | 分类库：内置支出 7 项 + 内置收入、sortByUsage 高频排序 |
| 5 | 统计库：totalsByType/groupByDay/groupByMonth/categoryBreakdown |
| 6 | 备份库：schemaVersion 1 JSON、buildBackup/parseBackup/backupFilename |
| 7 | IndexedDB 层：openLedger/newId/putTx 等 idb 封装 |
| 8 | 响应式 ledger 单例：init 种子、CRUD、分类归并、导入导出、resetForTests 测试钩子 |
| 9 | 基础组件：TabBar / MoneyKeypad / CategoryGrid / SummaryBar |
| 10 | 单笔记账 EntryView（键盘输入、保存清金额留分类） |
| 11 | 批量补记（两位小数门禁、按行分类、防重复提交） |
| 12 | 今日页 DayView + TxEditor（编辑/删除确认、编辑改日期保留原时刻） |
| 13 | 日历页 CalendarView（月历、固定底部本月合计、跨月/午夜边界、双点标记） |
| 14 | 统计页 StatsView（30 天/月度/分类图，`notMerge` 切换，分类切片用分类色） |
| 15 | 分类管理 + 备份面板 + App 组装（ready 门控、30 天备份提醒、数据清理横幅） |
| 16 | PWA：manifest、generateSW、4 个图标、Apple touch icon、README 真机清单、GitHub Pages Actions |
| 17 | 最终审查修复（见第四节） |

测试：`tests/*.test.ts` 共 15 个文件、143 个用例。

## 三、开发过程要点

SDD 流水线：每个任务由独立实施者按简报 TDD 实现，独立评审者对照 spec + 质量审查，有问题走修复轮（R1–R3 派原实施者，R4–R5 换人上更高档位）；控制器只做裁决、修正计划，不改实现代码。

修复轮统计：Task 2/8/11/14 各 1 轮，Task 9/13 各 2 轮，其余 0 轮；最终审查的 Critical/Important 合并为 Task 17 一个修复波。

关键裁决（详见 progress.md 账本）：

- 金额解析从 `Math.round(Number(s)*100)` 改为十进制精确解析 —— 原实现对 `'1.005'` 静默得 100
- 系统性单例测试隔离缺陷（beforeEach 换 IDB 工厂无效、ledger 缓存 db/initPromise）→ 计划修订引入 `resetForTests()` 钩子，并预修 Tasks 10–15
- fake-indexeddb 事务经 setImmediate 宏任务完成，`trigger()` 只等 nextTick → 保存后断言统一 `vi.waitFor` 惯用法，计划预修后续任务
- 编辑改日期保留本地时刻：`timestamp % DAY_MS` 在亚洲时区会错位 → 改用 `Date#setHours` 复制本地时分秒
- Gitee Pages 官方已下线 → 发布改为 GitHub Pages 官方 Actions 工作流（监听 main/master，push 即 npm ci → test → build → 部署）；控制器与实施者均不代替用户 push/发布
- 全局红绿品牌色为用户明确约束：不擅自更换，通过正负号、文案与 aria 避免只靠颜色传达收支/结余
- 整个 IndexedDB origin 被系统清除后，同源元数据一并消失，无法百分百区分「首次安装」与「完整清理」→ 保留「meta 在而账目消失」启发式，README 明确导出备份是最终恢复手段，不伪造检测能力

## 四、最终审查与验证证据

1. **首次全分支终审**（`de545e5..1e6845e`）：判定 **Ready to merge = No**。确认 2 项 Critical：备份导入非原子（失败可能清空/半恢复账本）；单笔/批量日期可清空产生 NaN 时间戳（账目从所有日期视图消失并序列化为 null）。另有 12 项 Important（原子种子/归并、store 边界校验、sortOrder 确定性迁移、init 错误重试、图表隐藏初始化与百分比文本、导出时间戳与首次使用提醒、单笔防重、批量行稳定 ID、负结余、Pages 双分支、safe-top、定向无障碍）。
2. **Task 17 修复**（`4ff528e`，31 文件，+1270/-210）：上述 14 项全部实现，含纵深防御（视图层日期校验 + store 层拒绝非有限时间戳）。
3. **范围复审**（`d7d3287..4ff528e`，只读）：**Approved — 14/14 ADDRESSED**，R1–R3 裁决合规，无新 Critical/Important 破坏；登记 2 项非阻塞观察（见第五节）。
4. **控制器 fresh 验证**（2026-08-22，全部自行重跑）：
   - `npm test`：15 文件 / **143/143 PASS**，exit 0
   - `npm run build`：exit 0，644 modules，PWA precache 9 项，重新生成 `dist/sw.js`、`dist/manifest.webmanifest`
   - `git diff --check de545e5..HEAD`：exit 0，工作树 clean
   - 网络 API 扫描：src 内无 `fetch`/XHR/WebSocket/`sendBeacon`/axios，无任何 `http(s)://` 地址
5. **分支收尾**（用户选择）：`feature/v1` 快进合并到 `master`（`de545e5..4ff528e`，39 提交）；两个分支均指向 `4ff528e`，feature/v1 保留。本机无远程仓库，未 push / 未发布 / 未创建 PR。

## 五、已知边界（非已通过项，逐条登记）

- 主 JS 约 660.83 kB：ECharts 仍同步进主包，超 Vite 500 kB 提示阈值，但低于终审采用的 1 MB 警戒线；功能构建成功，性能拆包未做
- 真机未验收：添加主屏幕、飞行模式冷启动离线、Blob 备份下载、safe-area、虚拟键盘、Service Worker 更新后旧 IndexedDB 数据保留 —— 必须由用户在真实发布 URL + iPhone Safari 按 README 真机清单逐项走查，jsdom 不能代替
- origin 整体清除与首次安装不可区分（见第三节裁决）；README 已写明备份是最终恢复手段
- `resetForTests` 仍随生产 API 暴露（早前登记的技术债）
- `isValidDateKey` 接受 0000–0099 年而 `keyToDate` 映射为 1900+y（`src/lib/date.ts:19` vs `:27`）：`'0050-01-01'` 会通过校验但落成 1950 年时间戳。非阻塞 Minor，未来一行修复（要求 year ≥ 1000）
- 存量 NaN 时间戳账目无迁移：Task 17 只封堵产生入口；如需清理旧数据属新增产品改动，需用户指示

## 六、剩余步骤

1. **发布**：用户创建 GitHub 仓库并提供 URL → `git remote add origin <URL>` → push `master`（Pages workflow 自动部署）；用户授权前不得 push
2. **真机验收**：发布后在真实 iPhone Safari + 真实 URL 执行 README 真机清单
3. **可选**：处理第五节两项登记观察（isValidDateKey 年份、存量 NaN 迁移），动工前需用户确认

## 七、文件索引

- 设计规格：`docs/superpowers/specs/2026-08-21-xiaozhangben-design.md`
- 实施计划（含 Task 17）：`docs/superpowers/plans/2026-08-21-xiaozhangben.md`
- SDD 裁决账本：`.superpowers/sdd/2026-08-21-xiaozhangben/progress.md`
- 交接入口：`.superpowers/sdd/2026-08-21-xiaozhangben/HANDOFF.md`
- 使用说明与真机清单：`README.md`
- 测试：`tests/*.test.ts`（15 文件 / 143 用例）
