#!/usr/bin/env node
/**
 * Wait until Cloudflare Pages deployment URL is reachable (HTTP 200),
 * resolve previous version snapshot URL from GitHub check-run history,
 * extract Chinese release notes from CHANGELOG.md, and push Markdown
 * notifications to WeChat subscribers via WxPusher service account.
 *
 * WxPusher API Spec: https://wxpusher.zjiecode.com/docs/
 * Endpoint: POST https://wxpusher.zjiecode.com/api/send/message
 *
 * Required GitHub Secrets (NEVER hardcode in repository!):
 *   WXPUSHER_APP_TOKEN  - App token starting with AT_...
 *   WXPUSHER_TOPIC_ID   - Recommended for group broadcast: one or more numeric topic IDs (comma-separated)
 *   WXPUSHER_UIDS       - Optional fallback for individual users: one or more UID_... (comma-separated)
 *                         (At least one of WXPUSHER_TOPIC_ID or WXPUSHER_UIDS must be set.)
 */

import fs from 'node:fs';
import { execSync } from 'node:child_process';

const APP_TOKEN = (process.env.WXPUSHER_APP_TOKEN || '').trim();
const TOPIC_IDS = (process.env.WXPUSHER_TOPIC_ID || '')
  .split(/[\s,，]+/)
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => Number(s))
  .filter((n) => Number.isInteger(n) && n > 0);
const UIDS = (process.env.WXPUSHER_UIDS || '')
  .split(/[\s,，]+/)
  .map((s) => s.trim())
  .filter(Boolean);

const GH_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const REPO = (process.env.GITHUB_REPOSITORY || '').trim();
const EVENT_NAME = process.env.GITHUB_EVENT_NAME || '';
const EVENT_PATH = process.env.GITHUB_EVENT_PATH || '';

if (!APP_TOKEN) {
  console.error('❌ 未配置 GitHub Secret：WXPUSHER_APP_TOKEN。请前往仓库 Settings -> Secrets and variables -> Actions 新增 WXPUSHER_APP_TOKEN。');
  process.exit(1);
}

if (TOPIC_IDS.length === 0 && UIDS.length === 0) {
  console.error('❌ 未配置接收对象：请在 GitHub Secrets 中至少配置 WXPUSHER_TOPIC_ID（推荐，群成员扫码即可共同接收）或 WXPUSHER_UIDS。');
  process.exit(1);
}

function ghHeaders() {
  const h = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'banana-monkey-coop-wechat-notifier',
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
  const cleaned = matches.map((u) => u.replace(/[.,;)\]]+$/, '').replace(/\/$/, ''));
  return [...new Set(cleaned)];
}

/**
 * Derive primary live URL + immutable hash snapshot URL from Cloudflare Pages check-run URLs.
 * Cloudflare check_run summary typically includes https://<8hex>.<project>.pages.dev;
 * from that we can reliably derive:
 *  - main branch production URL: https://<project>.pages.dev
 *  - preview branch alias URL:   https://<branch-slug>.<project>.pages.dev
 */
function pickUrls(urls, branch) {
  if (!urls || urls.length === 0) return { primary: '', snapshot: '', derivedAlias: false };
  const hashRe = /^https:\/\/([0-9a-f]{7,10})\.([^/]+\.pages\.dev)$/i;
  const prodRe = /^https:\/\/[^.]+\.pages\.dev$/i;

  const snapshot = urls.find((u) => hashRe.test(u)) || urls[0];
  const hashMatch = hashRe.exec(snapshot);
  const baseHost = hashMatch ? hashMatch[2] : '';

  if (branch === 'main') {
    const explicitProd = urls.find((u) => prodRe.test(u));
    const prod = explicitProd || (baseHost ? `https://${baseHost}` : urls[0]);
    return {
      primary: prod,
      snapshot: snapshot !== prod ? snapshot : '',
      derivedAlias: !explicitProd && Boolean(baseHost),
    };
  }

  const explicitAlias = urls.find((u) => !hashRe.test(u));
  if (explicitAlias) {
    return {
      primary: explicitAlias,
      snapshot: snapshot !== explicitAlias ? snapshot : '',
      derivedAlias: false,
    };
  }

  const slug = (branch || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
  if (slug && baseHost) {
    return {
      primary: `https://${slug}.${baseHost}`,
      snapshot,
      derivedAlias: true,
    };
  }
  return { primary: snapshot, snapshot: '', derivedAlias: false };
}

async function getCloudflareUrlsForSha(sha, branch) {
  const data = await ghGet(`/repos/${REPO}/commits/${sha}/check-runs?per_page=30`);
  if (!data || !Array.isArray(data.check_runs)) return { primary: '', snapshot: '', derivedAlias: false };
  const cf = data.check_runs.find(
    (cr) =>
      cr.app &&
      (cr.app.slug === 'cloudflare-pages' || cr.app.slug === 'cloudflare-workers-and-pages') &&
      cr.conclusion === 'success'
  );
  if (!cf) return { primary: '', snapshot: '', derivedAlias: false };
  const blob = `${cf.output?.summary || ''}\n${cf.output?.text || ''}\n${cf.details_url || ''}`;
  const urls = extractPagesUrls(blob);
  return pickUrls(urls, branch);
}

async function getCloudflareSnapshotForSha(sha, branch) {
  const picked = await getCloudflareUrlsForSha(sha, branch);
  // Prefer immutable hash snapshot URL for previous versions so it NEVER gets overwritten
  return picked.snapshot || picked.primary || '';
}

async function findPreviousVersionUrl(branch, currentSha, currentPrimary, currentSnapshot) {
  if (!REPO || !GH_TOKEN) return '';
  const seenUrls = new Set([currentPrimary, currentSnapshot].filter(Boolean));

  // Case 1: Preview branch vN -> inspect v(N-1)...v1, then main
  const vMatch = /^v(\d+)$/i.exec(branch || '');
  if (vMatch) {
    const curNum = Number(vMatch[1]);
    const candidates = [];
    for (let n = curNum - 1; n >= 1; n--) candidates.push(`v${n}`);
    candidates.push('main');
    for (const ref of candidates) {
      const refData = await ghGet(`/repos/${REPO}/commits/${encodeURIComponent(ref)}`);
      if (!refData || !refData.sha || refData.sha === currentSha) continue;
      const prevUrl = await getCloudflareSnapshotForSha(refData.sha, ref);
      if (prevUrl && !seenUrls.has(prevUrl)) return `${prevUrl}（${ref}）`;
    }
  }

  // Case 2: main branch (or fallback) -> inspect prior commits on this branch
  const commits = await ghGet(`/repos/${REPO}/commits?sha=${encodeURIComponent(branch || 'main')}&per_page=15`);
  if (Array.isArray(commits)) {
    for (const c of commits) {
      if (!c.sha || c.sha === currentSha) continue;
      const prevUrl = await getCloudflareSnapshotForSha(c.sha, branch);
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
      return picked.length > 3500 ? picked.slice(0, 3500) + '\n\n……（更多详见仓库 CHANGELOG.md）' : picked;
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

async function sendWxPusherMarkdown({ summary, content, url }) {
  // Official WxPusher Send Message API: https://wxpusher.zjiecode.com/docs/
  const payload = {
    appToken: APP_TOKEN,
    content: content.slice(0, 38000),
    summary: summary.slice(0, 95),
    contentType: 3, // 3 = Markdown
    url: url.slice(0, 990),
    verifyPay: false,
  };
  if (TOPIC_IDS.length > 0) payload.topicIds = TOPIC_IDS;
  if (UIDS.length > 0) payload.uids = UIDS;

  const res = await fetch('https://wxpusher.zjiecode.com/api/send/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const bodyText = await res.text();
  if (!res.ok) {
    throw new Error(`WxPusher 请求失败 (HTTP ${res.status}): ${bodyText.slice(0, 300)}`);
  }

  let json;
  try {
    json = JSON.parse(bodyText);
  } catch {
    throw new Error(`WxPusher 返回非 JSON 响应: ${bodyText.slice(0, 300)}`);
  }

  if (json.code !== 1000 || json.success === false) {
    throw new Error(`WxPusher 返回错误 (code=${json.code}): ${json.msg || bodyText.slice(0, 300)}`);
  }

  const results = Array.isArray(json.data) ? json.data : [];
  const failed = results.filter((r) => r && typeof r.code === 'number' && r.code !== 1000);
  if (failed.length > 0 && failed.length === results.length) {
    throw new Error(`WxPusher 所有接收目标均发送失败: ${JSON.stringify(failed).slice(0, 300)}`);
  }

  console.log(`✅ 微信通知（WxPusher）发送成功！目标数：${results.length || (TOPIC_IDS.length + UIDS.length)}`);
}

async function main() {
  const event = EVENT_PATH && fs.existsSync(EVENT_PATH)
    ? JSON.parse(fs.readFileSync(EVENT_PATH, 'utf8'))
    : {};

  let branch = process.env.GITHUB_REF_NAME || 'main';
  let sha = process.env.GITHUB_SHA || '';
  let primaryUrl = '';
  let snapshotUrl = '';
  let derivedAlias = false;
  let prevUrl = '';
  let releaseNote = '';

  if (EVENT_NAME === 'workflow_dispatch') {
    const inputs = event.inputs || {};
    primaryUrl = (inputs.new_url || '').trim();
    prevUrl = (inputs.prev_url || '').trim();
    releaseNote = (inputs.note || '').trim() || readLatestChangelog(branch);
    if (!primaryUrl) {
      const picked = await getCloudflareUrlsForSha(sha, branch);
      primaryUrl = picked.primary;
      snapshotUrl = picked.snapshot;
      derivedAlias = picked.derivedAlias;
    }
    if (!prevUrl) {
      prevUrl = await findPreviousVersionUrl(branch, sha, primaryUrl, snapshotUrl);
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
    derivedAlias = picked.derivedAlias;
    prevUrl = await findPreviousVersionUrl(branch, sha, primaryUrl, snapshotUrl);
    releaseNote = readLatestChangelog(branch);
  }

  if (!primaryUrl && snapshotUrl) {
    primaryUrl = snapshotUrl;
    snapshotUrl = '';
  }

  if (!primaryUrl) {
    console.error('❌ 未能从 Cloudflare Pages 部署结果中解析出新版网址，本次不发送微信通知。');
    process.exit(1);
  }

  // Strictly wait until the new website URL responds HTTP 200 before notifying WeChat!
  let okPrimary = await waitUntilReachable(primaryUrl, derivedAlias && snapshotUrl ? 12 : 36, 5000);
  if (!okPrimary && snapshotUrl && snapshotUrl !== primaryUrl) {
    console.log(`⚠️ 衍生分支别名暂不可达，改用固定快照地址校验：${snapshotUrl}`);
    const okSnap = await waitUntilReachable(snapshotUrl, 24, 5000);
    if (okSnap) {
      primaryUrl = snapshotUrl;
      snapshotUrl = '';
      okPrimary = true;
    }
  }

  if (!okPrimary) {
    console.error(`❌ 新版网址在等待超时后仍无法打开，已中止微信通知：${primaryUrl}`);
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

  const summary = `🍌 香蕉猴作社网页已更新 · ${envBadge} (${shortSha})`;
  const lines = [
    `# 🍌 香蕉猴作社网页已更新`,
    '',
    `- **版本状态**：${envBadge}`,
    `- **发布时间**：${timeCST} (UTC+8)`,
    `- **分支 / 提交**：\`${branch}\` (\`${shortSha}\`)`,
    `- **新版网址**：[${primaryUrl}](${primaryUrl})`,
  ];
  if (snapshotUrl && snapshotUrl !== primaryUrl) {
    lines.push(`- **本版固定快照**：[${snapshotUrl}](${snapshotUrl})`);
  }
  lines.push(`- **上一版网址**：${prevUrl || '暂无（当前为首个上线版本）'}`);
  lines.push('', '---', '', '### 本次更新说明', '', releaseNote);

  if (!isProd) {
    lines.push('', '> 请先打开上方新版网址验收；验收通过后回复「确认」即可合并到正式版 `main`。');
  }

  await sendWxPusherMarkdown({
    summary,
    content: lines.join('\n'),
    url: primaryUrl,
  });
}

main().catch((err) => {
  console.error('❌ 自动通知执行失败：', err.message);
  process.exit(1);
});
