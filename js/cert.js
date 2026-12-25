/* ==========================================================================
   BANANA MONKEY CO-OP · Distinct PNG Exporters:
   1) downloadReceipt(work)     -> Private "投稿回执" (immediately on submit)
   2) downloadExhibitCert(work) -> Public "参展证明" (ONLY when exhibited; ZERO private email!)
   ========================================================================== */
window.BMCCert = (function () {
  'use strict';

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const chars = Array.from(String(text || ''));
    let line = '';
    let lines = 0;
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines++;
        if (lines >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return y + lineH;
        }
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineH;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineH;
    }
    return y;
  }

  function saveCanvasPNG(canvas, filename) {
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.BMCMotion?.showToast(`已开始保存 ${filename}`);
    } catch {
      window.BMCMotion?.showToast('当前环境限制自动下载，已打开打印 / 存 PDF 窗口');
      window.print();
    }
  }

  // 1. SUBMISSION RECEIPT PNG (Private — proves receipt & shows progress query code; NOT exhibition cert!)
  async function downloadReceipt(work) {
    if (!work) return;
    const W = 1100, H = 1280;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#E4E2D8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#171A15';
    ctx.fillRect(36, 36, W - 72, H - 72);
    ctx.fillStyle = '#F2F0E8';
    ctx.fillRect(46, 46, W - 92, H - 92);

    ctx.fillStyle = '#171A15';
    ctx.fillRect(68, 68, W - 136, 128);
    ctx.fillStyle = '#FFD41F';
    ctx.font = 'bold 42px "DotGothic16", "PingFang SC", sans-serif';
    ctx.fillText('香蕉猴作社 · 投稿回执', 100, 134);
    ctx.font = 'bold 20px monospace';
    ctx.fillText('SUBMISSION RECEIPT · 请保存回执用于查询审核进度与补件', 102, 174);

    const receiptNo = work.receiptNo || `RC-2026-${String(work.num || '01').replace(/\D/g, '').padStart(3, '0')}`;
    ctx.fillStyle = '#FFD41F';
    ctx.fillRect(W - 310, 96, 212, 68);
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(receiptNo, W - 204, 140);
    ctx.textAlign = 'left';

    // Cover Thumbnail + Metadata
    const coverImg = await loadImg(work.photo || (work.photos && work.photos[0]));
    const px = 98, py = 236, pw = 420, ph = 315;
    ctx.fillStyle = '#171A15';
    ctx.fillRect(px + 6, py + 6, pw, ph);
    ctx.fillStyle = '#1E211C';
    ctx.fillRect(px, py, pw, ph);
    if (coverImg) {
      const iw = coverImg.naturalWidth || coverImg.width;
      const ih = coverImg.naturalHeight || coverImg.height;
      const sc = Math.max(pw / iw, ph / ih);
      ctx.save();
      ctx.beginPath(); ctx.rect(px + 4, py + 4, pw - 8, ph - 8); ctx.clip();
      ctx.drawImage(coverImg, px + (pw - iw * sc) / 2, py + (ph - ih * sc) / 2, iw * sc, ih * sc);
      ctx.restore();
    }
    ctx.strokeStyle = '#171A15'; ctx.lineWidth = 4; ctx.strokeRect(px, py, pw, ph);

    const rx = 550;
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 34px "PingFang SC", sans-serif';
    let ry = wrapText(ctx, work.title, rx, 282, W - rx - 92, 44, 2);
    ctx.font = 'bold 22px "PingFang SC", sans-serif';
    ctx.fillStyle = '#383D34';
    ctx.fillText(`回执编号：${receiptNo}`, rx, ry + 18);
    ctx.fillText(`署名作者：${work.author}`, rx, ry + 56);
    ctx.fillText(`提交时间：${work.submittedDate || '2026.12'}`, rx, ry + 94);
    ctx.fillText(`上传图片：共 ${(work.photos && work.photos.length) || 1} 张`, rx, ry + 132);
    ctx.fillText(`投稿模式：${work.awardEntry ? '展出并参赛（第一届 O design）' : '仅展出（不参与评奖）'}`, rx, ry + 170);

    // Honest Notice Box
    ctx.fillStyle = '#FFF7C8';
    ctx.fillRect(98, 600, W - 196, 178);
    ctx.strokeStyle = '#171A15'; ctx.lineWidth = 3; ctx.strokeRect(98, 600, W - 196, 178);
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 26px "PingFang SC", sans-serif';
    ctx.fillText('重要提示：回执不代表已审核通过或已上展', 126, 650);
    ctx.font = '22px "PingFang SC", sans-serif';
    ctx.fillStyle = '#383D34';
    wrapText(
      ctx,
      '我们已收到你的作品。请保存此回执编号，后续可在「查回执 / 作者管理」页面查看审核状态、按反馈补件或撤稿。待作品审核通过并正式在 O~banana 品种馆上展后，即可凭回执下载正式「参展证明」。',
      126, 694, W - 252, 34, 3
    );

    // Red Received Stamp
    ctx.save();
    ctx.translate(W - 210, 965);
    ctx.rotate(-0.14);
    ctx.strokeStyle = '#B93524';
    ctx.lineWidth = 6;
    ctx.strokeRect(-110, -56, 220, 112);
    ctx.fillStyle = '#B93524';
    ctx.font = 'bold 30px "DotGothic16", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('已收件 · 待审核', 0, -4);
    ctx.font = 'bold 18px monospace';
    ctx.fillText(receiptNo, 0, 32);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 22px "PingFang SC", sans-serif';
    ctx.fillText(`进度查询页：author.html?receipt=${receiptNo}`, 98, 940);
    ctx.font = '20px "PingFang SC", sans-serif';
    ctx.fillStyle = '#5A6054';
    ctx.fillText('香蕉猴作社 · 创意，不分品种 · 参展与参赛永久免费', 98, 986);
    ctx.fillText('（本回执仅作收件留档凭证，不含私人邮箱，请勿外传管理操作链接）', 98, 1024);

    saveCanvasPNG(canvas, `香蕉猴作社-投稿回执-${receiptNo}.png`);
  }

  // 2. OFFICIAL EXHIBITION CERTIFICATE PNG (ONLY for approved/exhibited works; NEVER prints private email!)
  async function downloadExhibitCert(work) {
    if (!work) return;
    if (work.reviewStatus && work.reviewStatus !== 'approved') {
      window.BMCMotion?.showToast('作品审核通过并正式上展后，才可下载「参展证明」；当前请先保存「投稿回执」。');
      return;
    }
    const W = 1200, H = 1520;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#E4E2D8';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(22, 26, 19, 0.04)';
    for (let y = 0; y < H; y += 8) {
      for (let x = 0; x < W; x += 8) ctx.fillRect(x, y, 2, 2);
    }

    ctx.fillStyle = '#171A15';
    ctx.fillRect(36, 36, W - 72, H - 72);
    ctx.fillStyle = '#F2F0E8';
    ctx.fillRect(46, 46, W - 92, H - 92);
    ctx.strokeStyle = '#171A15';
    ctx.lineWidth = 4;
    ctx.strokeRect(66, 66, W - 132, H - 132);

    ctx.fillStyle = '#FFD41F';
    ctx.fillRect(68, 68, W - 136, 134);
    ctx.fillStyle = '#171A15';
    ctx.fillRect(68, 200, W - 136, 4);

    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 46px "DotGothic16", "PingFang SC", sans-serif';
    ctx.fillText('O~banana 品种馆 · 参展证明', 102, 138);
    ctx.font = 'bold 21px monospace';
    ctx.fillText('BANANA MONKEY CO-OP · EXHIBITION CERTIFICATE', 104, 178);

    const certNo = work.certNo || `OB-2026-${String(work.num || '01').replace(/\D/g, '').padStart(3, '0')}`;
    ctx.fillStyle = '#171A15';
    ctx.fillRect(W - 332, 100, 232, 66);
    ctx.fillStyle = '#FFD41F';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(certNo, W - 216, 142);
    ctx.textAlign = 'left';

    const px = 104, py = 238, pw = W - 208, ph = 560;
    ctx.fillStyle = '#171A15';
    ctx.fillRect(px + 8, py + 8, pw, ph);
    ctx.fillStyle = '#1C1F1A';
    ctx.fillRect(px, py, pw, ph);

    const coverImg = await loadImg(work.photo || (work.photos && work.photos[0]));
    if (coverImg) {
      const iw = coverImg.naturalWidth || coverImg.width;
      const ih = coverImg.naturalHeight || coverImg.height;
      const scale = Math.min((pw - 16) / iw, (ph - 16) / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(coverImg, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    }
    ctx.strokeStyle = '#171A15';
    ctx.lineWidth = 6;
    ctx.strokeRect(px, py, pw, ph);

    let curY = 850;
    ctx.fillStyle = '#171A15';
    ctx.fillRect(104, curY, 376, 50);
    ctx.fillStyle = '#FFD41F';
    ctx.font = 'bold 23px "PingFang SC", sans-serif';
    ctx.fillText('✓ 已于 O~banana 品种馆正式展出', 122, curY + 34);

    if (work.awardEntry) {
      ctx.fillStyle = '#FFD41F';
      ctx.fillRect(498, curY, 598, 50);
      ctx.strokeStyle = '#171A15'; ctx.lineWidth = 4; ctx.strokeRect(498, curY, 598, 50);
      ctx.fillStyle = '#171A15';
      ctx.fillText('★ 同时参加第 1 期「O design」竞赛（金/黑/纸香蕉）', 516, curY + 34);
    }

    curY = 960;
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 46px "DotGothic16", "PingFang SC", sans-serif';
    curY = wrapText(ctx, `《${work.title}》`, 104, curY, W - 210, 56, 2);

    ctx.font = 'bold 25px "PingFang SC", sans-serif';
    ctx.fillStyle = '#383D34';
    ctx.fillText(`署名作者：${work.author}     ｜     期次：第 ${work.vol || 1} 期「O design」`, 104, curY + 18);
    ctx.fillText(`展期：2026.12 — 长期在线展出     ｜     核验编号：${certNo}`, 104, curY + 56);

    const boxY = curY + 84;
    ctx.fillStyle = '#EAE8DF';
    ctx.fillRect(104, boxY, W - 208, 160);
    ctx.strokeStyle = '#171A15'; ctx.lineWidth = 3; ctx.strokeRect(104, boxY, W - 208, 160);
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 21px "PingFang SC", sans-serif';
    ctx.fillText('作品说明', 128, boxY + 36);
    ctx.font = '23px "PingFang SC", sans-serif';
    ctx.fillStyle = '#2B3026';
    wrapText(ctx, work.story || '', 128, boxY + 74, W - 260, 32, 3);

    const sealImg = await loadImg('assets/sprites/cert_seal.png');
    if (sealImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sealImg, W - 292, H - 280, 170, 170);
    }
    ctx.fillStyle = '#171A15';
    ctx.font = 'bold 22px "PingFang SC", sans-serif';
    ctx.fillText(`核验入口：work.html?id=${work.id}`, 104, H - 178);
    ctx.font = '20px "PingFang SC", sans-serif';
    ctx.fillStyle = '#5A6054';
    ctx.fillText('本作品著作权归原作者本人所有，香蕉猴作社仅按授权作非商业展示与归档。', 104, H - 138);
    ctx.fillText('（公开参展证明不含作者私人联系邮箱）', 104, H - 104);

    saveCanvasPNG(canvas, `O-banana-参展证明-${certNo}.png`);
  }

  return { downloadReceipt, downloadExhibitCert };
})();
