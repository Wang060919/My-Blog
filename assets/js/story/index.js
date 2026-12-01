import { createRenderer } from './gl.js';
import { COMMON, INTRO, TRANSLATE, COMPOSITE } from './shaders.js';

const sat = v => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = sat((x - a) / Math.max(b - a, 1e-5));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const PLAY = {
  intro: { dur: 2400, hold: 0.4, exit: true },
  vanishtrans: { dur: 3600, hold: 1, exit: false },
};
const TRANS = 900;

const RAMP = ' .:-=+*#%@';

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

function fitFrame(copy, frame, textAspect) {
  const cw = copy.clientWidth || innerWidth;
  const ch = copy.clientHeight || innerHeight;
  const fw = frame.offsetWidth || cw * 0.8;
  const fh = frame.offsetHeight || ch * 0.24;
  const fx = frame.offsetLeft;
  const fy = frame.offsetTop;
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

export function initStory(reduced) {
  const story = document.querySelector('[data-story]');
  if (!story) return;

  const canvas = story.querySelector('.story-canvas');
  const stage = story.querySelector('.story-stage');
  const actEls = Array.from(story.querySelectorAll('.story-act'));
  const dots = Array.from(story.querySelectorAll('.story-dots a'));
  if (!canvas || !stage || !actEls.length) {
    story.dataset.gl = 'off';
    return;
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

  dots.forEach(dot => {
    dot.addEventListener('click', event => {
      event.preventDefault();
      const id = dot.getAttribute('href')?.slice(1);
      const target = id && document.getElementById(id);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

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

  const syncUI = () => {
    acts.forEach((act, idx) => act.el.toggleAttribute('data-active', idx === active));
    dots.forEach((dot, idx) => {
      if (idx === active) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
  };
  syncUI();

  let inView = story.getBoundingClientRect().bottom > 80;
  if (inView) story.dataset.inView = '';

  let firstDone = false;
  let precompiled = false;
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

  const renderAct = (act, target, sw, sh, time, u) => {
    const prog = ensureProg(act);
    if (!prog) return;
    target.size(sw, sh);
    prog.use()
      .f('uRes', sw, sh)
      .f('uTime', time)
      .f('uU', u)
      .f('uPointer', ptr.x, ptr.y);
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
      syncUI();
    }

    const sw = Math.max(2, Math.round(cw * scale));
    const sh = Math.max(2, Math.round(ch * scale));
    const time = (now - startTime) * 0.001;
    const uAct = currentU(active, now);

    const drawComposite = (texA, texB, k, d) => {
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
        .f('uK', k)
        .f('uDir', d);
      glr.draw(null, cw, ch);
    };

    try {
      if (prev >= 0) {
        const k = smoothstep(0, 1, (now - transStart) / TRANS);
        const prevCfg = PLAY[acts[prev]?.key];
        const uPrev = (dir > 0 && prevCfg?.exit) ? prevU + (1 - prevU) * k : prevU;
        renderAct(acts[prev], targetA, sw, sh, time, uPrev);
        renderAct(acts[active], targetB, sw, sh, time, uAct);
        drawComposite(targetA.texture, targetB.texture, k, dir);

        if (k >= 1) prev = -1;
      } else {
        renderAct(acts[active], targetA, sw, sh, time, uAct);
        drawComposite(targetA.texture, targetA.texture, 0, 1);
      }

      if (!firstDone) {
        firstDone = true;
        story.dataset.gl = 'on';
        document.documentElement.dataset.storySnap = '';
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
