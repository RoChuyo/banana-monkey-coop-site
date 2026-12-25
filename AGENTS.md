# 香蕉猴作社网站 · 多 AI 协作与发布规范（AGENTS.md）

本仓库为「香蕉猴作社（Banana Monkey Co-op）」静态网站源码，使用 **GitHub 托管 + Cloudflare Pages 自动发布**，其中 `main` 分支为正式版。

本文件同时作为 **Antigravity、ChatGPT / Codex 及所有协作者** 的共同执行规范。任何人在修改或推送本仓库时，**必须严格遵守以下 5 条核心规则**：

---

## 一、5 条核心规则（必须遵守）

### 1. 修改前先拉取最新版
- 开始任何修改前，必须先从远程同步最新代码，确保基于最新 `main` 工作，避免不同 AI 工具之间产生版本错位：
  ```bash
  git fetch origin --prune
  git checkout main
  git pull --ff-only origin main
  ```

### 2. 每次更新新建版本分支（`v1`、`v2`、`v3`…），旧分支永久保留，禁止直接改 `main`
- 绝不在 `main` 分支上直接提交修改。
- 每次改动前，先查看已有版本分支（`git branch -a`），取最大编号 `+1` 新建分支（如 `v3`、`v4`、`v5`）：
  ```bash
  git checkout -b v4 main
  ```
- **同一时间只推进一个进行中的版本分支**，避免 Antigravity 与 ChatGPT / Codex 同时改动同一页面产生合并冲突。
- **所有历史版本分支（`v1`、`v2`、`v3`…）必须永久保留**（本地与远程均不得删除），便于 Cloudflare Pages 保留各版预览链接并随时对比或回退。
- 推送新版本分支并创建 Pull Request（`vN -> main`），由 Cloudflare Pages 自动生成该版本的预览网址供用户验收。

### 3. 每次更新必须在 `CHANGELOG.md` 用中文写清改动记录
- 每次提交更新前，必须在根目录 [CHANGELOG.md](./CHANGELOG.md) 顶部新增对应版本条目（如 `## [v4] - YYYY-MM-DD`），使用清晰中文逐项写明：
  - **修改页面**：具体改了哪一页（如 `index.html`、`award.html`、`hall.html`）
  - **修改内容**：具体改了什么（UI、交互、文案、动效或功能）
  - **对应意见**：对应哪条 GitHub Issue（如 `#3`）、用户反馈或 WPS 决策要点

### 4. 仅在用户明确说「确认」（或用户在 GitHub 合并 PR）后合并到 `main`；说「回退到 vN」时保留历史恢复 `main`
- **合并正式版（仅当用户明确回复「确认」时执行，或由用户在 GitHub PR 页面点击 Merge）**：
  ```bash
  git fetch origin
  git checkout main
  git pull --ff-only origin main
  git merge --no-ff vN -m "release: 合并 vN 到正式版 main"
  git push origin main
  ```
  合并后**保留 `vN` 分支不删除**，并向用户输出一段可直接粘贴进 WPS 智能文档的 **3–5 行精简决策摘要**（包含版本号、日期、关键改动与决策原因、PR 与快照网址）。
- **回退到指定版本（当用户说「回退到 vN」时执行，严格保留全部历史记录）**：
  - **禁止**使用 `git reset --hard` + `git push --force` 抹除提交历史！
  - 也可由用户在 GitHub 已合并 PR 页面点击 **Revert**；若由 Agent 执行，必须通过新增一条恢复提交将 `main` 工作树无损恢复为 `vN` 分支快照，同时完整保留之前的全部提交与分支历史：
    ```bash
    git fetch origin
    git checkout main
    git pull --ff-only origin main
    git checkout vN -- .
    # 检查并清理当前 main 有但 vN 没有的冗余文件（保留 .git）
    git status
    # 补充 CHANGELOG.md 回退说明后提交并推送：
    git commit -m "rollback: 将正式版 main 回退至 vN（保留完整历史记录）"
    git push origin main
    ```

### 5. 上传前必须检查 API Key、Token 与会议记录；发现问题先告知用户
- 每次 `git commit` 或 `git push` 之前，**必须运行敏感信息检查脚本**：
  ```bash
  bash scripts/check-secrets.sh
  ```
- 检查范围包括：
  - API Key / Access Token / OIDC Token / JWT / 私钥 / `.env*` 文件
  - 硬编码的 Webhook 地址或推送密钥
  - 会议记录、会议纪要、内部交接文档等非公开文本
- **一旦检出任何疑似敏感信息或会议记录，必须立即停止提交与推送，先完整告知用户文件路径与命中项，等待用户确认处理后再继续。**
- 任何密钥、凭证都禁止写入代码或提交进 Git 历史。

---

## 二、多 AI 与工具协作分工（WPS + ChatGPT/Codex + GitHub + Antigravity）

1. **WPS 智能文档（高层记忆与决策台）**
   - 存放白皮书、方向讨论结论与精简「版本决策总表」（为什么改、拍板结论、对应 GitHub PR 与快照网址）。
   - 不与 `CHANGELOG.md` 重复记录细碎改法；每次正式发版后，Agent 应输出 3–5 行决策摘要供用户一键粘贴进 WPS。
2. **ChatGPT 协作空间（Projects）+ Codex（讨论、评审与轻量改版）**
   - 结合 GitHub 仓库做内容/交互讨论、起草文案与修改方案。
   - 在 GitHub PR 中可通过 `@codex review` 触发代码审查建议，或通过 Codex 基于 `vN` 分支发起轻量 PR（同样受本 `AGENTS.md` 约束）。
3. **GitHub（唯一源码库 + 修改标注板 + 验收与回退底座）**
   - **修改标注**：使用 `.github/ISSUE_TEMPLATE/site-change.yml`（「页面修改标注」模板）记录带截图的修改条目。
   - **改动验收**：每个 `vN` 分支均提 PR 至 `main`（使用 `.github/PULL_REQUEST_TEMPLATE.md`），通过 Cloudflare Pages 自动回复的预览网址验收。
   - **安全门禁**：`.github/workflows/secret-check.yml` 在每次 Push 和 PR 时自动运行 `scripts/check-secrets.sh`。
4. **Antigravity（本地深度改版与真机验证）**
   - 承接复杂 UI、动效、多页面联动与桌面/手机竖屏实机核验；确认后统一通过 `vN` 分支 + PR 同步至 GitHub。
5. **Cloudflare Pages（自动预览与正式发布）**
   - `main` 分支：正式版地址 `https://banana-monkey-coop-site.pages.dev`
   - `v1`、`v2`、`v3`… 分支：自动生成预览地址 `https://vN.banana-monkey-coop-site.pages.dev` 与不可覆盖的固定快照网址
   - 自动消息推送（WPS / 微信机器人）已按用户要求关闭，协作统一在 GitHub PR 与 WPS 决策总表闭环。
