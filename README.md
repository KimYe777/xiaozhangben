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
- 如果浏览器清除了本应用的整个站点数据，应用无法依靠同一站点内的标记可靠判断这是首次安装还是系统清理；导出的备份文件是最终恢复手段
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
