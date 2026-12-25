/* ==========================================================================
   Unified Single Submission Form Controller (Per Handoff Section 04 & 06)
   - Upload 1–5 real HD photos: add, delete, drag-reorder, pick cover
   - Monkey binder-clip animation when setting/uploading cover!
   - Per-image error + single-slot retry (never wipes other photos/text!)
   - Default = Exhibit ONLY (award checkbox UNCHECKED by default!)
   - Checking award reveals theme-response field without clearing any input
   - Unchecked mandatory Statement & Authorization (never pre-checked!)
   - Real submit -> Slam stamp animation on Submission Receipt (NOT Exhibit Cert!)
   ========================================================================== */

window.initWorkForm = function () {
  window.BMCConsole.init({ active: 'submit', isHome: false });

  const MAX_PHOTOS = 5;
  const MAX_SIZE_BYTES = 10 * 1024 * 1024;

  const gateEl = document.getElementById('member-gate');
  const formWrapEl = document.getElementById('form-workspace');
  const receiptEl = document.getElementById('result-cert-area');
  const previewFrame = document.getElementById('upload-preview-frame');
  const previewImg = document.getElementById('upload-preview-img');
  const emptyPrompt = document.getElementById('upload-empty-prompt');
  const fileNameEl = document.getElementById('upload-filename');
  const photoCountEl = document.getElementById('upload-count-badge');
  const thumbTrayEl = document.getElementById('upload-thumb-tray');
  const errBoxEl = document.getElementById('upload-error-box');
  const dropzoneEl = document.getElementById('upload-dropzone');
  const fileInput = document.getElementById('work-file');
  const retryInput = document.getElementById('work-file-retry');

  const titleInput = document.getElementById('f-title');
  const storyInput = document.getElementById('f-story');
  const materialInput = document.getElementById('f-material');
  const authorInput = document.getElementById('f-author');
  const emailInput = document.getElementById('f-email');
  const emailHintEl = document.getElementById('f-email-hint');
  const awardCheck = document.getElementById('f-agree-award');
  const awardWrapEl = document.getElementById('award-entry-wrap');
  const themeBoxEl = document.getElementById('theme-note-box');
  const themeInput = document.getElementById('f-theme-note');
  const disclaimerCheck = document.getElementById('f-agree-disclaimer');
  const submitBtn = document.getElementById('btn-work-submit');
  const formErrEl = document.getElementById('form-submit-error');

  // Start CLEAN with 0 uploaded photos (Sample images NEVER masquerade as real uploads!)
  // Each slot: { id, src, name, status: 'ok' | 'error', errorReason?: string, isDemo?: boolean }
  let photos = [];
  let activeIdx = 0;
  let dragFromIdx = null;
  let retryTargetIdx = null;

  function markDirty() {
    window.BMCConsole.setFormDirty(true);
  }

  function syncMemberGate() {
    const m = window.BMCStore.getMember();
    if (!m) {
      if (gateEl) gateEl.style.display = 'flex';
    } else {
      if (gateEl) gateEl.style.display = 'none';
      if (authorInput && !authorInput.value) authorInput.value = m.name;
      if (emailInput && !emailInput.value) {
        if (m.contact) {
          emailInput.value = m.contact;
          if (emailHintEl) emailHintEl.textContent = '已从你的社员资料自动带入（仅审核反馈与发证通知用，绝不公开）。';
        } else if (emailHintEl) {
          emailHintEl.textContent = '你的社员资料暂未留联系邮箱，请在此补填（绝不显示在展签与公开证书上）。';
        }
      }
    }
  }
  syncMemberGate();

  document.getElementById('btn-quick-demo-member')?.addEventListener('click', () => {
    window.BMCStore.quickDemoJoin();
    window.BMCMotion.showToast('已以演示社员「芭娜娜」快速入社');
    syncMemberGate();
  });

  // Sync Contest Open/Closed State + Exhibit/Award Toggle (Default = Exhibit ONLY!)
  const contestCfg = window.BMCStore.getContestConfig();
  const contestOpen = contestCfg.status === 'open';
  if (!contestOpen && awardCheck) {
    awardCheck.checked = false;
    awardCheck.disabled = true;
    const notice = document.getElementById('contest-closed-note');
    if (notice) {
      notice.hidden = false;
      notice.textContent = contestCfg.status === 'upcoming'
        ? '提示：本期竞赛尚未开放，目前仅支持「提交展出」。'
        : '提示：本期投稿已截止，目前仅支持提交到品种馆「仅展出」，无法报名本期比赛。';
    }
  }

  function syncAwardToggle(animate = false) {
    const checked = !!(awardCheck && awardCheck.checked && contestOpen);
    if (themeBoxEl) {
      themeBoxEl.hidden = !checked;
      if (checked && animate && !window.BMCMotion.prefersReduced()) {
        themeBoxEl.animate(
          [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 280, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)' }
        );
      }
    }
    if (awardWrapEl) awardWrapEl.classList.toggle('is-award-on', checked);
    if (submitBtn) {
      submitBtn.textContent = checked ? '▶ 提交展出并参赛' : '▶ 提交展出';
    }
  }
  awardCheck?.addEventListener('change', () => {
    markDirty();
    syncAwardToggle(true);
  });
  syncAwardToggle(false);

  // Track unsaved edits on any text field
  [titleInput, storyInput, materialInput, authorInput, emailInput, themeInput].forEach((el) => {
    el?.addEventListener('input', markDirty);
  });

  // ---------- MULTI-PHOTO RENDER, DRAG-REORDER & SINGLE-SLOT RETRY ----------
  function renderPhotos() {
    const okPhotos = photos.filter((p) => p.status === 'ok');
    if (photoCountEl) {
      photoCountEl.textContent = `作品图片 · ${okPhotos.length} / ${MAX_PHOTOS} 张（第 1 张为封面）`;
    }

    if (photos.length === 0) {
      if (previewImg) { previewImg.hidden = true; previewImg.src = ''; }
      if (emptyPrompt) emptyPrompt.hidden = false;
      if (fileNameEl) fileNameEl.textContent = '尚未上传图片（至少上传 1 张，最多 5 张）';
    } else {
      activeIdx = Math.max(0, Math.min(activeIdx, photos.length - 1));
      const cur = photos[activeIdx];
      if (cur.status === 'ok') {
        if (previewImg) { previewImg.hidden = false; previewImg.src = cur.src; }
        if (emptyPrompt) emptyPrompt.hidden = true;
        if (fileNameEl) {
          fileNameEl.textContent = `${cur.name}${activeIdx === 0 ? ' · ★ 封面主图' : ` · 细节图 #${activeIdx + 1}`}`;
        }
      } else {
        if (previewImg) previewImg.hidden = true;
        if (emptyPrompt) emptyPrompt.hidden = false;
        if (fileNameEl) fileNameEl.textContent = `第 ${activeIdx + 1} 张图上传失败，请重传`;
      }
    }

    // Per-image exact error banner with single-image retry button!
    const failedEntries = photos.map((p, idx) => ({ p, idx })).filter((x) => x.p.status === 'error');
    if (errBoxEl) {
      if (failedEntries.length > 0) {
        errBoxEl.hidden = false;
        errBoxEl.innerHTML = failedEntries.map(({ p, idx }) => `
          <div class="upload-err-row">
            <span>⚠ 第 ${idx + 1} 张图上传失败（${p.errorReason}），请重新上传这张图。</span>
            <button type="button" class="px-btn px-btn-sm px-btn-yellow btn-retry-slot" data-retry="${idx}">↻ 重传第 ${idx + 1} 张</button>
          </div>
        `).join('');
        errBoxEl.querySelectorAll('.btn-retry-slot').forEach((btn) => {
          btn.addEventListener('click', () => {
            retryTargetIdx = Number(btn.dataset.retry);
            retryInput?.click();
          });
        });
      } else {
        errBoxEl.hidden = true;
        errBoxEl.innerHTML = '';
      }
    }

    if (!thumbTrayEl) return;
    const thumbsHtml = photos.map((p, idx) => {
      if (p.status === 'error') {
        return `
          <div class="upload-thumb is-error" data-idx="${idx}">
            <div class="upload-thumb-err-body">
              <strong>第 ${idx + 1} 张失败</strong>
              <button type="button" class="px-btn px-btn-sm px-btn-yellow" data-retry-card="${idx}">重传</button>
            </div>
            <button type="button" class="upload-thumb-del" data-del="${idx}" title="移除失败项">✕</button>
          </div>
        `;
      }
      return `
        <div class="upload-thumb ${idx === activeIdx ? 'is-active' : ''} ${idx === 0 ? 'is-cover-slot' : ''}"
             data-idx="${idx}" draggable="true" title="拖动可调整顺序，点击查看大图">
          <img class="hd-photo" src="${p.src}" alt="作品图 ${idx + 1}" />
          ${idx === 0
            ? '<span class="upload-thumb-cover">★ 封面</span>'
            : `<button type="button" class="upload-thumb-pin" data-pin="${idx}" title="设为封面">设封面</button>`}
          ${p.isDemo ? '<span class="upload-thumb-demo">测试图</span>' : ''}
          <button type="button" class="upload-thumb-del" data-del="${idx}" title="删除这张图">✕</button>
          <div class="upload-thumb-order">
            ${idx > 0 ? `<button type="button" data-move="${idx}" data-dir="-1" title="左移一位">◀</button>` : ''}
            ${idx < photos.length - 1 ? `<button type="button" data-move="${idx}" data-dir="1" title="右移一位">▶</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const addSlot = photos.length < MAX_PHOTOS
      ? `<label for="work-file" class="upload-thumb-add" title="添加高清作品图（支持多选，最多 ${MAX_PHOTOS} 张）">
           <span>＋</span>
           <small>添加图片 (${photos.length}/${MAX_PHOTOS})</small>
         </label>`
      : '';

    thumbTrayEl.innerHTML = thumbsHtml + addSlot;

    // Bind preview click, drag-and-drop reorder, cover pin, delete, move, retry!
    thumbTrayEl.querySelectorAll('.upload-thumb').forEach((el) => {
      const idx = Number(el.dataset.idx);
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        activeIdx = idx;
        renderPhotos();
      });
      el.addEventListener('dragstart', (e) => {
        dragFromIdx = idx;
        el.classList.add('is-dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      el.addEventListener('dragend', () => {
        dragFromIdx = null;
        el.classList.remove('is-dragging');
        thumbTrayEl.querySelectorAll('.is-drag-over').forEach((n) => n.classList.remove('is-drag-over'));
      });
      el.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (dragFromIdx !== null && dragFromIdx !== idx) el.classList.add('is-drag-over');
      });
      el.addEventListener('dragleave', () => el.classList.remove('is-drag-over'));
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('is-drag-over');
        if (dragFromIdx === null || dragFromIdx === idx) return;
        const [moved] = photos.splice(dragFromIdx, 1);
        photos.splice(idx, 0, moved);
        activeIdx = idx;
        markDirty();
        renderPhotos();
        if (idx === 0) window.BMCMotion.clipCoverPhoto(previewFrame);
        window.BMCMotion.showToast(idx === 0 ? '已拖至第 1 位并夹住设为封面！' : `已调整图片顺序至第 ${idx + 1} 位`);
      });
    });

    thumbTrayEl.querySelectorAll('[data-pin]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.pin);
        const [picked] = photos.splice(idx, 1);
        photos.unshift(picked);
        activeIdx = 0;
        markDirty();
        renderPhotos();
        window.BMCMotion.clipCoverPhoto(previewFrame);
        window.BMCMotion.showToast('已设为封面主图！');
      });
    });

    thumbTrayEl.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.move);
        const dir = Number(btn.dataset.dir);
        const target = idx + dir;
        if (target < 0 || target >= photos.length) return;
        const tmp = photos[idx];
        photos[idx] = photos[target];
        photos[target] = tmp;
        activeIdx = target;
        markDirty();
        renderPhotos();
        if (target === 0) window.BMCMotion.clipCoverPhoto(previewFrame);
      });
    });

    thumbTrayEl.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.del);
        photos.splice(idx, 1);
        if (activeIdx >= photos.length) activeIdx = Math.max(0, photos.length - 1);
        markDirty();
        renderPhotos();
      });
    });

    thumbTrayEl.querySelectorAll('[data-retry-card]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        retryTargetIdx = Number(btn.dataset.retryCard);
        retryInput?.click();
      });
    });
  }

  function handleIncomingFiles(fileList, replaceIdx = null) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    markDirty();

    if (replaceIdx !== null && photos[replaceIdx]) {
      const file = files[0];
      loadOneFileIntoSlot(file, replaceIdx);
      return;
    }

    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      window.BMCMotion.showToast(`最多上传 ${MAX_PHOTOS} 张图片，可先删除多余图片再上传`);
      return;
    }
    const chosen = files.slice(0, room);
    if (files.length > room) {
      window.BMCMotion.showToast(`单件作品最多 ${MAX_PHOTOS} 张图，已为你选取前 ${room} 张`);
    }
    chosen.forEach((file) => {
      const slotIdx = photos.length;
      photos.push({ id: `ph-${Date.now()}-${slotIdx}`, src: '', name: file.name, status: 'loading' });
      loadOneFileIntoSlot(file, slotIdx);
    });
  }

  function loadOneFileIntoSlot(file, slotIdx) {
    const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
    if (!isImg) {
      photos[slotIdx] = { id: `ph-${Date.now()}-${slotIdx}`, src: '', name: file.name, status: 'error', errorReason: '文件不是支持的图片格式' };
      renderPhotos();
      window.BMCMotion.showToast(`第 ${slotIdx + 1} 张图上传失败（格式不支持），请重新上传这张图`);
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      photos[slotIdx] = { id: `ph-${Date.now()}-${slotIdx}`, src: '', name: file.name, status: 'error', errorReason: '超过 10MB 大小上限' };
      renderPhotos();
      window.BMCMotion.showToast(`第 ${slotIdx + 1} 张图上传失败（超过 10MB），请重新上传这张图`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const wasEmpty = photos.filter((p) => p.status === 'ok').length === 0;
      photos[slotIdx] = {
        id: `ph-${Date.now()}-${slotIdx}`,
        src: reader.result,
        name: `${file.name} (${(file.size / 1024 / 1024).toFixed(1)}MB)`,
        status: 'ok',
        isDemo: false,
      };
      activeIdx = slotIdx;
      renderPhotos();
      if (wasEmpty || slotIdx === 0) window.BMCMotion.clipCoverPhoto(previewFrame);
    };
    reader.onerror = () => {
      photos[slotIdx] = { id: `ph-${Date.now()}-${slotIdx}`, src: '', name: file.name, status: 'error', errorReason: '读取文件失败' };
      renderPhotos();
      window.BMCMotion.showToast(`第 ${slotIdx + 1} 张图上传失败，请重新上传这张图`);
    };
    reader.readAsDataURL(file);
  }

  fileInput?.addEventListener('change', () => {
    handleIncomingFiles(fileInput.files, null);
    fileInput.value = '';
  });
  retryInput?.addEventListener('change', () => {
    if (retryTargetIdx !== null) {
      handleIncomingFiles(retryInput.files, retryTargetIdx);
      retryTargetIdx = null;
    }
    retryInput.value = '';
  });

  // File drag-and-drop onto dropzone
  dropzoneEl?.addEventListener('dragover', (e) => {
    if (dragFromIdx !== null) return;
    e.preventDefault();
    dropzoneEl.classList.add('is-file-over');
  });
  dropzoneEl?.addEventListener('dragleave', () => dropzoneEl.classList.remove('is-file-over'));
  dropzoneEl?.addEventListener('drop', (e) => {
    if (dragFromIdx !== null) return;
    e.preventDefault();
    dropzoneEl.classList.remove('is-file-over');
    if (e.dataTransfer?.files?.length) handleIncomingFiles(e.dataTransfer.files, null);
  });

  // Explicit Demo Helper (clearly marked as test images, never silently pre-filled!)
  document.getElementById('btn-fill-demo-photos')?.addEventListener('click', () => {
    const samples = [
      { src: 'assets/photos/02_lamp.jpg', name: '演示图_圆环台灯.jpg' },
      { src: 'assets/photos/01_chair.jpg', name: '演示图_纸板单椅.jpg' },
      { src: 'assets/photos/04_poster.jpg', name: '演示图_网格海报.jpg' },
    ];
    let added = 0;
    for (const s of samples) {
      if (photos.length >= MAX_PHOTOS) break;
      if (!photos.some((p) => p.src === s.src)) {
        photos.push({ id: `demo-${Date.now()}-${added}`, src: s.src, name: s.name, status: 'ok', isDemo: true });
        added++;
      }
    }
    activeIdx = 0;
    markDirty();
    renderPhotos();
    window.BMCMotion.clipCoverPhoto(previewFrame);
    window.BMCMotion.showToast(`已填入 ${added} 张演示测试图（可拖动排序或删除并换成你的真实作品图）`);
  });

  renderPhotos();

  // ---------- REAL VALIDATION & SUBMISSION RECEIPT WITH MONKEY STAMP ----------
  function showFormError(msg) {
    if (formErrEl) {
      formErrEl.hidden = false;
      formErrEl.textContent = `⚠ ${msg}`;
    }
    window.BMCMotion.showToast(msg, 3200);
  }

  const form = document.getElementById('work-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (formErrEl) formErrEl.hidden = true;

    const failedIdx = photos.findIndex((p) => p.status === 'error');
    if (failedIdx >= 0) {
      showFormError(`第 ${failedIdx + 1} 张图上传失败，请重新上传或移除后再提交`);
      return;
    }
    const validPhotos = photos.filter((p) => p.status === 'ok');
    if (validPhotos.length === 0) {
      showFormError('请至少上传 1 张真实作品图片（最多 5 张），示例说明不会替代作品图片');
      return;
    }

    const title = titleInput.value.trim();
    const story = storyInput.value.trim();
    const material = materialInput ? materialInput.value.trim() : '';
    const author = authorInput.value.trim();
    const email = emailInput.value.trim();
    const wantAward = !!(awardCheck && awardCheck.checked && contestOpen);
    const themeNote = themeInput ? themeInput.value.trim() : '';

    if (!title) { showFormError('请填写作品名称'); titleInput.focus(); return; }
    if (!story) { showFormError('请填写创作说明'); storyInput.focus(); return; }
    if (!author) { showFormError('请填写公开署名'); authorInput.focus(); return; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError('请填写有效的联系邮箱（用于接收审核进度与回执查询，绝不公开）');
      emailInput.focus();
      return;
    }
    if (wantAward && !themeNote) {
      showFormError('你勾选了「同时参加本期比赛」，请写一句对本期赛题「O design」的理解');
      themeInput?.focus();
      return;
    }
    if (!disclaimerCheck?.checked) {
      showFormError('请先阅读并勾选作品声明与展出授权（未勾选不得提交）');
      disclaimerCheck?.focus();
      return;
    }

    let member = window.BMCStore.getMember();
    if (!member) {
      member = window.BMCStore.joinMember({ name: author, password: 'demo', contact: email, pose: 'cheer' });
      syncMemberGate();
    } else if (!member.contact) {
      window.BMCStore.updateMemberContact(email);
    }

    const saved = window.BMCStore.addUserWork({
      title,
      story,
      material,
      author,
      email,
      awardEntry: wantAward,
      themeNote,
      photo: validPhotos[0].src,
      photos: validPhotos.map((p) => p.src),
      disclaimerAccepted: true,
    });

    // Clear unsaved guard ONLY after real save succeeds!
    window.BMCConsole.setFormDirty(false);
    formWrapEl.style.display = 'none';
    receiptEl.style.display = 'block';

    receiptEl.innerHTML = `
      <div style="text-align:center;margin-bottom:20px;">
        <img class="px-sprite" src="assets/sprites/cert_monkey.png" alt="收件确认猴" style="height:78px;margin-bottom:6px;">
        <h2 style="margin:0 0 6px;font-size:25px;font-weight:900;">已收到作品！请保存你的投稿回执</h2>
        <p style="margin:0;color:var(--lcd-ink-soft);font-size:14px;font-weight:700;">
          已收到作品。请保存回执，用它查看进度。作品审核通过并实际展出后，可凭回执下载「参展证明」。
        </p>
      </div>

      <!-- Tier 1: SUBMISSION RECEIPT (Explicitly distinguished from Exhibition Certificate!) -->
      <article class="cert-frame" id="receipt-card-frame" style="max-width:740px;margin:0 auto;background:#F2F0E8;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;padding-bottom:12px;border-bottom:2.5px solid var(--lcd-ink);">
          <div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="px-pill px-pill-dark">投稿回执 · ${saved.receiptNo}</span>
              <span class="px-pill ${saved.awardEntry ? 'px-pill-yellow' : ''}">
                ${saved.awardEntry ? '展出并参赛（第一届 O design）' : '仅展出（不参与评奖）'}
              </span>
              <span class="px-pill">⏳ 待验证与审核（尚未上展）</span>
            </div>
            <h3 style="margin:4px 0 4px;font-size:21px;font-weight:900;">《${saved.title}》</h3>
            <div style="font-size:13px;color:var(--lcd-muted);font-weight:700;">
              署名：${saved.author} &nbsp;·&nbsp; 提交时间：${saved.submittedDate} &nbsp;·&nbsp; 图片：共 ${saved.photos.length} 张
            </div>
          </div>
          <div class="cert-stamp" id="receipt-slam-stamp">已收件<br/>待审核</div>
        </div>

        <div style="display:grid;grid-template-columns:minmax(200px,42%) 1fr;gap:18px;margin-top:16px;align-items:start;" class="cert-preview-split">
          <div>
            <div class="hd-photo-frame">
              <span class="hd-photo-tag">封面 · 共 ${saved.photos.length} 张</span>
              <img class="hd-photo" src="${saved.photo}" alt="${saved.title}" />
            </div>
          </div>
          <div style="font-size:13.5px;line-height:1.7;color:var(--lcd-ink-soft);">
            <div><strong>当前进度：</strong>已收件（等待邮箱确认与管理员审核，回执不代表已展出）</div>
            <div><strong>查询方式：</strong>凭回执编号 <code>${saved.receiptNo}</code> 前往「查回执 / 进度」查看、补件或撤稿</div>
            ${saved.themeNote ? `<div><strong>赛题理解：</strong>${saved.themeNote}</div>` : ''}
            <p style="margin:10px 0 0;padding:10px 12px;background:#EAE8DF;border:2px solid var(--lcd-ink);color:var(--lcd-ink);">${saved.story}</p>
          </div>
        </div>
      </article>

      <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:22px;">
        <button type="button" class="px-btn px-btn-yellow px-btn-lg" id="btn-dl-receipt-png" data-a-confirm>💾 保存投稿回执 (PNG)</button>
        <a class="px-btn px-btn-dark px-btn-lg" href="author.html?receipt=${encodeURIComponent(saved.receiptNo)}">🔍 凭回执查看审核进度 →</a>
        <a class="px-btn px-btn-lg" href="verify.html?work=${encodeURIComponent(saved.id)}">✉ 验证联系邮箱</a>
      </div>
      <div style="text-align:center;margin-top:12px;font-size:13px;font-weight:700;">
        <button type="button" id="btn-submit-another" style="border:0;background:none;text-decoration:underline;font-weight:800;color:var(--lcd-ink);">继续提交另一件作品</button>
      </div>
    `;

    window.BMCMotion.springScrollTo(0);
    setTimeout(() => {
      window.BMCMotion.slamReceiptStamp(
        document.getElementById('receipt-slam-stamp'),
        document.getElementById('receipt-card-frame')
      );
    }, 180);

    document.getElementById('btn-dl-receipt-png')?.addEventListener('click', () => {
      window.BMCCert?.downloadReceipt(saved);
    });
    document.getElementById('btn-submit-another')?.addEventListener('click', () => {
      form.reset();
      photos = [];
      activeIdx = 0;
      if (awardCheck) awardCheck.checked = false;
      syncAwardToggle(false);
      syncMemberGate();
      renderPhotos();
      receiptEl.style.display = 'none';
      formWrapEl.style.display = 'grid';
    });
  });
};
