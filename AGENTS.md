# 香蕉猴作社网站 · Agent 协作与发布规范（AGENTS.md）

本仓库为「香蕉猴作社（Banana Monkey Co-op）」静态网站源码，使用 **GitHub 托管 + Cloudflare Pages 自动发布**，其中 `main` 分支为正式版。所有 AI Agent 与协作者在修改或推送本仓库时，**必须严格遵守以下 5 条规则**：

---

## 核心规则（必须遵守）

### 1. 修改前先拉取最新版
- 开始任何修改前，必须先从远程同步最新代码，确保基于最新 `main` 工作：
  ```bash
  git fetch origin --prune
  git checkout main
  git pull --ff-only origin main
  ```

### 2. 每次更新新建版本分支（`v1`、`v2`、`v3`…），旧分支永久保留，禁止直接改 `main`
- 绝不在 `main` 分支上直接提交修改。
- 每次改动前，先查看已有版本分支（`git branch -a`），取最大编号 `+1` 新建分支（如 `v1`、`v2`、`v3`）：
  ```bash
  git checkout -b v2 main
  ```
- **所有历史版本分支（`v1`、`v2`、`v3`…）必须永久保留**（本地与远程均不得删除），便于 Cloudflare Pages 保留各版预览链接并随时对比或回退。
- 推送新版本分支供用户预览审核：
  ```bash
  git push -u origin v2
  ```

### 3. 每次更新必须在 `CHANGELOG.md` 用中文写清改动记录
- 每次提交更新前，必须在根目录 [CHANGELOG.md](./CHANGELOG.md) 顶部新增对应版本条目（如 `## [v2] - YYYY-MM-DD`），使用清晰中文逐项写明：
  - **修改页面**：具体改了哪一页（如 `index.html`、`award.html`、`hall.html`）
  - **修改内容**：具体改了什么（UI、交互、文案、动效或功能）
  - **对应意见**：对应用户的哪一条反馈或文档条目
- GitHub Actions 推送微信服务号通知（WxPusher）时，会自动提取 `CHANGELOG.md` 顶部最新版本作为「本次更新说明」。

### 4. 仅在用户明确说「确认」后合并到 `main`；说「回退到 vN」时保留历史恢复 `main`
- **合并正式版（仅当用户明确回复「确认」时执行）**：
  ```bash
  git fetch origin
  git checkout main
  git pull --ff-only origin main
  git merge --no-ff vN -m "release: 合并 vN 到正式版 main"
  git push origin main
  ```
  合并后**保留 `vN` 分支不删除**。
- **回退到指定版本（当用户说「回退到 vN」时执行，严格保留全部历史记录）**：
  - **禁止**使用 `git reset --hard` + `git push --force` 抹除提交历史！
  - 必须通过新增一条恢复提交，将 `main` 的工作树无损恢复为 `vN` 分支快照，同时完整保留之前的全部提交与分支历史：
    ```bash
    git fetch origin
    git checkout main
    git pull --ff-only origin main
    git checkout vN -- .
    # 同步删除当前 main 有但 vN 没有的冗余文件（保留 .git）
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
  - 硬编码的 Webhook 地址或推送 Token（如 WxPusher `AT_...`、Server酱 `SCT...`、WPS、钉钉、企微、飞书等）
  - 会议记录、会议纪要、内部交接文档等非公开文本
- **一旦检出任何疑似敏感信息或会议记录，必须立即停止提交与推送，先完整告知用户文件路径与命中项，等待用户确认处理后再继续。**
- 所有通知凭证（如 `WXPUSHER_APP_TOKEN`、`WXPUSHER_TOPIC_ID`、`WXPUSHER_UIDS`）只能保存在 GitHub Repository Secrets 中，严禁写入代码或提交进 Git 历史。

---

## 发布与通知架构说明

- **托管与发布**：GitHub 仓库连接 Cloudflare Pages（Production branch = `main`，输出目录 `/` 无构建命令）。
  - `main` 分支：正式版地址 `https://banana-monkey-coop-site.pages.dev`
  - `v1`、`v2`、`v3` 分支：自动生成对应预览版地址 `https://vN.banana-monkey-coop-site.pages.dev` 及独立固定快照网址
- **自动通知**：`.github/workflows/notify-wechat.yml` 监听 Cloudflare Pages 部署成功事件，等待新网址返回 `HTTP 200` 可正常打开后，读取 `CHANGELOG.md` 最新说明，通过 GitHub Secrets 中的 WxPusher 凭证向已扫码订阅主题的微信群成员同步推送「更新说明 + 新版网址 + 上一版网址」。
