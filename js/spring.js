/* ==========================================================================
   Non-Linear Physical Spring & Gravity Motion Engine (ZERO linear!)
   ========================================================================== */

window.BMCMotion = (function () {
  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Real 2nd-order damped harmonic oscillator:
   * a = -k * (x - target) - c * v
   */
  class Spring {
    constructor({ value = 0, stiffness = 240, damping = 20, mass = 1, precision = 0.01 } = {}) {
      this.x = value;
      this.v = 0;
      this.target = value;
      this.k = stiffness;
      this.c = damping;
      this.m = mass;
      this.precision = precision;
      this._raf = null;
      this._last = 0;
      this._cb = null;
    }

    setTarget(val, onUpdate) {
      this.target = val;
      if (onUpdate) this._cb = onUpdate;
      if (prefersReduced()) {
        this.x = val;
        this.v = 0;
        if (this._cb) this._cb(this.x, 0);
        return;
      }
      if (!this._raf) {
        this._last = performance.now();
        this._tick(this._last);
      }
    }

    impulse(velocity, onUpdate) {
      if (onUpdate) this._cb = onUpdate;
      if (prefersReduced()) return;
      this.v += velocity;
      if (!this._raf) {
        this._last = performance.now();
        this._tick(this._last);
      }
    }

    _tick(now) {
      const dt = Math.min(0.032, Math.max(0.004, (now - this._last) / 1000));
      this._last = now;
      const force = -this.k * (this.x - this.target) - this.c * this.v;
      const acc = force / this.m;
      this.v += acc * dt;
      this.x += this.v * dt;

      if (this._cb) this._cb(this.x, this.v);

      const settled = Math.abs(this.x - this.target) < this.precision && Math.abs(this.v) < this.precision * 4;
      if (settled) {
        this.x = this.target;
        this.v = 0;
        if (this._cb) this._cb(this.x, 0);
        this._raf = null;
      } else {
        this._raf = requestAnimationFrame((t) => this._tick(t));
      }
    }
  }

  /** Smooth non-linear spring scroll to vertical Y position */
  function springScrollTo(targetY) {
    if (prefersReduced()) {
      window.scrollTo(0, targetY);
      return;
    }
    const sp = new Spring({ value: window.scrollY, stiffness: 140, damping: 21, precision: 0.8 });
    sp.setTarget(Math.max(0, targetY), (y) => window.scrollTo(0, y));
  }

  /** Launch a gleaming pixel banana coin along a true parabolic gravity arc */
  function launchCoinArc(fromEl, toEl, onLand) {
    if (!fromEl || !toEl || prefersReduced()) {
      if (onLand) onLand();
      return;
    }
    const r1 = fromEl.getBoundingClientRect();
    const r2 = toEl.getBoundingClientRect();
    const sx = r1.left + r1.width * 0.5;
    const sy = r1.top + r1.height * 0.5;
    const ex = r2.left + r2.width * 0.5;
    const ey = r2.top + r2.height * 0.5;

    const coin = document.createElement('div');
    coin.className = 'flying-coin';
    coin.textContent = '蕉';
    document.body.appendChild(coin);

    const dur = 580;
    const peakLift = Math.min(220, Math.max(110, Math.hypot(ex - sx, ey - sy) * 0.34));
    const start = performance.now();

    function step(now) {
      const raw = Math.min(1, (now - start) / dur);
      // Cubic ease-out horizontally + real parabolic arc vertically!
      const t = 1 - Math.pow(1 - raw, 2.4);
      const x = sx + (ex - sx) * t;
      const arc = 4 * raw * (1 - raw) * peakLift;
      const y = sy + (ey - sy) * t - arc;
      const rot = raw * 540;
      const sc = raw < 0.15 ? 0.7 + (raw / 0.15) * 0.55 : 1.25 - raw * 0.4;
      coin.style.transform = `translate(${x - 14}px, ${y - 14}px) rotate(${rot}deg) scale(${sc})`;
      if (raw < 1) {
        requestAnimationFrame(step);
      } else {
        coin.remove();
        // Spring punch on destination cartridge!
        toEl.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.12, 0.9)' },
            { transform: 'scale(0.96, 1.05)' },
            { transform: 'scale(1)' },
          ],
          { duration: 380, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)' }
        );
        if (onLand) onLand();
      }
    }
    requestAnimationFrame(step);
  }

  /** Crisp physics-driven pixel confetti particles with gravity + air drag (ZERO linear bounce!) */
  function burstPixelConfetti(originX, originY, count = 26) {
    if (prefersReduced()) return;
    const colors = ['#FFD41F', '#FFF394', '#181C15', '#80AD32', '#EA6428', '#FFFFFF'];
    const parts = [];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      const sz = 6 + (i % 3) * 3;
      el.style.cssText = `position:fixed;left:0;top:0;width:${sz}px;height:${sz}px;background:${colors[i % colors.length]};border:1.5px solid #181C15;pointer-events:none;z-index:9400;`;
      document.body.appendChild(el);
      const angle = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      const speed = 260 + Math.random() * 440;
      parts.push({
        el,
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        rot: Math.random() * 360,
        vr: (Math.random() - 0.5) * 420,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.65,
      });
    }
    let last = performance.now();
    function tick(now) {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      let alive = 0;
      for (const p of parts) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.el.remove();
          continue;
        }
        alive++;
        // Real air drag + gravity!
        p.vx *= 1 - 1.8 * dt;
        p.vy += 980 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const alpha = p.life > p.maxLife * 0.65 ? 1 - (p.life - p.maxLife * 0.65) / (p.maxLife * 0.35) : 1;
        p.el.style.opacity = alpha.toFixed(2);
        p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`;
      }
      if (alive > 0) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /** Throw a spinning pixel banana along a real parabolic arc on Like (revokable on Unlike!) */
  function throwBananaLike(fromEl, toEl, isUndo = false, onLand) {
    if (!fromEl || prefersReduced()) {
      if (onLand) onLand();
      return;
    }
    const r1 = fromEl.getBoundingClientRect();
    const r2 = toEl ? toEl.getBoundingClientRect() : r1;
    const sx = r1.left + r1.width * 0.5;
    const sy = r1.top + r1.height * 0.5;
    const ex = toEl ? (r2.left + r2.width * 0.5) : sx;
    const ey = toEl ? (r2.top + r2.height * 0.42) : (sy - 72);

    const el = document.createElement('div');
    el.className = 'flying-banana-like';
    el.innerHTML = isUndo
      ? '<span class="flying-banana-undo">−1</span>'
      : '<img class="px-sprite" src="assets/game2/banana_0.png" alt="" draggable="false">';
    document.body.appendChild(el);

    const dur = isUndo ? 340 : 540;
    const peakLift = isUndo ? 46 : Math.min(190, Math.max(95, Math.hypot(ex - sx, ey - sy) * 0.36));
    const start = performance.now();

    function step(now) {
      const raw = Math.min(1, (now - start) / dur);
      const t = 1 - Math.pow(1 - raw, 2.3);
      const x = isUndo ? (sx + (Math.sin(raw * Math.PI) * 14)) : (sx + (ex - sx) * t);
      const y = isUndo ? (sy - raw * 48) : (sy + (ey - sy) * t - 4 * raw * (1 - raw) * peakLift);
      const rot = isUndo ? (-raw * 35) : (raw * 460 - 25);
      const sc = isUndo ? (1 - raw * 0.45) : (raw < 0.2 ? 0.65 + (raw / 0.2) * 0.65 : 1.3 - raw * 0.32);
      const op = isUndo ? (1 - raw) : (raw > 0.88 ? 1 - (raw - 0.88) / 0.12 : 1);
      el.style.opacity = op.toFixed(2);
      el.style.transform = `translate3d(${(x - 18).toFixed(1)}px, ${(y - 18).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(2)})`;
      if (raw < 1) {
        requestAnimationFrame(step);
      } else {
        el.remove();
        if (!isUndo && toEl) {
          toEl.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(1.045, 0.96)' },
              { transform: 'scale(0.985, 1.02)' },
              { transform: 'scale(1)' },
            ],
            { duration: 320, easing: 'cubic-bezier(0.22, 1.38, 0.36, 1)' }
          );
          const pop = document.createElement('div');
          pop.className = 'banana-pop-tag';
          pop.textContent = '🍌 喜欢 +1';
          pop.style.left = `${Math.max(60, Math.min(window.innerWidth - 90, ex))}px`;
          pop.style.top = `${Math.max(40, ey)}px`;
          document.body.appendChild(pop);
          setTimeout(() => pop.remove(), 820);
        }
        if (onLand) onLand();
      }
    }
    requestAnimationFrame(step);
  }

  /** Playful Monkey Binder-Clip Cover Photo Clamp Animation */
  function clipCoverPhoto(frameEl) {
    if (!frameEl) return;
    if (prefersReduced()) return;
    const old = frameEl.querySelector('.monkey-cover-clip');
    if (old) old.remove();
    const badge = document.createElement('div');
    badge.className = 'monkey-cover-clip';
    badge.innerHTML = `<img class="px-sprite" src="assets/sprites/monkey_peek_hall.png" alt=""><span>📎 夹住封面!</span>`;
    frameEl.appendChild(badge);
    frameEl.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(0.975, 1.025)' },
        { transform: 'scale(1.015, 0.99)' },
        { transform: 'scale(1)' },
      ],
      { duration: 360, easing: 'cubic-bezier(0.22, 1.38, 0.36, 1)' }
    );
    setTimeout(() => badge.classList.add('is-fade'), 1400);
    setTimeout(() => badge.remove(), 1850);
  }

  /** Slam official pixel stamp onto Receipt after REAL successful submission */
  function slamReceiptStamp(stampEl, containerEl) {
    if (!stampEl || prefersReduced()) return;
    stampEl.animate(
      [
        { transform: 'translateY(-46px) scale(2.15) rotate(-22deg)', opacity: 0 },
        { transform: 'translateY(4px) scale(0.92) rotate(-6deg)', opacity: 1, offset: 0.62 },
        { transform: 'translateY(-3px) scale(1.06) rotate(-9deg)', opacity: 1, offset: 0.82 },
        { transform: 'translateY(0) scale(1) rotate(-8deg)', opacity: 1 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)' }
    );
    setTimeout(() => {
      if (containerEl) {
        containerEl.animate(
          [
            { transform: 'translate(0, 0)' },
            { transform: 'translate(-2px, 3px)' },
            { transform: 'translate(2px, -1px)' },
            { transform: 'translate(0, 0)' },
          ],
          { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }
      const r = stampEl.getBoundingClientRect();
      burstPixelConfetti(r.left + r.width * 0.5, r.top + r.height * 0.5, 22);
    }, 300);
  }

  /** Spring Toast Notification */
  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    let el = document.getElementById('bmc-global-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bmc-global-toast';
      el.className = 'bmc-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('is-show');
    void el.offsetWidth;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), duration);
  }

  return {
    Spring, springScrollTo, launchCoinArc, throwBananaLike,
    clipCoverPhoto, slamReceiptStamp, burstPixelConfetti, showToast, prefersReduced,
  };
})();
