/* ==========================================================================
   BANANA MONKEY CO-OP · Faithful V9 Homepage + V7 Fullscreen Pixel Game Engine
   Real 2nd-order spring dance physics, hover-lit archways, swinging pixel
   bananas, parabolic gravity drops, leaping monkey catch & live dex/coin HUD.
   ========================================================================== */
(function () {
  'use strict';

  const VARIETIES = [
    { key: 'classic', name: '经典黄蕉', full: '经典黄皮蕉', left: 32.50, img: 'assets/game2/banana_0.png', note: '超市最常见的卡文迪许，但合作社里它只是起点。' },
    { key: 'red',     name: '短胖红蕉', full: '短胖红皮蕉', left: 38.33, img: 'assets/game2/banana_1.png', note: '自带莓果甜香的红皮胖蕉，天生拒绝标准身材。' },
    { key: 'seeded',  name: '带籽野蕉', full: '带籽野生蕉', left: 44.17, img: 'assets/game2/banana_2.png', note: '保留黑色硬籽的野生祖先，像未打磨的原始原型。' },
    { key: 'green',   name: '修长青蕉', full: '修长青皮蕉', left: 50.10, img: 'assets/game2/banana_3.png', note: '还没熟透的大蕉，煮熟、油炸比生吃更精彩。' },
    { key: 'purple',  name: '迷你紫蕉', full: '迷你紫皮蕉', left: 55.52, img: 'assets/game2/banana_4.png', note: '袖珍叛逆色，越稀奇越应该被收录进品种馆。' },
    { key: 'gold',    name: '闪耀金蕉', full: '闪耀大金蕉', left: 61.25, img: 'assets/game2/banana_5.png', note: '第一届「O design」金香蕉奖的灵感原型！' },
  ];

  function initHomepage() {
    window.BMCConsole.init({ active: 'home', isHome: true });

    initDoorwayIllumination();
    initHomepageMonkeyDance();
    initFullscreenPixelGame();
  }

  // ---------- 1. Left & Right Doorway Banana-Yellow Hover Illumination ----------
  function initDoorwayIllumination() {
    const pLeft = document.getElementById('portal-hall');
    const pRight = document.getElementById('portal-award');
    if (!pLeft || !pRight) return;

    // Default initial state matches v9_00_home_hd.png: right 香蕉设计奖 doorway illuminated!
    pRight.classList.add('is-lit');

    pLeft.addEventListener('pointerenter', () => {
      pLeft.classList.add('is-lit');
      pRight.classList.remove('is-lit');
    });
    pLeft.addEventListener('pointerleave', () => {
      pLeft.classList.remove('is-lit');
      pRight.classList.add('is-lit');
    });
    pRight.addEventListener('pointerenter', () => {
      pRight.classList.add('is-lit');
      pLeft.classList.remove('is-lit');
    });
  }

  // ---------- 2. Non-Linear 2-Frame Spring Left-Right Monkey Dance (Click or Crank!) ----------
  function initHomepageMonkeyDance() {
    const monkeyBtn = document.getElementById('home-monkey-btn');
    const imgA = document.getElementById('home-monkey-a');
    const imgB = document.getElementById('home-monkey-b');
    const shadowEl = document.getElementById('home-monkey-shadow');
    const danceHit = document.getElementById('home-dance-hit');
    const lcdHost = document.querySelector('.home-lcd-host');
    if (!monkeyBtn || !window.BMCMotion) return;

    const swaySpring   = new window.BMCMotion.Spring({ value: 0, stiffness: 175, damping: 11.5, precision: 0.03 });
    const hopSpring    = new window.BMCMotion.Spring({ value: 0, stiffness: 280, damping: 15.5, precision: 0.03 });
    const squashSpring = new window.BMCMotion.Spring({ value: 0, stiffness: 320, damping: 13.0, precision: 0.002 });

    let sway = 0, hop = 0, squash = 0;
    let danceBeatsLeft = 0;
    let beatDir = 1;
    let poseFlip = false;
    let beatTimer = null;
    let isDancing = false;
    let idleStart = performance.now();

    function setPose(flipped) {
      poseFlip = flipped;
      if (imgA && imgB) {
        imgA.classList.toggle('is-shown', !flipped);
        imgB.classList.toggle('is-shown', flipped);
      }
    }

    function applyTransform(idleBob = 0) {
      const liftY = Math.max(0, hop) + idleBob;
      const rot = sway * 0.28;
      // Elastic squash on landing / stretch at hop apex
      const sx = 1 + squash * 0.11 - Math.min(0.06, Math.max(0, hop) * 0.0028);
      const sy = 1 - squash * 0.10 + Math.min(0.07, Math.max(0, hop) * 0.0032);
      monkeyBtn.style.transform =
        `translate3d(${sway.toFixed(2)}px, ${(-liftY).toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

      if (shadowEl) {
        const shScale = Math.max(0.62, 1 - liftY * 0.012);
        shadowEl.style.transform = `translate3d(${(sway * 0.85).toFixed(2)}px, 0, 0) scale(${shScale.toFixed(3)}, 1)`;
        shadowEl.style.opacity = (0.95 * shScale).toFixed(2);
      }
    }

    // Subtle organic breathing bob while idle (stops cleanly during reduced motion)
    function idleTick(now) {
      if (!isDancing && !window.BMCMotion.prefersReduced()) {
        const t = (now - idleStart) / 1000;
        const bob = (Math.sin(t * 2.5) * 0.5 + 0.5) * 2.6;
        applyTransform(bob);
      }
      requestAnimationFrame(idleTick);
    }
    requestAnimationFrame(idleTick);

    function spawnMusicNote(dir) {
      if (!lcdHost || window.BMCMotion.prefersReduced()) return;
      const note = document.createElement('div');
      note.className = 'dance-note';
      note.textContent = Math.random() > 0.45 ? '♪' : '♫';
      const startX = 48.5 + dir * (7.5 + Math.random() * 4.5);
      const startY = 42 + Math.random() * 12;
      note.style.left = startX + '%';
      note.style.top = startY + '%';
      lcdHost.appendChild(note);

      let t = 0;
      const vx = dir * (32 + Math.random() * 24);
      const vy0 = -(62 + Math.random() * 34);
      let last = performance.now();
      function step(now) {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        t += dt;
        if (t > 0.88) { note.remove(); return; }
        const x = vx * t + Math.sin(t * 9.5) * 7;
        const y = vy0 * t + 34 * t * t;
        const alpha = t > 0.52 ? 1 - (t - 0.52) / 0.36 : 1;
        note.style.opacity = alpha.toFixed(2);
        note.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(dir * t * 26).toFixed(1)}deg)`;
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    function doOneBeat() {
      isDancing = true;
      beatDir *= -1;
      // Alternate genuine 2-frame Bauhaus pixel footwork on every beat!
      setPose(beatDir < 0);
      swaySpring.setTarget(beatDir * 24, (val) => { sway = val; applyTransform(0); });
      hopSpring.impulse(275, (val) => { hop = val; applyTransform(0); });
      squashSpring.impulse(3.2, (val) => { squash = val; applyTransform(0); });
      spawnMusicNote(beatDir);

      danceBeatsLeft--;
      if (danceBeatsLeft > 0) {
        beatTimer = setTimeout(doOneBeat, 290);
      } else {
        beatTimer = setTimeout(() => {
          setPose(false);
          swaySpring.setTarget(0, (val) => { sway = val; applyTransform(0); });
          squashSpring.impulse(2.0, (val) => { squash = val; applyTransform(0); });
          setTimeout(() => { isDancing = false; }, 380);
        }, 310);
      }
    }

    function triggerDance(beats = 8) {
      clearTimeout(beatTimer);
      // Clamp residual velocity on rapid clicks so motion never jumps or glitches!
      swaySpring.v = Math.max(-180, Math.min(180, swaySpring.v));
      hopSpring.v = Math.max(-220, Math.min(220, hopSpring.v));
      danceBeatsLeft = Math.min(12, beats);
      doOneBeat();
    }

    monkeyBtn.addEventListener('click', () => triggerDance(8));
    danceHit?.addEventListener('click', () => triggerDance(8));

    // Gentle hover anticipation bounce
    monkeyBtn.addEventListener('pointerenter', () => {
      if (!isDancing) {
        hopSpring.impulse(120, (val) => { hop = val; applyTransform(0); });
        squashSpring.impulse(1.8, (val) => { squash = val; applyTransform(0); });
      }
    });

    // Turning the physical right crank ALSO makes the monkey groove!
    let crankCooldown = 0;
    window.addEventListener('bmc:crank-turn', () => {
      const now = performance.now();
      if (now - crankCooldown > 250) {
        crankCooldown = now;
        triggerDance(2);
      }
    });

    // Expose dance hook so unified A-key on homepage gives cheerful feedback
    window.addEventListener('bmc:home-cheer', () => triggerDance(4));
  }

  // ---------- 3. Fullscreen All-Pixel Greenhouse Game (100% V7 Faithful) ----------
  function initFullscreenPixelGame() {
    const triggerBtn = document.getElementById('btn-open-game');
    const overlay = document.getElementById('px-game-overlay');
    const stage = document.getElementById('px-game-stage');
    const exitBtn = document.getElementById('btn-exit-game');
    const dexBtn = document.getElementById('btn-game-dex');
    const dexDrawer = document.getElementById('px-dex-drawer');
    const dexCountEl = document.getElementById('game-dex-count');
    const dexSlotsEl = document.getElementById('game-dex-slots');
    const coinLabelEl = document.getElementById('game-coin-label');
    const monkeyEl = document.getElementById('px-game-monkey');
    const shadowEl = document.getElementById('px-monkey-shadow');
    const bubbleEl = document.getElementById('px-catch-bubble');
    const bananasLayer = document.getElementById('px-bananas-layer');

    if (!overlay || !stage || !bananasLayer) return;

    let isOpen = false;
    let rafId = null;
    let bubbleTimer = null;

    // Monkey physics state (in stage percentage coordinates: x = 44.5 center, y = 0 ground)
    const monkeyXSpring = new window.BMCMotion.Spring({ value: 44.5, stiffness: 135, damping: 14, precision: 0.05 });
    const monkeyJumpSpring = new window.BMCMotion.Spring({ value: 0, stiffness: 250, damping: 15, precision: 0.05 });
    let monkeyX = 44.5;
    let monkeyJump = 0;
    let monkeyDir = 1;
    let monkeySqX = 1, monkeySqY = 1;

    function renderMonkey() {
      const jumpPx = Math.max(0, monkeyJump);
      monkeyEl.style.left = monkeyX.toFixed(2) + '%';
      monkeyEl.style.transform = `translate3d(0, ${(-jumpPx).toFixed(1)}px, 0) scale(${(monkeyDir * monkeySqX).toFixed(3)}, ${monkeySqY.toFixed(3)})`;
      shadowEl.style.left = (monkeyX + 1.8).toFixed(2) + '%';
      const shScale = Math.max(0.45, 1 - jumpPx / 180);
      shadowEl.style.transform = `scale(${shScale.toFixed(2)})`;
      shadowEl.style.opacity = (0.35 * shScale).toFixed(2);
    }

    // Build 6 hanging bananas + stepped-pixel labels
    const bananaNodes = [];
    bananasLayer.innerHTML = '';
    VARIETIES.forEach((v, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-vine-banana';
      btn.style.left = v.left + '%';
      btn.setAttribute('aria-label', `点击采摘 ${v.full}`);
      btn.innerHTML = `<img class="px-sprite" src="${v.img}" alt="${v.name}" draggable="false">`;

      const lbl = document.createElement('div');
      lbl.className = 'px-banana-label';
      lbl.style.left = (v.left + 2.9) + '%';
      lbl.textContent = v.name;

      const state = {
        v, idx, btn, lbl,
        angle: 0,
        vel: (idx % 2 === 0 ? 1 : -1) * (1.2 + idx * 0.25),
        phase: idx * 1.15,
        busy: false,
      };

      btn.addEventListener('pointerenter', () => {
        lbl.classList.add('is-hot');
        state.vel += (idx % 2 === 0 ? 22 : -22);
      });
      btn.addEventListener('pointerleave', () => {
        lbl.classList.remove('is-hot');
      });
      btn.addEventListener('click', () => dropBanana(state));
      lbl.addEventListener('click', () => dropBanana(state));

      bananasLayer.appendChild(btn);
      bananasLayer.appendChild(lbl);
      bananaNodes.push(state);
    });

    function refreshGameHUD() {
      const caught = window.BMCStore.getCaughtBananas();
      dexCountEl.textContent = `${caught.length}/6`;
      dexSlotsEl.innerHTML = VARIETIES.map((v) =>
        `<span class="px-dex-slot ${caught.includes(v.key) ? 'is-caught' : ''}" title="${v.full}"></span>`
      ).join('');

      bananaNodes.forEach((b) => {
        b.lbl.classList.toggle('is-caught', caught.includes(b.v.key));
      });

      const m = window.BMCStore.getMember();
      coinLabelEl.textContent = m ? `社员证 · ${m.coins}蕉币` : '社员证 · 领3蕉币';
      const coinLink = document.getElementById('btn-game-card');
      if (coinLink) coinLink.href = m ? 'card.html' : 'join.html';

      // Refresh dex drawer contents
      const listEl = document.getElementById('px-dex-list');
      if (listEl) {
        listEl.innerHTML = VARIETIES.map((v) => {
          const ok = caught.includes(v.key);
          return `
            <div class="px-dex-item ${ok ? 'is-caught' : ''}">
              <img class="px-sprite" src="${v.img}" alt="${v.name}" style="${ok ? '' : 'filter:grayscale(1) contrast(0.7) opacity(0.55);'}">
              <div>
                <div>${v.name} ${ok ? '✓' : ''}</div>
                <div style="font-size:10px;font-weight:600;opacity:0.75;">${ok ? '已收录图鉴' : '点击藤蔓接住'}</div>
              </div>
            </div>`;
        }).join('');
      }
    }

    function spawnGameSparkles(pctX, pctY) {
      if (window.BMCMotion.prefersReduced()) return;
      const colors = ['#FFD41F', '#FFF6A3', '#EA6428', '#FFFFFF'];
      for (let i = 0; i < 12; i++) {
        const sp = document.createElement('div');
        sp.className = 'px-game-spark';
        sp.style.left = pctX + '%';
        sp.style.top = pctY + '%';
        sp.style.background = colors[i % colors.length];
        stage.appendChild(sp);
        const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
        const spd = 80 + Math.random() * 140;
        const vx = Math.cos(ang) * spd;
        let vy = Math.sin(ang) * spd - 60;
        let x = 0, y = 0, life = 0, last = performance.now();
        function step(now) {
          const dt = Math.min(0.032, (now - last) / 1000);
          last = now;
          life += dt;
          if (life > 0.55) { sp.remove(); return; }
          vy += 420 * dt;
          x += vx * dt;
          y += vy * dt;
          sp.style.opacity = String(Math.max(0, 1 - life / 0.55));
          sp.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }
    }

    function showCatchBubble(text, pctX) {
      bubbleEl.textContent = text;
      bubbleEl.style.left = Math.max(28, Math.min(72, pctX)) + '%';
      bubbleEl.classList.remove('is-show');
      void bubbleEl.offsetWidth;
      bubbleEl.classList.add('is-show');
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => bubbleEl.classList.remove('is-show'), 2100);
    }

    function dropBanana(bState) {
      if (bState.busy) return;
      bState.busy = true;
      bState.btn.classList.add('is-falling');

      const targetMonkeyX = bState.v.left - 2.2;
      monkeyDir = targetMonkeyX >= monkeyX ? 1 : -1;
      monkeyXSpring.setTarget(targetMonkeyX, (val) => {
        monkeyX = val;
        renderMonkey();
      });

      // Spawn falling banana with real parabolic gravity!
      const dropEl = document.createElement('div');
      dropEl.className = 'px-falling-banana';
      dropEl.style.left = bState.v.left + '%';
      dropEl.style.top = '30.18%';
      dropEl.innerHTML = `<img class="px-sprite" src="${bState.v.img}" alt="">`;
      stage.appendChild(dropEl);

      const startTop = 30.18;
      const catchTop = 60.5;
      const dur = 520;
      const start = performance.now();
      const spinDir = bState.idx % 2 === 0 ? 1 : -1;

      function fallTick(now) {
        const raw = Math.min(1, (now - start) / dur);
        // True gravitational acceleration (y ~ t^2) with slight horizontal pop!
        const y = startTop + (catchTop - startTop) * (raw * raw);
        const rot = spinDir * raw * 220;
        const arcX = spinDir * Math.sin(raw * Math.PI) * 18;
        dropEl.style.top = y.toFixed(2) + '%';
        dropEl.style.transform = `translate3d(${arcX.toFixed(1)}px, 0, 0) rotate(${rot.toFixed(1)}deg)`;

        if (raw < 1) {
          requestAnimationFrame(fallTick);
        } else {
          dropEl.remove();
          // Monkey leaps & squashes to catch it!
          monkeySqX = 1.15; monkeySqY = 0.88;
          monkeyJumpSpring.impulse(420, (val) => {
            monkeyJump = Math.max(0, val);
            if (monkeyJump > 12) { monkeySqX = 0.92; monkeySqY = 1.09; }
            else { monkeySqX = 1; monkeySqY = 1; }
            renderMonkey();
          });

          const res = window.BMCStore.catchBanana(bState.v.key);
          refreshGameHUD();
          spawnGameSparkles(bState.v.left + 2.8, 63);

          const msg = res.isNew
            ? `+1 ${bState.v.full}!（解锁新图鉴 ${res.list.length}/6）`
            : `${bState.v.full} 已在图鉴中（重复收集不增加种类与蕉币）`;
          showCatchBubble(msg, bState.v.left + 2.9);

          if (res.isNew && res.list.length === 6) {
            setTimeout(() => {
              showCatchBubble('★ 6/6 全图鉴解锁！香蕉不只一种！', 50);
              window.BMCMotion.burstPixelConfetti(window.innerWidth * 0.5, window.innerHeight * 0.45, 36);
            }, 900);
          }

          // Re-grow banana gently on vine after 1.1s with spring sway
          setTimeout(() => {
            bState.btn.classList.remove('is-falling');
            bState.vel = (Math.random() > 0.5 ? 1 : -1) * 32;
            bState.busy = false;
          }, 1050);
        }
      }
      requestAnimationFrame(fallTick);
    }

    // Continuous non-linear pendulum physics loop for hanging bananas (only while fullscreen game is open!)
    let lastTime = 0;
    function gameLoop(now) {
      if (!isOpen) return;
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now / 1000;

      for (const b of bananaNodes) {
        // Gentle breeze + damped harmonic restoring torque
        const breeze = Math.sin(tSec * 1.65 + b.phase) * 3.8;
        const acc = -24 * (b.angle - breeze) - 2.6 * b.vel;
        b.vel += acc * dt;
        b.angle += b.vel * dt;
        b.btn.style.transform = `rotate(${b.angle.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(gameLoop);
    }

    function openGame() {
      if (isOpen) return;
      isOpen = true;
      refreshGameHUD();
      renderMonkey();
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      lastTime = performance.now();
      rafId = requestAnimationFrame(gameLoop);
      setTimeout(() => showCatchBubble('点击藤蔓上的任意香蕉，看小猴接住它！', 50), 420);
    }

    function closeGame() {
      if (!isOpen) return;
      isOpen = false;
      cancelAnimationFrame(rafId);
      dexDrawer?.classList.remove('is-open');
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      window.BMCConsole.refreshSlot();
    }

    triggerBtn?.addEventListener('click', openGame);
    document.getElementById('btn-mobile-game')?.addEventListener('click', openGame);
    exitBtn?.addEventListener('click', closeGame);
    dexBtn?.addEventListener('click', () => {
      refreshGameHUD();
      dexDrawer?.classList.toggle('is-open');
    });

    // Uniform B / Escape exits fullscreen game cleanly!
    window.addEventListener('bmc:btn-b', (e) => {
      if (isOpen) {
        e.preventDefault();
        closeGame();
      }
    });
    window.addEventListener('bmc:member-changed', refreshGameHUD);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHomepage);
  } else {
    initHomepage();
  }
})();
