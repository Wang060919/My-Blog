// Procedural GLSL ES 3.00 fragment shaders for the homepage scroll story.

export const COMMON = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes;
uniform float uTime, uU;
uniform vec2 uPointer;

float sat(float x) { return clamp(x, 0., 1.); }
vec3 sat3(vec3 x) { return clamp(x, 0., 1.); }

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1., 0.));
  float c = hash12(i + vec2(0., 1.));
  float d = hash12(i + vec2(1., 1.));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  const mat2 rot = mat2(.8, .6, -.6, .8);
  float v = 0., a = .5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    a *= .5;
  }
  return v / .96875;
}

vec3 paperAt(vec2 p) {
  float fiber = vnoise(vec2(p.x * 220., p.y * 26.)) * .6
              + vnoise(vec2(p.x * 60. + 3., p.y * 9.)) * .4 - .5;
  float sheet = fbm(p * 2.2 + 4.) - .5;
  return vec3(.988, .980, .968) - fiber * .018 - sheet * .012;
}
`;

export const INTRO = `
float voronoiEdge(vec2 x, float t) {
  vec2 n = floor(x), f = fract(x);
  float d1 = 8., d2 = 8.;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = .5 + .42 * sin(t * .7 + 6.2831853 * hash22(n + g));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

void main() {
  float ar = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(ar, 1.);
  float px = 1. / uRes.y;
  float t = uTime;

  float gather = smoothstep(.42, .95, uU);
  float level = mix(-.30, -.14, smoothstep(0., .45, uU));
  level = mix(level, -.02, gather);

  float x = p.x + uPointer.x * .02;
  float wave = .045 * sin(x * 2.3 + t * .42)
             + .030 * sin(x * 5.1 - t * .63 + 1.3)
             + .012 * sin(x * 11. - t * 1.1);
  float surface = level + (1. - gather) * wave + uPointer.y * .008 * (1. - gather);

  float below = max(0., surface - p.y);
  float above = max(0., p.y - surface);
  float waterMask = smoothstep(px * 2., -px * 2., p.y - surface);

  vec3 col = paperAt(p);

  // Domain-warped Voronoi caustics inside the water layer.
  vec2 warp = vec2(fbm(p * 2. + t * .07), fbm(p * 2. - t * .05 + 5.2)) * .7;
  vec2 cw = vec2(p.x * 3.2, p.y * 4.6) + warp + uPointer * .06;
  float ca1 = pow(sat(1. - voronoiEdge(cw, t) * 2.4), 3.2);
  float ca2 = pow(sat(1. - voronoiEdge(cw * 1.85 + 3.1, -t * 1.1) * 2.6), 3.5);
  float ca = (ca1 * .65 + ca2 * .45) * smoothstep(0., .10, below + .02);

  vec3 waterCol = mix(vec3(.80, .87, .93), vec3(.46, .62, .78), sat(below * 2.2));
  waterCol += ca * vec3(.30, .27, .20);
  col = mix(col, waterCol, waterMask * (1. - gather));

  // Soft misty haze rising just above the waterline.
  float haze = exp(-above * 7.) * .28 * (1. - gather) * (1. - waterMask);
  col = mix(col, vec3(.86, .91, .96), haze);

  // Crisp waterline that condenses into the running thread.
  float d = abs(p.y - surface);
  float line = smoothstep(px * 1.9, px * .4, d);
  col = mix(col, vec3(.29, .45, .62), line * mix(.85, .32, gather));

  // Condensing pulse traveling across the condensed thread.
  float headX = mix(-.8 * ar, .8 * ar, smoothstep(.5, 1., uU));
  float behind = headX - p.x;
  float tail = behind >= 0. ? exp(-behind * 2.4) : exp(behind * 80.);
  float glow = exp(-d / (px * 7.)) * tail * gather;
  col = mix(col, vec3(.22, .45, .80), sat(glow));

  float core = smoothstep(px * 2.2, px * .4, d) * tail * gather;
  col = mix(col, vec3(.96, .98, 1.), core * .7);

  float headDist = length(p - vec2(headX, surface));
  float halo = exp(-headDist * 9.) * gather * .45;
  col = mix(col, vec3(.62, .76, .93), halo);

  float lineGap = smoothstep(px * 3., px * 9., d);
  o = vec4(sat3(col), waterMask * (1. - gather) * lineGap);
}
`;

export const TRANSLATE = `
uniform sampler2D uText;
uniform vec4 uBox;
uniform vec4 uSpan;
uniform float uBoxAspect;

float glyph(vec2 q, int ch) {
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 0.;
  vec2 t = texture(uText, q).rg;
  return ch == 0 ? t.r : t.g;
}

float field(vec2 b, float seed) {
  return fbm(b * vec2(uBoxAspect, 1.) * 4. + seed) * .55 + b.x * .45;
}

void main() {
  float ar = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(ar, 1.);
  vec3 col = paperAt(p);

  vec2 b = (vUv - uBox.xy) / uBox.zw;
  vec2 bpx = 1. / max(uBox.zw * uRes, vec2(1.));
  float u = uU;

  // Phase 1: selection sweep and blinking caret across source text.
  float sweep = smoothstep(.04, .30, u);
  float selX = mix(uSpan.x, uSpan.y, sweep);
  float selFade = 1. - smoothstep(.34, .46, u);
  float rectX = smoothstep(uSpan.x - bpx.x, uSpan.x + bpx.x, b.x)
              * smoothstep(selX + bpx.x, selX - bpx.x, b.x);
  float rectY = smoothstep(.16 - bpx.y, .16 + bpx.y, b.y)
              * smoothstep(.88 + bpx.y, .88 - bpx.y, b.y);
  float selMask = rectX * rectY * selFade * smoothstep(0., .02, sweep);
  col = mix(col, vec3(.74, .82, .91), selMask * .62);

  float blink = u < .30 ? 1. : step(.5, fract(uTime * 2.));
  float caretShow = smoothstep(.02, .05, u) * (1. - step(.34, u));
  float caretMask = smoothstep(bpx.x * 1.5, bpx.x * .3, abs(b.x - selX)) * rectY * caretShow * blink;

  // Phase 2: source ink dissolves along directional fbm noise and lifts as grains.
  float disA = smoothstep(.30, .66, u);
  float thA = mix(-.05, 1.05, disA);
  float dA = field(b, 3.) - thA;
  float gA = glyph(b, 0);
  float solidA = gA * smoothstep(-.01, .01, dA);
  float rimA = gA * exp(-abs(dA) * 70.) * smoothstep(0., .08, disA) * (1. - smoothstep(.88, 1., disA));

  vec2 fuv = b * vec2(uBoxAspect, 1.) * 3.;
  float ageA = sat(-dA * 2.5);
  vec2 flowA = vec2(fbm(fuv + 11.) - .42, .45 + fbm(fuv + 23.) * .65);
  vec2 src = b - vec2(flowA.x / uBoxAspect, flowA.y) * ageA * .5;
  float gSrc = glyph(src, 0);
  float grainPatA = step(.55, hash12(floor(src * vec2(uBoxAspect, 1.) * 260.)));
  float grainA = gSrc * grainPatA * (1. - ageA) * smoothstep(0., .06, ageA) * smoothstep(0., .05, disA);

  // Phase 3: target Chinese glyphs coalesce from settling grains.
  float formB = smoothstep(.50, .92, u);
  float thB = mix(-.05, 1.05, formB);
  float dB = thB - field(b, 17.);
  float gB = glyph(b, 1);
  float solidB = gB * smoothstep(-.01, .01, dB);
  float rimB = gB * exp(-abs(dB) * 70.) * smoothstep(0., .08, formB) * (1. - smoothstep(.90, 1., formB));

  float ageB = sat(-dB * 2.5);
  vec2 flowB = vec2(fbm(fuv + 41.) - .42, .45 + fbm(fuv + 57.) * .65);
  vec2 dst = b - vec2(flowB.x / uBoxAspect, flowB.y) * ageB * .45;
  float gDst = glyph(dst, 1);
  float grainPatB = step(.55, hash12(floor(dst * vec2(uBoxAspect, 1.) * 260.)));
  float grainB = gDst * grainPatB * (1. - ageB) * smoothstep(0., .06, ageB) * smoothstep(0., .15, formB);

  // Phase 4: quiet blue underline under the translated phrase.
  float ulProg = smoothstep(.88, 1., u);
  float ulEnd = mix(uSpan.z, uSpan.w, ulProg);
  float ulX = smoothstep(uSpan.z - bpx.x, uSpan.z + bpx.x, b.x)
            * smoothstep(ulEnd + bpx.x, ulEnd - bpx.x, b.x);
  float ulY = smoothstep(bpx.y * 2.2, bpx.y * .5, abs(b.y - .12));
  float ulMask = ulX * ulY * smoothstep(0., .03, ulProg);

  vec3 ink = vec3(.149, .145, .118);
  vec3 blue = vec3(.24, .42, .66);
  float inkAlpha = sat(max(solidA, solidB) + (grainA + grainB) * .85);
  vec3 inkCol = mix(ink, blue, sat((rimA + rimB) * .9 + (grainA + grainB) * .45));
  col = mix(col, inkCol, inkAlpha);
  col = mix(col, vec3(.22, .45, .80), caretMask);
  col = mix(col, vec3(.29, .45, .62), ulMask * .85);

  float smokeA = gSrc * (1. - ageA) * smoothstep(0., .06, ageA) * smoothstep(0., .05, disA);
  float smokeB = gDst * (1. - ageB) * smoothstep(0., .06, ageB) * smoothstep(0., .15, formB);
  float mask = sat((smokeA + smokeB) * 1.6) * (1. - sat(max(solidA, solidB) * 4.));
  o = vec4(sat3(col), mask);
}
`;

export const COMPOSITE = `
uniform sampler2D uA, uB, uGlyphs;
uniform float uK, uDir, uGlyphCount, uAscii, uMouseOn, uDpr;
uniform vec2 uCell, uMouse;
const vec3 PAPER = vec3(.985, .977, .965);

vec4 sceneAt(vec2 uv, out float seamD) {
  seamD = 1e3;
  if (uK <= 0.) return texture(uA, uv);
  float ar = uRes.x / uRes.y;
  float wobble = (fbm(vec2(uv.y * 4.5, uTime * .35)) - .5) * .055;
  float s = (uDir >= 0. ? mix(-.15, 1.15, uK) : mix(1.15, -.15, uK)) + wobble;
  float dx = uv.x - s;
  seamD = dx;
  float band = exp(-abs(dx) * ar * 30.);
  vec2 ruv = vec2(clamp(uv.x - sign(dx) * band * .012, 0., 1.), uv.y);
  float pickB = smoothstep(1.5 / uRes.x, -1.5 / uRes.x, dx * sign(uDir + .5));
  return mix(texture(uA, ruv), texture(uB, ruv), pickB);
}

void main() {
  float ar = uRes.x / uRes.y;
  float env = sin(3.14159265 * sat(uK));
  float seamD, seamC;
  vec4 s = sceneAt(vUv, seamD);
  vec3 col = s.rgb;

  vec2 frag = vUv * uRes;
  vec2 cellId = floor(frag / uCell);
  vec2 cellUv = fract(frag / uCell);
  vec2 cuv = (cellId + .5) * uCell / uRes;
  vec4 sc = sceneAt(cuv, seamC);

  float seamMask = uK > 0. ? exp(-abs(seamC) * ar * 9.) * env : 0.;
  float mask = sat(max(sc.a, seamMask)) * uAscii;
  float dev = sat(dot(PAPER - sc.rgb, vec3(.333)) * 3.2 + length(sc.rgb - PAPER) * 1.2);
  float level = sat(dev * .8 + mask * .2);

  float amb = smoothstep(.56, .86, fbm(cellId * vec2(.07, .11) + vec2(0., -uTime * .18)));
  float lens = uMouseOn * exp(-length(frag - uMouse) / (150. * uDpr));
  float ambLevel = sat(amb * .45 + lens * .55);

  float lvl = mask > .02 ? level : ambLevel;
  float flick = step(.985, hash12(cellId + floor(uTime * 8.)));
  float idx = clamp(floor(lvl * (uGlyphCount - 1.) + .5 + flick), 0., uGlyphCount - 1.);
  float g = texture(uGlyphs, vec2((idx + cellUv.x) / uGlyphCount, cellUv.y)).r;

  vec3 base = mix(PAPER, sc.rgb, .22);
  vec3 inkC = mix(vec3(.43, .60, .78), vec3(.18, .34, .54), dev);
  col = mix(col, mix(base, inkC, g), mask);

  float ambAlpha = (amb * .07 + lens * .38) * (1. - mask) * uAscii;
  col = mix(col, mix(vec3(.40, .45, .50), vec3(.24, .45, .75), lens), g * ambAlpha);

  if (uK > 0.) {
    float glow = exp(-abs(seamD) * ar * 55.) * env;
    col = mix(col, vec3(.36, .56, .82), sat(glow * .78));
    float core = smoothstep(2. / uRes.x, 0., abs(seamD)) * env;
    col = mix(col, vec3(1.), core * .85);
  }

  vec2 vc = vUv - .5;
  col *= 1. - dot(vc, vc) * .12;
  col += (hash12(floor(vUv * uRes) + floor(uTime * 24.) * 13.1) - .5) * .018;
  o = vec4(sat3(col), 1.);
}
`;
