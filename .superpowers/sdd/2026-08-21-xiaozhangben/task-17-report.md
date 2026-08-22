# Task 17 实施报告：最终审查数据安全与发布就绪修复

- 日期：2026-08-22
- 分支：`feature/v1`
- 基线：`d7d3287`（`docs: 增补最终审查修复任务`）
- 提交信息：`fix: 加固账本数据安全与发布就绪`

## 交接审计

- 保留并逐项审阅了上一实施者留下的未提交数据层、`EntryView` 与测试改动，没有执行 reset/checkout，也没有丢弃用户工作。
- 交接要求中的 `implementer-prompt.md` 在任务目录中不存在；目录已完整枚举，实施以 `task-17-brief.md`、`HANDOFF.md`、`progress.md` 和控制器派发约束为准。
- 接手暂停点 fresh 复现：`tests/task17-data.test.ts + tests/ledger.test.ts + tests/db.test.ts` 为 3 文件、18/18 PASS；初始化失败后的 retry Promise 缓存竞态已收口。

## 已完成内容

### 数据安全

- 日期键严格校验真实 `YYYY-MM-DD`；`tsOf` 按本地年月日与本地时分秒构造，避免 DST 日固定毫秒相加。
- 账目 add/addMany/update 在 store 边界拒绝非正整数金额、非有限时间、未知分类和跨类型分类。
- 备份拒绝非有限时间、重复交易/分类 ID；保持 schemaVersion 1，旧分类缺 `sortOrder` 时按文件顺序确定性规范化。
- 覆盖导入使用 `transactions/categories/meta` 单个 readwrite 事务；失败回滚旧三库，成功后才替换响应式状态。
- 分类删除和账目归入同类型「其他」使用同一个多 store 事务。
- 初始化在单事务中补齐内置分类、迁移稳定 `sortOrder` 与确定性 `firstUsedAt`；关闭重开后排序不漂移，失败显示中文状态且可重试。
- 新导出文件的 `lastBackupAt` 与本次 `exportedAt` 一致；未备份用户从 `firstUsedAt` 满 30 天开始提醒。
- 导入执行顺序为纯解析/规范化、用户确认、原子覆盖。

### 交互与可访问性

- 单笔/批量空或非法日期禁用保存；单笔、批量、编辑、分类操作和导入/导出失败均保留输入或旧状态并显示中文错误。
- 单笔/批量/编辑增加进行中 guard；批量行改用稳定 ID 与 activeRowId，删除前行不改变当前逻辑行。
- 分类删除后单笔与批量分类选择自动修复到同类型有效分类。
- 负结余保留负号，零结余单独覆盖；今天被选中时仍保留独立视觉/文本标记；toast 会清理旧计时器。
- `StatsView` 接收 active 状态，首次从隐藏变可见后在 `nextTick` resize；分类图 legend 与 canvas 外文本均显示分类、金额、百分比，并提供空状态。
- 应用壳消费 `--safe-top`；备份提醒关闭改为具名 button。
- BackupPanel、CategoryPanel、TxEditor 使用具名 dialog；关闭按钮和关键日期/金额/备注/分类控件有可访问名称；文件输入使用 visually-hidden，而非 `display:none`。

### 发布与说明

- GitHub Pages workflow 同时监听 `main` 与 `master`，仍保留手动触发。
- README 明确：整个 IndexedDB origin 被清除后，无法依赖同源标记可靠区分首次安装与系统清理；导出备份是最终恢复手段。
- 未推送、未发布，也未伪造 iPhone 真机结果。

## RED / GREEN 证据

- 交接记录（上一实施者）：日期组 21/21 GREEN；备份/分类顺序组 18/18 GREEN。
- 本次接手数据组：3 文件、18/18 GREEN，确认暂停点竞态已修复。
- 本次 UI 初始 RED：5 文件 36 项中 11 项按预期失败；随后新增的对话框/30 天边界/初始化重试 3 项也逐项 RED。
- UI 最小实现后：5 文件、39/39 GREEN。
- toast 继承修复采用反向变异验证：现状 GREEN；临时移除旧计时器清理后测试 RED；恢复后再次 GREEN。
- 构建第一次在新增 schema 字段的旧测试夹具处失败；仅补全非兼容性测试夹具后构建 GREEN，旧 v1 缺 `sortOrder` 用例保持原始 JSON 验证。

## 最终验证

- `npm test`：15 个测试文件、143/143 PASS，exit 0。
- `npm run build`：exit 0；644 modules；PWA precache 9 entries；重新生成 `dist/sw.js` 与 `dist/manifest.webmanifest`。
- `git diff --check`：exit 0（仅 Windows 工作树 LF→CRLF 提示，无 whitespace error）。
- 用户数据网络 API 扫描：`src` 内无 `fetch`、XHR、WebSocket、`sendBeacon` 路径。
- 源码/测试无 TODO/TBD。

## 未解决项与真实边界

- 无已知未解决功能/数据安全回归。
- 构建仍报告主 JS 约 660.83 kB 超过 Vite 500 kB 提示阈值；这是既有 ECharts 体积警告，仍低于此前终审采用的 1 MB 警戒线，本任务未做无关拆包。
- 添加主屏幕、冷启动离线、Blob 下载、safe-area、虚拟键盘与更新保留数据必须由用户在真实发布 URL 和 iPhone Safari 上逐项验收，本次没有声称通过。
