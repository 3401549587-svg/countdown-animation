/* ============================================================
   倒计时动画 · 逻辑
   - 滚动数字：每秒只在数字变化时逐位上下滚动
   - 夜空画布：星星闪烁 + 偶尔的流星 + 归零后的烟花
   - 自定义：右下角齿轮面板（localStorage），也支持 URL 参数
   ============================================================ */
(() => {
  'use strict';

  /* ---------- 默认配置：想改默认时间 / 文案，改这里即可 ---------- */
  const DEFAULTS = {
    title: '距离 2027 还有',
    target: '2027-01-01T00:00:00+08:00',
    start: '2026-01-01T00:00:00+08:00', // 用于进度条：默认展示“2026 年已走过多少”
    eyebrow: 'COUNTDOWN · 2027',
    zeroTitle: '2027 新年快乐！',
    zeroHint: '倒计时归零，愿新的一年闪闪发光。',
  };

  const STORAGE_KEY = 'countdown-animation:v1';
  const UNIT_DEFS = [
    { key: 'days', pad: 2 },
    { key: 'hours', pad: 2 },
    { key: 'minutes', pad: 2 },
    { key: 'seconds', pad: 2 },
  ];
  const TAU = Math.PI * 2;
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 状态 ---------- */
  const state = {
    title: DEFAULTS.title,
    eyebrow: DEFAULTS.eyebrow,
    zeroTitle: DEFAULTS.zeroTitle,
    zeroHint: DEFAULTS.zeroHint,
    target: new Date(DEFAULTS.target),
    start: new Date(DEFAULTS.start),
    celebrating: false,
  };

  function readStored() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : null;
    } catch {
      return null;
    }
  }

  function loadOverrides() {
    const stored = readStored();
    if (stored) {
      if (typeof stored.title === 'string' && stored.title.trim()) state.title = stored.title.trim();
      const d = new Date(stored.target);
      if (!Number.isNaN(d.getTime())) state.target = d;
    }
    const params = new URLSearchParams(window.location.search);
    const pTarget = params.get('target');
    if (pTarget) {
      const d = new Date(pTarget);
      if (!Number.isNaN(d.getTime())) state.target = d;
    }
    const pTitle = params.get('title');
    if (pTitle) state.title = pTitle.slice(0, 40);
    const pEyebrow = params.get('eyebrow');
    if (pEyebrow) state.eyebrow = pEyebrow;
  }

  /* ---------- DOM ---------- */
  const $ = (sel) => document.querySelector(sel);
  const el = {
    title: $('#title'),
    eyebrow: $('#eyebrow'),
    progressFill: $('#progressFill'),
    progressText: $('#progressText'),
    hint: $('#hint'),
    toggle: $('#settingsToggle'),
    panel: $('#settingsPanel'),
    inputTitle: $('#inputTitle'),
    inputTarget: $('#inputTarget'),
    btnApply: $('#btnApply'),
    btnReset: $('#btnReset'),
  };
  const unitEls = {};
  document.querySelectorAll('.unit').forEach((u) => {
    unitEls[u.dataset.unit] = u.querySelector('.digits');
  });

  /* ---------- 滚动数字 ---------- */
  const ROLL_MS = 480;

  function makeGlyph(ch, extraClass) {
    const g = document.createElement('span');
    g.className = 'glyph' + (extraClass ? ' ' + extraClass : '');
    g.dataset.v = ch;
    g.textContent = ch;
    return g;
  }

  function makeSlot(ch) {
    const slot = document.createElement('span');
    slot.className = 'slot';
    slot.appendChild(makeGlyph(ch));
    return slot;
  }

  function rollSlot(slot, ch) {
    const old = slot.lastElementChild;
    const next = makeGlyph(ch, 'enter');
    slot.appendChild(next);
    // 强制回流，让 enter 初始位置先生效，再加 slide 触发过渡
    void next.offsetWidth;
    next.classList.add('slide');
    if (old) old.classList.add('slide', 'leave');
    window.setTimeout(() => {
      if (old && old.parentNode === slot) old.remove();
      next.classList.remove('enter', 'slide');
    }, ROLL_MS);
  }

  function setUnit(key, value, pad) {
    const wrap = unitEls[key];
    const str = String(value).padStart(pad, '0');
    if (wrap.children.length !== str.length) {
      // 位数变化（例如天数从 99 变成 100）时直接重建
      wrap.textContent = '';
      for (const ch of str) wrap.appendChild(makeSlot(ch));
      return;
    }
    for (let i = 0; i < str.length; i++) {
      const slot = wrap.children[i];
      const cur = slot.lastElementChild;
      if (cur && cur.dataset.v === str[i]) continue;
      rollSlot(slot, str[i]);
    }
  }

  /* ---------- 文案与格式化 ---------- */
  function applyStatic() {
    el.title.textContent = state.title;
    document.title = state.title;
    if (el.eyebrow.lastChild && el.eyebrow.lastChild.nodeType === 3) {
      el.eyebrow.lastChild.textContent = state.eyebrow;
    }
  }

  function formatDateTime(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function toInputValue(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function progressLabel(pct) {
    const s = state.start;
    const t = state.target;
    const isYearSpan =
      s.getMonth() === 0 && s.getDate() === 1 && s.getHours() === 0 && s.getMinutes() === 0 &&
      t.getMonth() === 0 && t.getDate() === 1 && t.getHours() === 0 && t.getMinutes() === 0 &&
      t.getFullYear() === s.getFullYear() + 1;
    return isYearSpan ? `${s.getFullYear()} 年已走过 ${pct.toFixed(1)}%` : `已走过 ${pct.toFixed(1)}%`;
  }

  /* ---------- 核心刷新（每秒调用一次） ---------- */
  function update(nowMs) {
    const diff = state.target.getTime() - nowMs;

    if (diff <= 0) {
      for (const u of UNIT_DEFS) setUnit(u.key, 0, u.pad);
      el.progressFill.style.width = '100%';
      el.progressText.textContent = progressLabel(100);
      el.hint.textContent = state.zeroHint;
      if (!state.celebrating) enterCelebrate();
      return;
    }

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor(totalSec / 3600) % 24;
    const minutes = Math.floor(totalSec / 60) % 60;
    const seconds = totalSec % 60;

    setUnit('days', days, 2);
    setUnit('hours', hours, 2);
    setUnit('minutes', minutes, 2);
    setUnit('seconds', seconds, 2);

    const total = state.target.getTime() - state.start.getTime();
    const pct = total > 0 ? clamp(((nowMs - state.start.getTime()) / total) * 100, 0, 100) : 100;
    el.progressFill.style.width = pct.toFixed(2) + '%';
    el.progressText.textContent = progressLabel(pct);
    el.hint.textContent = `目标时间：${formatDateTime(state.target)}（本地时间）`;
  }

  function enterCelebrate() {
    state.celebrating = true;
    document.body.classList.add('celebrate');
    el.title.textContent = state.zeroTitle;
    document.title = state.zeroTitle;
    sky.celebrate();
  }

  function exitCelebrate() {
    if (!state.celebrating) return;
    state.celebrating = false;
    document.body.classList.remove('celebrate');
    sky.calm();
  }

  /* ---------- 夜空画布：星星 / 流星 / 烟花 ---------- */
  const sky = (() => {
    const canvas = document.getElementById('sky');
    const ctx = canvas.getContext('2d');
    const COLORS = ['#8fd8ff', '#8aa4ff', '#c9a6ff', '#ffd28a', '#ff9ecb', '#a6ffd8'];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let stars = [];
    let shooting = null;
    let rockets = [];
    let sparks = [];
    let celebrating = false;
    let lastLaunch = 0;
    let prevTs = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars();
    }

    function seedStars() {
      const count = Math.round(clamp((W * H) / 8500, 70, 240));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.25 + 0.3,
        base: Math.random() * 0.45 + 0.3,
        phase: Math.random() * TAU,
        speed: Math.random() * 1.1 + 0.35,
        tint: Math.random() < 0.22 ? '160, 200, 255' : '255, 255, 255',
      }));
    }

    function spawnShootingStar() {
      shooting = {
        x: Math.random() * W * 0.75,
        y: Math.random() * H * 0.35,
        vx: 7 + Math.random() * 4,
        vy: 2.6 + Math.random() * 1.6,
        life: 1,
      };
    }

    function launchRocket() {
      rockets.push({
        x: W * (0.14 + Math.random() * 0.72),
        y: H + 8,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(9.2 + Math.random() * 3.2),
        targetY: H * (0.16 + Math.random() * 0.34),
        color: COLORS[(Math.random() * COLORS.length) | 0],
        color2: COLORS[(Math.random() * COLORS.length) | 0],
      });
    }

    function explode(rocket) {
      const n = reduceMotion ? 34 : 64 + ((Math.random() * 30) | 0);
      const ring = Math.random() < 0.45;
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * TAU + Math.random() * 0.12;
        const speed = ring ? 4.2 + Math.random() * 0.9 : Math.random() * 5.2 + 0.9;
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: 1 + Math.random() * 1.7,
          color: Math.random() < 0.6 ? rocket.color : rocket.color2,
        });
      }
    }

    function draw(ts) {
      const t = ts / 1000;
      const dt = prevTs ? Math.min(2.2, (ts - prevTs) / 16.667) : 1;
      prevTs = ts;

      ctx.clearRect(0, 0, W, H);

      // 星星闪烁
      for (const s of stars) {
        const a = s.base + Math.sin(t * s.speed + s.phase) * 0.28;
        if (a <= 0.02) continue;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${s.tint}, ${Math.min(1, a).toFixed(3)})`;
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }

      // 偶尔划过的流星
      if (!shooting && !reduceMotion && Math.random() < 0.0045) spawnShootingStar();
      if (shooting) {
        const s = shooting;
        const tailX = s.x - s.vx * 14;
        const tailY = s.y - s.vy * 14;
        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(220, 236, 255, ${(0.9 * s.life).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(220, 236, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= 0.012 * dt;
        if (s.life <= 0 || s.x > W + 80 || s.y > H + 80) shooting = null;
      }

      // 归零后的烟花
      if (celebrating) {
        if (ts - lastLaunch > (reduceMotion ? 1200 : 620)) {
          lastLaunch = ts;
          launchRocket();
          if (Math.random() < 0.35) launchRocket();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          // 上升尾迹
          sparks.push({
            x: r.x,
            y: r.y,
            vx: (Math.random() - 0.5) * 0.4,
            vy: Math.random() * 0.6,
            life: 0.55,
            decay: 0.035,
            size: 1.2,
            color: r.color,
          });
          ctx.fillStyle = r.color;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 1.8, 0, TAU);
          ctx.fill();
          if (r.y <= r.targetY) {
            explode(r);
            rockets.splice(i, 1);
          }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          const drag = Math.pow(0.985, dt);
          p.vx *= drag;
          p.vy = p.vy * drag + 0.055 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= p.decay * dt;
          if (p.life <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.35 + p.life * 0.75), 0, TAU);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    function celebrate() {
      if (celebrating) return;
      celebrating = true;
      lastLaunch = 0;
      launchRocket();
      launchRocket();
      launchRocket();
    }

    function calm() {
      celebrating = false;
      rockets = [];
      sparks = [];
    }

    return { draw, resize, celebrate, calm };
  })();

  /* ---------- 主循环：对齐到整秒刷新文字，每帧绘制夜空 ---------- */
  let lastSecond = -1;
  function frame(ts) {
    const nowMs = Date.now();
    const sec = Math.floor(nowMs / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      update(nowMs);
    }
    sky.draw(ts);
    window.requestAnimationFrame(frame);
  }

  /* ---------- 自定义面板 ---------- */
  function syncInputs() {
    el.inputTitle.value = state.title;
    el.inputTarget.value = toInputValue(state.target);
  }

  function openPanel() {
    syncInputs();
    el.panel.classList.add('open');
    el.panel.setAttribute('aria-hidden', 'false');
    el.toggle.setAttribute('aria-expanded', 'true');
  }

  function closePanel() {
    el.panel.classList.remove('open');
    el.panel.setAttribute('aria-hidden', 'true');
    el.toggle.setAttribute('aria-expanded', 'false');
  }

  el.toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (el.panel.classList.contains('open')) closePanel();
    else openPanel();
  });

  document.addEventListener('click', (e) => {
    if (el.panel.classList.contains('open') && !el.panel.contains(e.target)) closePanel();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel();
  });

  el.btnApply.addEventListener('click', () => {
    const title = el.inputTitle.value.trim().slice(0, 40) || DEFAULTS.title;
    const raw = el.inputTarget.value;
    const d = raw ? new Date(raw) : new Date(DEFAULTS.target);
    if (Number.isNaN(d.getTime())) {
      el.inputTarget.focus();
      return;
    }
    state.title = title;
    state.target = d;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, target: d.toISOString() }));
    } catch {
      /* 隐私模式下写入失败时忽略即可 */
    }
    exitCelebrate();
    applyStatic();
    lastSecond = -1;
    closePanel();
  });

  el.btnReset.addEventListener('click', () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    state.title = DEFAULTS.title;
    state.target = new Date(DEFAULTS.target);
    exitCelebrate();
    applyStatic();
    syncInputs();
    lastSecond = -1;
    closePanel();
  });

  /* ---------- 启动 ---------- */
  loadOverrides();
  applyStatic();
  sky.resize();
  window.addEventListener('resize', sky.resize);
  window.requestAnimationFrame(frame);
})();
