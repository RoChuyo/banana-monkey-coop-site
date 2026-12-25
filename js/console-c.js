/* ==========================================================================
   BANANA MONKEY CO-OP · V17 8K-Supersampled Playdate Shell Controller
   Mounts V17 4K-supersampled VDI-24 plastic plates (assets/hw3/),
   45° mitered recessed bezel, flat stepped keycaps, spring CNC steel crank,
   pixel scrollbar synchronization, live BMCStore cartridge & A/B shortcuts.
   ========================================================================== */
window.BMCConsole = (function () {
  'use strict';

  let mounted = false;
  let currentActive = 'home';
  let currentIsHome = false;
  let formDirty = false;

  function setFormDirty(dirty) {
    formDirty = !!dirty;
  }
  function isFormDirty() {
    return formDirty;
  }

  function safeNavigate(url) {
    if (!formDirty) {
      window.location.href = url;
      return;
    }
    showUnsavedGuard(() => {
      formDirty = false;
      window.location.href = url;
    });
  }

  function showUnsavedGuard(onLeave) {
    if (document.getElementById('bmc-unsaved-guard')) return;
    const modal = document.createElement('div');
    modal.id = 'bmc-unsaved-guard';
    modal.className = 'bmc-guard-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="bmc-guard-box">
        <h3 style="margin:0 0 8px;font-family:var(--font-px-cjk);font-size:19px;">表单尚未提交，确定离开吗？</h3>
        <p style="margin:0 0 18px;font-size:13.5px;line-height:1.65;color:var(--lcd-ink-soft);font-weight:600;">
          你已经填写了内容或上传了图片，直接离开会丢失未保存的修改。
        </p>
        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" class="px-btn px-btn-yellow" id="guard-stay">继续填写</button>
          <button type="button" class="px-btn px-btn-dark" id="guard-leave">放弃内容并离开</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#guard-stay').addEventListener('click', close);
    modal.querySelector('#guard-leave').addEventListener('click', () => { close(); onLeave(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('#guard-stay').focus();
  }

  function renderBauhausMonkey(pose = 'cheer', { size = 76 } = {}) {
    const map = {
      cheer: 'assets/sprites/cert_monkey.png',
      dance: 'assets/home3/home_monkey.png',
      wave: 'assets/sprites/monkey_timeline.png',
      proud: 'assets/sprites/monkey_peek_hall.png',
      think: 'assets/sprites/monkey_avatar.png',
      banana: 'assets/game2/game_monkey.png',
    };
    const src = map[pose] || map.cheer;
    return `<img class="px-sprite" src="${src}" alt="香蕉猴" style="height:${size}px;width:auto;display:inline-block;vertical-align:middle;" draggable="false">`;
  }

  function refreshSlot() {
    const labelEl = document.getElementById('hw-slot-label');
    const btnEl = document.getElementById('hw-slot-btn');
    const ledEl = document.getElementById('hw-slot-led');
    if (!labelEl || !window.BMCStore) return;

    const m = window.BMCStore.getMember();
    if (m) {
      labelEl.textContent = `社员证 SLOT · ${m.coins}蕉币`;
      btnEl.href = 'card.html';
      if (currentActive === 'card' || currentActive === 'join' || currentActive === 'login') {
        ledEl?.classList.add('is-lit');
      }
    } else {
      labelEl.textContent = '社员证 SLOT · 未入社';
      btnEl.href = 'join.html';
      ledEl?.classList.remove('is-lit');
    }
  }

  function mountShell(opts = {}) {
    if (mounted) {
      refreshSlot();
      return;
    }
    const slotHost = document.getElementById('lcd-mount');
    if (!slotHost) return;
    mounted = true;

    const page = opts.active || document.body.dataset.page || 'home';
    const isHome = typeof opts.isHome === 'boolean' ? opts.isHome : page === 'home';
    currentActive = page;
    currentIsHome = isHome;
    if (isHome) document.body.classList.add('page-home');

    const contentFrag = document.createDocumentFragment();
    while (slotHost.firstChild) {
      contentFrag.appendChild(slotHost.firstChild);
    }

    const isHall = page === 'hall' || page === 'museum';
    const isAward = page === 'award';
    const isSubmit = page === 'submit' || page === 'register';
    const isRecent = page === 'winner' || page === 'past';
    const isCard = page === 'card' || page === 'join' || page === 'login';

    const shell = document.createElement('div');
    shell.className = 'pd-shell';
    shell.id = 'pd-shell';

    shell.innerHTML = `
      <!-- 1. V17 8K-SUPERSAMPLED TOP HOUSING PLATE (assets/hw3/hw_top.png) -->
      <header class="hw-top" aria-label="香蕉猴作社掌机顶部面板">
        <img class="hw-plate-img" src="assets/hw3/hw_top.png" alt="" draggable="false">
        <a class="hw-brand-link" href="index.html" title="返回香蕉猴作社首页" aria-label="香蕉猴作社 BANANA MONKEY CO-OP 首页"></a>
        <img class="hw-slot-led ${isCard ? 'is-lit' : ''}" id="hw-slot-led" src="assets/hw3/slot_led_glow.png" alt="" draggable="false">
        <a class="hw-slot-btn" id="hw-slot-btn" href="card.html" title="社员证与蕉币钱包">
          <span id="hw-slot-label">社员证 SLOT · 3蕉币</span>
        </a>
      </header>

      <!-- 2. MIDDLE STRETCHED ROW (V17 LEFT 45° RAIL · PIXEL LCD · RIGHT 45° RAIL + CNC CRANK) -->
      <div class="hw-mid">
        <aside class="hw-rail-left" aria-hidden="true"></aside>

        <main class="hw-lcd" id="hw-lcd">
          <div class="${isHome ? 'home-lcd-host' : 'lcd-inner'}" id="lcd-content"></div>
          ${isHome ? '' : `
            <div class="lcd-px-scrollbar" id="lcd-px-scrollbar" aria-hidden="true">
              <button type="button" class="lcd-px-sb-btn" id="sb-up" tabindex="-1">▲</button>
              <div class="lcd-px-sb-track" id="sb-track">
                <div class="lcd-px-sb-thumb" id="sb-thumb"></div>
              </div>
              <button type="button" class="lcd-px-sb-btn" id="sb-down" tabindex="-1">▼</button>
            </div>
          `}
        </main>

        <aside class="hw-rail-right" aria-label="右侧实体摇柄">
          <div class="hw-crank-sticky" id="hw-crank" title="上下拖动摇柄或滚轮浏览页面" role="slider" aria-label="掌机手摇柄" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
            <img class="hw-crank-cavity" src="assets/hw3/hw_crank_cavity_empty.png" alt="" draggable="false">
            <div class="hw-crank-arm-wrap" id="hw-crank-arm">
              <img class="hw-crank-arm-img" src="assets/hw3/hw_crank_arm.png" alt="" draggable="false">
            </div>
            <div class="hw-crank-hint">SCROLL ↕</div>
          </div>
        </aside>
      </div>

      <!-- 3. V17 8K-SUPERSAMPLED BOTTOM FLAT-KEYCAP DECK (assets/hw3/hw_bottom.png) -->
      <footer class="hw-bottom" aria-label="掌机底部实体功能按键栏">
        <img class="hw-plate-img" src="assets/hw3/hw_bottom.png" alt="" draggable="false">

        <a class="hw-dome-hot hw-dome-green ${isHall ? 'is-active' : ''}" href="hall.html" title="逛品种馆 · 看大家的作品" aria-label="逛品种馆">
          <img src="assets/hw3/btn_green_active.png" alt="" draggable="false">
        </a>
        <a class="hw-dome-hot hw-dome-yellow ${isAward ? 'is-active' : ''}" href="award.html" title="本期竞赛 · 第一届 O design" aria-label="本期竞赛">
          <img src="assets/hw3/btn_yellow_active.png" alt="" draggable="false">
        </a>
        <a class="hw-dome-hot hw-dome-orange ${isSubmit ? 'is-active' : ''}" href="submit.html" title="提交作品（仅展出或同时参赛）" aria-label="提交作品">
          <img src="assets/hw3/btn_orange_active.png" alt="" draggable="false">
        </a>
        <a class="hw-dome-hot hw-dome-charcoal ${isRecent ? 'is-active' : ''}" href="winner.html" title="往期获奖与证书归档" aria-label="往期获奖">
          <img src="assets/hw3/btn_charcoal_active.png" alt="" draggable="false">
        </a>

        <button type="button" class="hw-ab-hot hw-ab-a" id="hw-btn-a" title="A 键：确认（全站统一）" aria-label="A 键：确认"></button>
        <button type="button" class="hw-ab-hot hw-ab-b" id="hw-btn-b" title="B 键：返回（弹层内关闭弹层，普通页返回首页）" aria-label="B 键：返回"></button>
        <button type="button" class="hw-ab-tag hw-ab-tag-a" id="hw-tag-a" tabindex="-1">A 确认</button>
        <button type="button" class="hw-ab-tag hw-ab-tag-b" id="hw-tag-b" tabindex="-1">B 返回</button>

        <div class="hw-legal-strip">
          <a href="author.html">查回执/进度</a>
          <span>·</span>
          <a href="admin.html">审核台</a>
          <span>·</span>
          <a href="museum.html">平台介绍</a>
          <span>·</span>
          <a href="legal.html">条款</a>
        </div>
      </footer>

      <!-- Responsive Touch Navigation Dock (Mobile <= 680px only!) -->
      <nav class="hw-mobile-dock" aria-label="移动端快捷导航">
        <a href="hall.html" class="${isHall ? 'is-active' : ''}">逛展馆</a>
        <a href="award.html" class="${isAward ? 'is-active' : ''}">竞赛</a>
        <a href="submit.html" class="${isSubmit ? 'is-active' : ''}">提交作品</a>
        <a href="card.html" class="${isCard ? 'is-active' : ''}">社员证</a>
        <button type="button" class="mob-ab" id="mob-btn-b" aria-label="B 返回">B返回</button>
      </nav>
    `;

    slotHost.replaceWith(shell);
    document.getElementById('lcd-content').appendChild(contentFrag);

    refreshSlot();
    window.addEventListener('bmc:member-changed', refreshSlot);
    bindCrankPhysics();
    bindPixelScrollbar();
    bindHardwareButtons();
  }

  function bindCrankPhysics() {
    const crankEl = document.getElementById('hw-crank');
    const armEl = document.getElementById('hw-crank-arm');
    if (!crankEl || !armEl || !window.BMCMotion) return;

    const angleSpring = new window.BMCMotion.Spring({ value: 0, stiffness: 165, damping: 16, precision: 0.05 });
    let lastScrollY = window.scrollY;
    let dragging = false;
    let dragLastY = 0;
    let targetAngle = 0;

    function applyAngle(a) {
      const rad = (a * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      const scaleY = 0.56 + 0.44 * Math.abs(cosA);
      const shiftY = sinA * 18;
      const rotZ = sinA * 10 + (dragging ? -3 : 0);
      armEl.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0) rotate(${rotZ.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
    }

    window.addEventListener('scroll', () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      if (!dragging && Math.abs(dy) > 0.1) {
        targetAngle += dy * 0.42;
        angleSpring.setTarget(targetAngle, applyAngle);
      }
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      crankEl.setAttribute('aria-valuenow', String(Math.round((window.scrollY / maxScroll) * 100)));
    }, { passive: true });

    crankEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      dragLastY = e.clientY;
      crankEl.setPointerCapture(e.pointerId);
    });
    crankEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dy = e.clientY - dragLastY;
      dragLastY = e.clientY;
      targetAngle += dy * 1.45;
      angleSpring.setTarget(targetAngle, applyAngle);
      if (currentIsHome) {
        window.dispatchEvent(new CustomEvent('bmc:crank-turn', { detail: { delta: dy } }));
      } else {
        window.scrollBy({ top: dy * 3.1, behavior: 'auto' });
      }
    });
    const endDrag = () => { dragging = false; };
    crankEl.addEventListener('pointerup', endDrag);
    crankEl.addEventListener('pointercancel', endDrag);

    crankEl.addEventListener('click', () => {
      if (currentIsHome) {
        targetAngle += 180;
        angleSpring.setTarget(targetAngle, applyAngle);
        window.dispatchEvent(new CustomEvent('bmc:crank-turn', { detail: { delta: 42 } }));
      }
    });
  }

  function bindPixelScrollbar() {
    const track = document.getElementById('sb-track');
    const thumb = document.getElementById('sb-thumb');
    const upBtn = document.getElementById('sb-up');
    const dnBtn = document.getElementById('sb-down');
    if (!track || !thumb) return;

    function syncThumb() {
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      const trackH = track.clientHeight;
      if (docH <= winH + 4 || trackH < 40) {
        thumb.style.height = Math.max(28, trackH - 4) + 'px';
        thumb.style.top = '2px';
        return;
      }
      const ratio = winH / docH;
      const thumbH = Math.max(36, Math.min(trackH - 8, Math.round(trackH * ratio)));
      const maxTop = trackH - thumbH - 2;
      const progress = Math.max(0, Math.min(1, window.scrollY / (docH - winH)));
      thumb.style.height = thumbH + 'px';
      thumb.style.top = Math.round(1 + progress * maxTop) + 'px';
    }
    syncThumb();
    window.addEventListener('scroll', syncThumb, { passive: true });
    window.addEventListener('resize', syncThumb, { passive: true });
    setTimeout(syncThumb, 120);
    setTimeout(syncThumb, 550);

    upBtn?.addEventListener('click', () => window.BMCMotion?.springScrollTo(Math.max(0, window.scrollY - 380)));
    dnBtn?.addEventListener('click', () => window.BMCMotion?.springScrollTo(window.scrollY + 380));
    track.addEventListener('click', (e) => {
      if (e.target === thumb) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.BMCMotion?.springScrollTo(ratio * maxY);
    });
  }

  function bindHardwareButtons() {
    const btnA = document.getElementById('hw-btn-a');
    const btnB = document.getElementById('hw-btn-b');
    const tagA = document.getElementById('hw-tag-a');
    const tagB = document.getElementById('hw-tag-b');
    const mobB = document.getElementById('mob-btn-b');

    // UNIFORM ACROSS ALL 17 PAGES (Per Handoff Doc Section 06):
    // A = 确认 (Confirms open guard / active modal / focused control / page primary confirm)
    // B = 返回 (Closes open guard/modal/overlay first; on normal subpages returns to Homepage index.html!)
    function fireA() {
      btnA?.classList.add('is-pressed');
      setTimeout(() => btnA?.classList.remove('is-pressed'), 160);
      const guard = document.getElementById('bmc-unsaved-guard');
      if (guard) {
        guard.querySelector('#guard-stay')?.click();
        return;
      }
      const ev = new CustomEvent('bmc:btn-a', { cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) return;
      const focused = document.activeElement;
      if (focused && focused !== btnA && focused !== tagA && (focused.tagName === 'BUTTON' || focused.tagName === 'A')) {
        focused.click();
        return;
      }
      const confirmBtn = document.querySelector('[data-a-confirm]') || document.querySelector('button[type="submit"]');
      if (confirmBtn && !confirmBtn.disabled && confirmBtn.offsetParent !== null) {
        confirmBtn.click();
        return;
      }
      if (currentIsHome) {
        window.dispatchEvent(new CustomEvent('bmc:home-cheer'));
        window.BMCMotion?.showToast('A 键（确认）：点击左侧逛展馆，右侧投稿参赛，或点小猴跳舞 ♪');
      } else {
        window.BMCMotion?.showToast('A 键（确认）：可用 Tab 选择按钮后按 A 确认');
      }
    }

    function fireB() {
      btnB?.classList.add('is-pressed');
      setTimeout(() => btnB?.classList.remove('is-pressed'), 160);
      const guard = document.getElementById('bmc-unsaved-guard');
      if (guard) {
        guard.remove();
        return;
      }
      const ev = new CustomEvent('bmc:btn-b', { cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) return;
      if (currentIsHome) {
        window.BMCMotion?.showToast('B 键（返回）：已在主页');
        return;
      }
      safeNavigate('index.html');
    }

    btnA?.addEventListener('click', fireA);
    tagA?.addEventListener('click', fireA);
    btnB?.addEventListener('click', fireB);
    tagB?.addEventListener('click', fireB);
    mobB?.addEventListener('click', fireB);

    // Intercept internal page navigation links cleanly when form has unsaved edits!
    document.addEventListener('click', (e) => {
      if (!formDirty) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
      e.preventDefault();
      safeNavigate(href);
    });

    window.addEventListener('beforeunload', (e) => {
      if (!formDirty) return;
      e.preventDefault();
      e.returnValue = '';
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'Escape') {
        fireB();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!mounted && document.getElementById('lcd-mount')) mountShell();
    });
  }

  return {
    init: mountShell,
    refreshSlot,
    renderBauhausMonkey,
    setFormDirty,
    isFormDirty,
    safeNavigate,
  };
})();
