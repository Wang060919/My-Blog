import { createRenderer } from './gl.js';
import { COMMON, INTRO, TRANSLATE, MUSEUM, PIWEB, COMMUNITY, BUILDING, COMPOSITE } from './shaders.js';

const sat = v => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = sat((x - a) / Math.max(b - a, 1e-5));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

const PLAY = {
  intro: { dur: 2400, hold: 0.4, exit: true },
  vanishtrans: { dur: 3600, hold: 1 },
  museum: { dur: 3200, hold: 1 },
  piweb: { dur: 3600, hold: 1 },
  community: { dur: 3400, hold: 1 },
  building: { dur: 3600, hold: 1 },
};
const TRANS = 900;
const RAMP = ' .:-=+*#%@';
const SCRAMBLE_GLYPHS = '#%@*+=-:01';
const TREE_LINES = [
  '~/workspace',
  '├── src/',
  '│   ├── app.ts',
  '│   └── agent/',
  '├── docs/',
  '│   └── notes.md',
  '└── README.md',
];

function buildGlyphs() {
  const cw = 48, ch = 80;
  const canvas = document.createElement('canvas');
  canvas.width = RAMP.length * cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = '600 64px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < RAMP.length; i++) {
    ctx.fillText(RAMP[i], i * cw + 24, 42);
  }
  return canvas;
}

function buildTree() {
  const lh = 44;
  const font = '500 30px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  let maxW = 240;
  for (const line of TREE_LINES) maxW = Math.max(maxW, ctx.measureText(line).width);
  canvas.width = Math.ceil(maxW + 48);
  canvas.height = TREE_LINES.length * lh;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  TREE_LINES.forEach((line, i) => ctx.fillText(line, 24, (i + 0.5) * lh));
  return canvas;
}

function buildLevels(weeks, levels) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, weeks);
  canvas.height = 7;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(canvas.width, 7);
  for (let w = 0; w < canvas.width; w++) {
    for (let d = 0; d < 7; d++) {
      const ch = levels[w * 7 + d] || 'x';
      const idx = (d * canvas.width + w) * 4;
      if (ch === 'x') {
        img.data[idx] = 0;
        img.data[idx + 1] = 0;
      } else {
        const lvl = Math.max(0, Math.min(4, Number(ch) || 0));
        img.data[idx] = lvl * 63;
        img.data[idx + 1] = 255;
      }
      img.data[idx + 2] = 0;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function typesetPair(story, source, target, maxTex) {
  const stack = getComputedStyle(story).getPropertyValue('--heading-font').trim()
    || '"Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif';
  const size = 160;
  const font = `600 ${size}px ${stack}`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  const wA = ctx.measureText(source).width;
  const wB = ctx.measureText(target).width;
  const rawW = Math.ceil(Math.max(wA, wB) + 120);
  const s = rawW > maxTex ? maxTex / rawW : 1;
  canvas.width = Math.max(2, Math.floor(rawW * s));
  canvas.height = Math.max(2, Math.floor(size * 1.5 * s));

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(s, s);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalCompositeOperation = 'lighter';

  const cx = rawW * 0.5;
  const cy = size * 0.75;
  ctx.fillStyle = 'rgb(255,0,0)';
  ctx.fillText(source, cx, cy);
  ctx.fillStyle = 'rgb(0,255,0)';
  ctx.fillText(target, cx, cy);
  ctx.restore();

  return {
    canvas,
    aspect: canvas.width / canvas.height,
    span: [(cx - wA * 0.5) / rawW, (cx + wA * 0.5) / rawW, (cx - wB * 0.5) / rawW, (cx + wB * 0.5) / rawW],
  };
}

function frameRect(copy, frame) {
  const cw = copy.clientWidth || innerWidth;
  const ch = copy.clientHeight || innerHeight;
  const fw = frame.offsetWidth || cw * 0.5;
  const fh = frame.offsetHeight || ch * 0.5;
  return { cw, ch, fx: frame.offsetLeft, fy: frame.offsetTop, fw, fh };
}

function fitFrame(copy, frame, textAspect) {
  const { cw, ch, fx, fy, fw, fh } = frameRect(copy, frame);
  let bw, bh;
  if (textAspect > fw / Math.max(fh, 1)) {
    bw = fw;
    bh = fw / Math.max(textAspect, 0.1);
  } else {
    bh = fh;
    bw = fh * textAspect;
  }
  const bx = fx + (fw - bw) * 0.5;
  const by = fy + (fh - bh) * 0.5;
  return {
    box: [bx / cw, 1 - (by + bh) / ch, bw / cw, bh / ch],
    aspect: bw / Math.max(bh, 1),
  };
}

function boxMetrics(copy, frame) {
  const { cw, ch, fx, fy, fw, fh } = frameRect(copy, frame);
  return {
    box: [fx / cw, 1 - (fy + fh) / ch, fw / cw, fh / ch],
    aspect: fw / Math.max(fh, 1),
  };
}

const scrambleRuns = new WeakMap();
const scrambleOriginals = new WeakMap();

function scrambleCaption(caption) {
  if (!caption) return;
  const prev = scrambleRuns.get(caption);
  if (prev) cancelAnimationFrame(prev);

  const heading = caption.querySelector('h2');
  if (heading && !heading.getAttribute('aria-label')) {
    heading.setAttribute('aria-label', heading.textContent.trim());
  }

  const nodes = [];
  for (const el of caption.querySelectorAll('.eyebrow, h2')) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest('[data-count-to]')) continue;
      if (!scrambleOriginals.has(node)) scrambleOriginals.set(node, node.nodeValue);
      const orig = scrambleOriginals.get(node);
      if (orig.trim()) nodes.push({ node, orig });
    }
  }
  if (!nodes.length) return;

  const chars = nodes.flatMap((n, ni) =>
    Array.from(n.orig).map((ch, ci) => ({
      ch,
      hash: (((ni * 37 + ci * 17) % 29) / 29),
    })),
  );
  const total = Math.max(chars.length, 1);
  const t0 = performance.now();

  const step = now => {
    const t = sat((now - t0) / 650);
    let idx = 0;
    for (const item of nodes) {
      let out = '';
      for (const ch of item.orig) {
        const meta = chars[idx];
        const done = t >= 1 || /\s/.test(ch) || t > (idx / total) * 0.7 + 0.3 * meta.hash;
        if (done) out += ch;
        else out += SCRAMBLE_GLYPHS[(idx + Math.floor(now / 45)) % SCRAMBLE_GLYPHS.length];
        idx++;
      }
      item.node.nodeValue = out;
    }
    if (t < 1) {
      scrambleRuns.set(caption, requestAnimationFrame(step));
    } else {
      scrambleRuns.delete(caption);
    }
  };
  scrambleRuns.set(caption, requestAnimationFrame(step));
}

const countRuns = new WeakMap();

function animateCount(el) {
  if (!el) return;
  const target = Number(el.dataset.countTo);
  if (!Number.isFinite(target)) return;
  const prev = countRuns.get(el);
  if (prev) cancelAnimationFrame(prev);
  const t0 = performance.now();
  const step = now => {
    const t = sat((now - t0) / 1600);
    el.textContent = String(Math.round(target * easeOutCubic(t)));
    if (t < 1) {
      countRuns.set(el, requestAnimationFrame(step));
    } else {
      el.textContent = String(target);
      countRuns.delete(el);
    }
  };
  countRuns.set(el, requestAnimationFrame(step));
}

function typeTerminal(el, isDisposed) {
  if (!el || el.offsetParent === null) return;
  const lines = (el.dataset.typeLines || '').split('|').filter(Boolean);
  if (!lines.length) return;

  const body = document.createElement('span');
  const caret = document.createElement('span');
  caret.className = 'story-caret';
  caret.textContent = '▍';
  el.replaceChildren(body, caret);

  let lineIdx = 0;
  let charIdx = 0;
  let curSpan = null;

  const ensureLine = () => {
    if (lineIdx > 0 && charIdx === 0) body.append(document.createTextNode('\n'));
    const line = lines[lineIdx];
    if (charIdx === 0 && line.startsWith('$ ')) {
      const prompt = document.createElement('span');
      prompt.className = 'story-term-prompt';
      prompt.textContent = '$ ';
      body.append(prompt);
      charIdx = 2;
    }
    if (!curSpan) {
      curSpan = document.createTextNode('');
      body.append(curSpan);
    }
  };

  const next = () => {
    if (isDisposed()) return;
    if (lineIdx >= lines.length) return;
    ensureLine();
    const line = lines[lineIdx];
    if (charIdx < line.length) {
      curSpan.nodeValue += line[charIdx++];
      setTimeout(next, 28);
    } else {
      lineIdx++;
      charIdx = 0;
      curSpan = null;
      if (lineIdx < lines.length) setTimeout(next, 380);
    }
  };
  setTimeout(next, 200);
}

export function initStory(reduced) {
  const story = document.querySelector('[data-story]');
  if (!story) return;

  const canvas = story.querySelector('.story-canvas');
  const stage = story.querySelector('.story-stage');
  const actEls = Array.from(story.querySelectorAll('.story-act'));
  const dotsNav = story.querySelector('.story-dots');
  if (!canvas || !stage || !actEls.length) {
    story.dataset.gl = 'off';
    return;
  }

  const dots = [];
  if (dotsNav) {
    const frag = document.createDocumentFragment();
    actEls.forEach((el, idx) => {
      const link = document.createElement('a');
      link.href = `#${el.id}`;
      link.setAttribute('aria-label', `第 ${idx + 1} 幕：${el.dataset.label || ''}`);
      link.append(document.createElement('span'));
      link.addEventListener('click', event => {
        event.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      frag.append(link);
      dots.push(link);
    });
    dotsNav.replaceChildren(frag);
  }

  let disposed = false;
  let raf = 0;
  let warned = false;
  const warnOnce = err => {
    if (warned) return;
    warned = true;
    console.warn('Story WebGL disabled:', err?.message || err);
  };

  const off = err => {
    if (err) warnOnce(err);
    disposed = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    story.dataset.gl = 'off';
    delete story.dataset.inView;
    delete story.dataset.night;
    delete document.documentElement.dataset.storySnap;
    actEls.forEach(el => el.removeAttribute('data-active'));
  };

  if (reduced.matches) { off(); return; }

  const glr = createRenderer(canvas);
  if (!glr) { off(); return; }

  const maxTex = glr.gl.getParameter(glr.gl.MAX_TEXTURE_SIZE) || 4096;
  const compact = matchMedia('(max-width: 767px), (pointer: coarse)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  let compositeProg;
  try {
    compositeProg = glr.program(COMMON + COMPOSITE);
  } catch (err) {
    off(err);
    return;
  }

  const targetA = glr.target();
  const targetB = glr.target();
  const glyphTex = glr.texture();
  const uploadGlyphs = () => { if (!disposed) glyphTex.upload(buildGlyphs()); };
  uploadGlyphs();
  document.fonts?.ready.then(uploadGlyphs);

  const frameScene = (fragment, extra) => ({
    source: COMMON + fragment,
    setup(el) {
      const copy = el.querySelector('.story-copy');
      const frame = el.querySelector('[data-scene-frame]');
      const state = { copy, frame, box: [0.46, 0.12, 0.48, 0.79], boxAspect: 1 };
      if (copy && frame) {
        const m = boxMetrics(copy, frame);
        state.box = m.box;
        state.boxAspect = m.aspect;
      }
      if (extra?.setup) Object.assign(state, extra.setup(el, state));
      return state;
    },
    resize(state) {
      if (!state.copy || !state.frame) return;
      const m = boxMetrics(state.copy, state.frame);
      state.box = m.box;
      state.boxAspect = m.aspect;
    },
    draw(prog, state) {
      prog.f('uBox', ...state.box).f('uBoxAspect', state.boxAspect);
      extra?.draw?.(prog, state);
    },
  });

  const SCENES = {
    intro: {
      source: COMMON + INTRO,
      setup() { return {}; },
      resize() {},
      draw() {},
    },
    vanishtrans: {
      source: COMMON + TRANSLATE,
      setup(el) {
        const copy = el.querySelector('.story-copy');
        const frame = el.querySelector('[data-text-frame]');
        const source = el.dataset.source || 'Ideas, running.';
        const target = el.dataset.target || '让想法，运行起来。';
        const tex = glr.texture();
        const state = { copy, frame, source, target, tex, textAspect: 4, box: [0.1, 0.5, 0.8, 0.25], span: [0.1, 0.9, 0.1, 0.9], boxAspect: 4 };
        const upload = () => {
          if (disposed) return;
          const res = typesetPair(story, source, target, maxTex);
          tex.upload(res.canvas);
          state.textAspect = res.aspect;
          state.span = res.span;
          if (copy && frame) {
            const fitted = fitFrame(copy, frame, state.textAspect);
            state.box = fitted.box;
            state.boxAspect = fitted.aspect;
          }
        };
        upload();
        document.fonts?.ready.then(upload);
        return state;
      },
      resize(state) {
        if (!state.copy || !state.frame) return;
        const fitted = fitFrame(state.copy, state.frame, state.textAspect);
        state.box = fitted.box;
        state.boxAspect = fitted.aspect;
      },
      draw(prog, state) {
        glr.bindTexture(0, state.tex.id);
        prog.i('uText', 0)
          .f('uBox', ...state.box)
          .f('uSpan', ...state.span)
          .f('uBoxAspect', state.boxAspect);
      },
    },
    museum: frameScene(MUSEUM),
    piweb: frameScene(PIWEB, {
      setup() {
        const tex = glr.texture();
        const info = { treeTex: tex, treeAspect: 1 };
        const upload = () => {
          if (disposed) return;
          const c = buildTree();
          tex.upload(c);
          info.treeAspect = c.width / c.height;
        };
        upload();
        document.fonts?.ready.then(upload);
        return info;
      },
      draw(prog, state) {
        glr.bindTexture(0, state.treeTex.id);
        prog.i('uTree', 0)
          .f('uTreeAspect', state.treeAspect)
          .f('uLines', TREE_LINES.length);
      },
    }),
    community: frameScene(COMMUNITY),
    building: frameScene(BUILDING, {
      setup(el) {
        const weeks = Number(el.dataset.weeks) || 53;
        const levels = el.dataset.levels || '';
        const tex = glr.texture();
        tex.upload(buildLevels(weeks, levels), { nearest: true });
        return { levelsTex: tex, weeks };
      },
      draw(prog, state) {
        glr.bindTexture(0, state.levelsTex.id);
        prog.i('uLevels', 0).f('uWeeks', state.weeks);
      },
    }),
  };

  const acts = actEls.map(el => {
    const key = el.dataset.act;
    const def = SCENES[key];
    return {
      el,
      key,
      def,
      prog: null,
      state: def ? def.setup(el) : null,
      top: 0,
      height: 0,
      snap: 0,
    };
  });

  const ensureProg = act => {
    if (act.prog || !act.def) return act.prog;
    act.prog = glr.program(act.def.source);
    return act.prog;
  };

  let H = stage.clientHeight || innerHeight;
  let cw = 1, ch = 1;
  let dprUsed = 1, cellW = 9, cellH = 15;
  let scale = 1;

  const measure = () => {
    const storyTop = story.getBoundingClientRect().top + scrollY;
    const header = parseFloat(getComputedStyle(stage).top) || 0;
    H = stage.clientHeight || innerHeight;
    for (const act of acts) {
      act.top = storyTop + act.el.offsetTop;
      act.height = act.el.offsetHeight;
      act.snap = act.top - header;
      act.def?.resize(act.state);
    }
    dprUsed = Math.min(devicePixelRatio || 1, compact.matches ? 1 : 1.5);
    const cell = compact.matches ? [7, 12] : [9, 15];
    cellW = Math.max(2, Math.round(cell[0] * dprUsed));
    cellH = Math.max(2, Math.round(cell[1] * dprUsed));
    cw = Math.max(2, Math.round((stage.clientWidth || innerWidth) * dprUsed));
    ch = Math.max(2, Math.round(H * dprUsed));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
  };

  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(story);
  addEventListener('resize', measure, { passive: true });
  compact.addEventListener('change', measure);

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let mouseOn = 0, mouseOnTarget = 0;
  const onMove = e => {
    if (!fine.matches) return;
    ptr.tx = (e.clientX / Math.max(innerWidth, 1)) * 2 - 1;
    ptr.ty = 1 - (e.clientY / Math.max(innerHeight, 1)) * 2;
    const rect = stage.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const my = 1 - (e.clientY - rect.top) / Math.max(rect.height, 1);
    mouse.tx = mx * cw;
    mouse.ty = my * ch;
    mouseOnTarget = 1;
  };
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('mouseout', e => { if (!e.relatedTarget) mouseOnTarget = 0; });

  const findTarget = y => {
    let target = 0;
    for (let i = 0; i < acts.length; i++) {
      if (acts[i].snap - H * 0.5 <= y) target = i;
    }
    return target;
  };

  const currentU = (idx, now) => {
    const act = acts[idx];
    const cfg = PLAY[act?.key];
    if (!cfg) return 0;
    return cfg.hold * easeInOutCubic(sat((now - actStart) / cfg.dur));
  };

  let active = findTarget(scrollY);
  let prev = -1;
  let prevU = 0;
  let dir = 1;
  const startTime = performance.now();
  let transStart = 0;
  let actStart = startTime;

  const syncUI = (initial = false) => {
    acts.forEach((act, idx) => act.el.toggleAttribute('data-active', idx === active));
    dots.forEach((dot, idx) => {
      if (idx === active) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    const currentAct = acts[active];
    if (currentAct?.el.dataset.theme === 'night') story.dataset.night = '';
    else delete story.dataset.night;

    if (!(initial && currentAct?.key === 'intro')) {
      scrambleCaption(currentAct?.el.querySelector('.story-caption'));
    }
    if (currentAct?.key === 'building') {
      animateCount(currentAct.el.querySelector('[data-count-to]'));
    }
  };
  syncUI(true);

  let inView = story.getBoundingClientRect().bottom > 80;
  if (inView) story.dataset.inView = '';

  let firstDone = false;
  let precompiled = false;
  let terminalStarted = false;
  let frames = 0;
  let lastNow = 0;
  let emaDt = 16;
  let lastScaleChange = 0;

  const precompileNext = () => {
    if (disposed || precompiled) return;
    precompiled = true;
    const schedule = window.requestIdleCallback || (fn => setTimeout(fn, 120));
    acts.forEach((act, idx) => {
      if (idx === 0 || act.prog) return;
      schedule(() => {
        if (disposed) return;
        try { ensureProg(act); } catch (err) { off(err); }
      });
    });
  };

  const renderAct = (act, target, sw, sh, time, u, tilt) => {
    const prog = ensureProg(act);
    if (!prog) return;
    target.size(sw, sh);
    prog.use()
      .f('uRes', sw, sh)
      .f('uTime', time)
      .f('uU', u)
      .f('uPointer', ptr.x, ptr.y)
      .f('uTilt', ...tilt);
    act.def.draw(prog, act.state);
    glr.draw(target.framebuffer, sw, sh);
  };

  const tick = now => {
    raf = 0;
    if (disposed || !inView || document.hidden) return;

    if (lastNow) {
      const dt = Math.min(now - lastNow, 100);
      emaDt = emaDt * 0.9 + dt * 0.1;
      frames++;
      if (frames > 30 && now - lastScaleChange > 1000) {
        if (emaDt > 22 && scale > 0.5) {
          scale = Math.max(0.5, Math.round((scale - 0.1) * 10) / 10);
          lastScaleChange = now;
        } else if (emaDt < 14 && scale < 1) {
          scale = Math.min(1, Math.round((scale + 0.05) * 20) / 20);
          lastScaleChange = now;
        }
      }
    }
    lastNow = now;

    ptr.x += (ptr.tx - ptr.x) * 0.08;
    ptr.y += (ptr.ty - ptr.y) * 0.08;
    mouse.x += (mouse.tx - mouse.x) * 0.18;
    mouse.y += (mouse.ty - mouse.y) * 0.18;
    mouseOn += (mouseOnTarget - mouseOn) * 0.08;

    const target = findTarget(scrollY);
    if (target !== active) {
      prevU = currentU(active, now);
      prev = active;
      dir = target > active ? 1 : -1;
      active = target;
      transStart = now;
      actStart = now + TRANS * 0.35;
      syncUI(false);
    }

    const sw = Math.max(2, Math.round(cw * scale));
    const sh = Math.max(2, Math.round(ch * scale));
    const time = (now - startTime) * 0.001;
    const uAct = currentU(active, now);
    const tilt = fine.matches ? [ptr.x * 0.18, ptr.y * 0.14] : [Math.sin(time * 0.35) * 0.05, 0.10];

    const drawComposite = (texA, texB, darkA, darkB, k, d) => {
      glr.bindTexture(0, texA);
      glr.bindTexture(1, texB);
      glr.bindTexture(2, glyphTex.id);
      compositeProg.use()
        .f('uRes', cw, ch)
        .f('uTime', time)
        .f('uU', uAct)
        .f('uPointer', ptr.x, ptr.y)
        .i('uA', 0)
        .i('uB', 1)
        .i('uGlyphs', 2)
        .f('uGlyphCount', RAMP.length)
        .f('uCell', cellW, cellH)
        .f('uMouse', mouse.x, mouse.y)
        .f('uMouseOn', mouseOn)
        .f('uAscii', 1)
        .f('uDpr', dprUsed)
        .f('uDarkA', darkA)
        .f('uDarkB', darkB)
        .f('uK', k)
        .f('uDir', d);
      glr.draw(null, cw, ch);
    };

    const isDarkAct = idx => acts[idx]?.el.dataset.theme === 'night' ? 1 : 0;

    try {
      if (prev >= 0) {
        const k = smoothstep(0, 1, (now - transStart) / TRANS);
        const prevCfg = PLAY[acts[prev]?.key];
        const uPrev = (dir > 0 && prevCfg?.exit) ? prevU + (1 - prevU) * k : prevU;
        renderAct(acts[prev], targetA, sw, sh, time, uPrev, tilt);
        renderAct(acts[active], targetB, sw, sh, time, uAct, tilt);
        drawComposite(targetA.texture, targetB.texture, isDarkAct(prev), isDarkAct(active), k, dir);

        if (k >= 1) prev = -1;
      } else {
        const dAct = isDarkAct(active);
        renderAct(acts[active], targetA, sw, sh, time, uAct, tilt);
        drawComposite(targetA.texture, targetA.texture, dAct, dAct, 0, 1);
      }

      if (!firstDone) {
        firstDone = true;
        story.dataset.gl = 'on';
        document.documentElement.dataset.storySnap = '';
        if (!terminalStarted) {
          terminalStarted = true;
          typeTerminal(story.querySelector('.story-terminal'), () => disposed);
        }
        precompileNext();
      }
    } catch (err) {
      off(err);
      return;
    }

    raf = requestAnimationFrame(tick);
  };

  const sync = () => {
    if (disposed) return;
    const shouldRun = !reduced.matches && inView && !document.hidden;
    if (shouldRun && !raf) {
      lastNow = 0;
      raf = requestAnimationFrame(tick);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView) story.dataset.inView = '';
      else delete story.dataset.inView;
      sync();
    }, { rootMargin: '-80px 0px 0px 0px', threshold: 0 }).observe(story);
  }
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (reduced.matches) off(); });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    off();
  });

  sync();
}
