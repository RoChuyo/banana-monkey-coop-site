#!/usr/bin/env node
/**
 * Wait until Cloudflare Pages deployment URL is reachable (HTTP 200),
 * resolve previous version URL from GitHub check-run history, extract Chinese
 * release notes from CHANGELOG.md, and send a WPS Group Robot Markdown webhook.
 *
 * Spec: https://open.wps.cn/documents/app-integration-dev/guide/robot/webhook
 * Required env:
 *   WPS_WEBHOOK_URL  (from GitHub Secrets — NEVER hardcode!)
 *   GITHUB_TOKEN     (provided automatically by GitHub Actions)
 *   GITHUB_REPOSITORY
 */

import fs from 'node:fs';
import { execSync } from 'node:child_process';

const WEBHOOK_URL = (process.env.WPS_WEBHOOK_URL || '').trim();
const GH_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const REPO = (process.env.GITHUB_REPOSITORY || '').trim();
const EVENT_NAME = process.env.GITHUB_EVENT_NAME || '';
const EVENT_PATH = process.env.GITHUB_EVENT_PATH || '';

if (!WEBHOOK_URL) {
  console.error('❌ 未配置 GitHub Secret：WPS_WEBHOOK_URL。请前往仓库 Settings -> Secrets and variables -> Actions 新增 WPS_WEBHOOK_URL。');
  process.exit(1);
}

function ghHeaders() {
  const h = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'banana-monkey-coop-wps-notifier',
  };
  if (GH_TOKEN) h.Authorization = `Bearer ${GH_TOKEN}`;
  return h;
}

async function ghGet(path) {
  if (!REPO || !GH_TOKEN) return null;
  const res = await fetch(`https://api.github.com${path}`, { headers: ghHeaders() });
  if (!res.ok) return null;
  return res.json();
}

function extractPagesUrls(text) {
  if (!text) return [];
  const matches = text.match(/https:\/\/[a-zA-Z0-9.-]+\.pages\.dev(?:\/[^\s)"'<>\]]*)?/g) || [];
  const cleaned = matches.map((u) => u.replace(/[.,;)\]]+$/, ''));
  return [...new Set(cleaned)];
}

/**
 * Pick primary live URL + optional immutable snapshot URL from Cloudflare Pages summary.
 * Cloudflare summary usually lists:
 *  - immutable deployment URL: https://<8hex>.<project>.pages.dev
 *  - alias URL:                https://<branch>.<project>.pages.dev or https://<project>.pages.dev
 */
function pickUrls(urls, branch) {
  if (!urls || urls.length === 0) return { primary: '', snapshot: '' };
  const isHashSub = (u) => /^https:\/\/[0-9a-f]{7,10}\.[^.]+\.pages\.dev\/?$/i.test(u);
  const isProdRoot = (u) => /^https:\/\/[^.]+\.pages\.dev\/?$/i.test(u);
  const snapshot = urls.find(isHashSub) || urls[0];
  if (branch === 'main') {
    const prod = urls.find(isProdRoot);
    return { primary: prod || urls[0], snapshot: prod && snapshot !== prod ? snapshot : '' };
  }
  const alias = urls.find((u) => !isHashSub(u)) || urls[0];
  return { primary: alias, snapshot: alias !== snapshot ? snapshot : '' };
}

async function getCloudflareUrlForSha(sha, branch) {
  const data = await ghGet(`/repos/${REPO}/commits/${sha}/check-runs?per_page=30`);
  if (!data || !Array.isArray(data.check_runs)) return '';
  const cf = data.check_runs.find(
    (cr) =>
      cr.app &&
      (cr.app.slug === 'cloudflare-pages' || cr.app.slug === 'cloudflare-workers-and-pages') &&
      cr.conclusion === 'success'
  );
  if (!cf) return '';
  const blob = `${cf.output?.summary || ''}\n${cf.output?.text || ''}\n${cf.details_url || ''}`;
  const urls = extractPagesUrls(blob);
  // Prefer immutable snapshot URL for previous versions so it NEVER gets overwritten!
  const snapshot = urls.find((u) => /^https:\/\/[0-9a-f]{7,10}\.[^.]+\.pages\.dev\/?$/i.test(u));
  return snapshot || pickUrls(urls, branch).primary || '';
}

async function findPreviousVersionUrl(branch, currentSha, currentPrimary, currentSnapshot) {
  if (!REPO || !GH_TOKEN) return '';
  const seenUrls = new Set([currentPrimary, currentSnapshot].filter(Boolean));

  // Case 1: Pushing a version branch vN (e.g. v3 -> check v2, then main, then older v* branches)
  const vMatch = /^v(\d+)$/i.exec(branch || '');
  if (vMatch) {
    const curNum = Number(vMatch[1]);
    const candidates = [];
    for (let n = curNum - 1; n >= 1; n--) candidates.push(`v${n}`);
    candidates.push('main');
    for (const ref of candidates) {
      const refData = await ghGet(`/repos/${REPO}/commits/${encodeURIComponent(ref)}`);
      if (!refData || !refData.sha || refData.sha === currentSha) continue;
      const prevUrl = await getCloudflareUrlForSha(refData.sha, ref);
      if (prevUrl && !seenUrls.has(prevUrl)) return `${prevUrl}（${ref}）`;
    }
  }

  // Case 2: Pushing main (or fallback) -> inspect prior commits on this branch!
  const commits = await ghGet(`/repos/${REPO}/commits?sha=${encodeURIComponent(branch || 'main')}&per_page=12`);
  if (Array.isArray(commits)) {
    for (const c of commits) {
      if (!c.sha || c.sha === currentSha) continue;
      const prevUrl = await getCloudflareUrlForSha(c.sha, branch);
      if (prevUrl && !seenUrls.has(prevUrl)) return `${prevUrl}（提交 ${c.sha.slice(0, 7)}）`;
    }
  }
  return '';
}

async function waitUntilReachable(url, maxAttempts = 36, intervalMs = 5000) {
  if (!url) return false;
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.status >= 200 && res.status < 400) {
        const body = await res.text();
        if (body.length > 100) {
          console.log(`✅ 网址已可正常访问 (HTTP ${res.status}, 第 ${i} 次检查): ${url}`);
          return true;
        }
      }
      console.log(`⏳ 第 ${i}/${maxAttempts} 次检查返回 HTTP ${res.status}，${intervalMs / 1000}s 后重试...`);
    } catch (err) {
      console.log(`⏳ 第 ${i}/${maxAttempts} 次检查尚未连通 (${err.message})，${intervalMs / 1000}s 后重试...`);
    }
    if (i < maxAttempts) await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

function readLatestChangelog(branch) {
  try {
    const raw = fs.readFileSync('CHANGELOG.md', 'utf8');
    const sections = raw.split(/\n(?=## \[)/);
    const matching = branch && /^v\d+$/i.test(branch)
      ? sections.find((s) => new RegExp(`^## \\[${branch}\\]`, 'i').test(s.trim()))
      : null;
    const picked = (matching || sections.find((s) => s.trim().startsWith('## [')) || '').trim();
    if (picked) {
      return picked.length > 2200 ? picked.slice(0, 2200) + '\n\n……（更多详见仓库 CHANGELOG.md）' : picked;
    }
  } catch {
    // fallback to git commit message below
  }
  try {
    return execSync('git log -1 --pretty=%B', { encoding: 'utf8' }).trim();
  } catch {
    return '本次更新已发布，请点击上方新版网址预览。';
  }
}

async function sendWpsMarkdown(markdownText) {
  // Exact WPS Group Robot Webhook JSON schema per:
  // https://open.wps.cn/documents/app-integration-dev/guide/robot/webhook
  const payload = {
    msgtype: 'markdown',
    markdown: {
      text: markdownText.slice(0, 4900),
    },
  };

  const res = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const bodyText = await res.text();
  if (!res.ok) {
    throw new Error(`WPS Webhook 请求失败 (HTTP ${res.status}): ${bodyText.slice(0, 300)}`);
  }
  try {
    const json = JSON.parse(bodyText);
    const code = json.code ?? json.errcode;
    if (typeof code === 'number' && code !== 0) {
      throw new Error(`WPS Webhook 返回错误码 ${code}: ${bodyText.slice(0, 300)}`);
    }
  } catch (e) {
    if (e.message.startsWith('WPS Webhook')) throw e;
  }
  console.log('✅ WPS 群机器人通知发送成功！');
}

async function main() {
  const event = EVENT_PATH && fs.existsSync(EVENT_PATH)
    ? JSON.parse(fs.readFileSync(EVENT_PATH, 'utf8'))
    : {};

  let branch = process.env.GITHUB_REF_NAME || 'main';
  let sha = process.env.GITHUB_SHA || '';
  let primaryUrl = '';
  let snapshotUrl = '';
  let prevUrl = '';
  let releaseNote = '';

  if (EVENT_NAME === 'workflow_dispatch') {
    const inputs = event.inputs || {};
    primaryUrl = (inputs.new_url || '').trim();
    prevUrl = (inputs.prev_url || '').trim();
    releaseNote = (inputs.note || '').trim() || readLatestChangelog(branch);
    if (!primaryUrl) {
      primaryUrl = await getCloudflareUrlForSha(sha, branch);
    }
  } else if (EVENT_NAME === 'check_run' && event.check_run) {
    const cr = event.check_run;
    sha = cr.head_sha || sha;
    branch = cr.check_suite?.head_branch || branch;
    const blob = `${cr.output?.summary || ''}\n${cr.output?.text || ''}\n${cr.details_url || ''}`;
    const urls = extractPagesUrls(blob);
    const picked = pickUrls(urls, branch);
    primaryUrl = picked.primary;
    snapshotUrl = picked.snapshot;
    prevUrl = await findPreviousVersionUrl(branch, sha, primaryUrl, snapshotUrl);
    releaseNote = readLatestChangelog(branch);
  }

  if (!primaryUrl) {
    console.error('❌ 未能从 Cloudflare Pages 部署结果中解析出新版网址，本次不发送群通知。');
    process.exit(1);
  }

  // Strictly wait until the new website URL responds HTTP 200 before notifying WPS!
  const okPrimary = await waitUntilReachable(primaryUrl);
  if (!okPrimary) {
    console.error(`❌ 新版网址在等待超时后仍无法打开，已中止群通知：${primaryUrl}`);
    process.exit(1);
  }
  if (snapshotUrl && snapshotUrl !== primaryUrl) {
    await waitUntilReachable(snapshotUrl, 12, 5000);
  }

  const isProd = branch === 'main';
  const envBadge = isProd ? '正式版（main）' : `预览版（${branch} 分支）`;
  const shortSha = sha ? sha.slice(0, 7) : 'latest';
  const timeCST = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(new Date());

  const lines = [
    `## 🍌 香蕉猴作社网页已更新 · ${envBadge}`,
    '',
    `- **发布时间**：${timeCST} (UTC+8)`,
    `- **分支 / 提交**：\`${branch}\` (\`${shortSha}\`)`,
    `- **新版网址**：${primaryUrl}`,
  ];
  if (snapshotUrl && snapshotUrl !== primaryUrl) {
    lines.push(`- **本版固定快照**：${snapshotUrl}`);
  }
  lines.push(`- **上一版网址**：${prevUrl || '暂无（当前为首个上线版本）'}`);
  lines.push('', '### 本次更新说明', '', releaseNote);

  if (!isProd) {
    lines.push('', '> 请先打开上方新版网址验收；验收通过后回复「确认」即可合并到正式版 `main`。');
  }

  await sendWpsMarkdown(lines.join('\n'));
}

main().catch((err) => {
  console.error('❌ 自动通知执行失败：', err.message);
  process.exit(1);
});
