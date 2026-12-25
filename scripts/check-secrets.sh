#!/usr/bin/env bash
set -euo pipefail

# Rule #5 Pre-Upload Security & Privacy Audit
# Scans tracked & untracked candidate files for API keys, tokens, webhooks, and meeting notes.

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

python3 - <<'PY'
import os, re, subprocess, sys

root = os.getcwd()

# If inside a git repo, inspect files that WOULD be committed (tracked + untracked non-ignored)
def candidate_files():
    if os.path.isdir(os.path.join(root, ".git")):
        out = subprocess.check_output(
            ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
            text=True,
        )
        return [line.strip() for line in out.splitlines() if line.strip()]
    res = []
    skip_dirs = {".git", ".vercel", ".wrangler", "node_modules"}
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in skip_dirs]
        for f in fn:
            res.append(os.path.relpath(os.path.join(dp, f), root))
    return res

binary_exts = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".zip", ".pdf", ".mp4"}
bad_filename_re = re.compile(r"(^\.env($|\.)|\.pem$|\.key$|\.p12$|会议记录|会议纪要|meeting[_ -]?notes|交接文档)", re.I)

content_rules = [
    ("OpenAI / Anthropic / Stripe Key", re.compile(r"\b(sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]{16,}|pk_live_[A-Za-z0-9]{16,})\b")),
    ("GitHub Personal Access Token", re.compile(r"\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,})\b")),
    ("Google / AWS API Key", re.compile(r"\b(AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b")),
    ("WeChat Push Token (WxPusher / ServerChan)", re.compile(r"\b(AT_[A-Za-z0-9]{20,}|SCT[0-9A-Za-z]{20,})\b")),
    ("Hardcoded Webhook URL with key/token", re.compile(r"https?://[^\s\"']*(webhook/send\?key=|oapi\.dingtalk\.com/robot/send\?access_token=|qyapi\.weixin\.qq\.com/cgi-bin/webhook/send\?key=|open\.feishu\.cn/open-apis/bot/v2/hook/)[^\s\"']+", re.I)),
    ("Embedded JWT / OIDC Token", re.compile(r"(VERCEL_OIDC_TOKEN\s*=\s*['\"]?[A-Za-z0-9._-]{16,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})")),
    ("Private Key Block", re.compile(r"-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("Meeting Notes Content", re.compile(r"(^|\n)\s*#{1,3}\s*.*(会议记录|会议纪要|Meeting Notes)", re.I)),
]

# Files that legitimately mention rule descriptions/ignore patterns (skip only regex definitions)
skip_content_files = {"scripts/check-secrets.sh", "AGENTS.md", ".gitignore"}

hits = []
for rel in candidate_files():
    base = os.path.basename(rel)
    if bad_filename_re.search(base) or bad_filename_re.search(rel):
        hits.append((rel, "敏感文件名 / 环境文件 / 会议记录"))
        continue
    _, ext = os.path.splitext(rel.lower())
    if ext in binary_exts or rel in skip_content_files:
        continue
    full = os.path.join(root, rel)
    if not os.path.isfile(full):
        continue
    try:
        text = open(full, encoding="utf-8", errors="ignore").read()
    except Exception:
        continue
    for label, pat in content_rules:
        if pat.search(text):
            hits.append((rel, label))

if hits:
    print("❌ 敏感信息或会议记录检查未通过（请先向用户报告，禁止直接上传）：")
    for rel, label in hits:
        print(f"  - {rel}: {label}")
    sys.exit(1)

print("✅ 敏感信息与会议记录检查通过：未在待提交文件中发现 API Key、Token、硬编码 Webhook 或会议记录。")
PY
