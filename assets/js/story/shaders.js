// Procedural GLSL ES 3.00 fragment shaders for the homepage scroll story.

export const COMMON = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes, uPointer, uTilt;
uniform float uTime, uU;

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

float sdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r;
}

// Projective warp of box coords: a plane rotated slightly by uTilt, seen in perspective.
vec2 tiltBox(vec2 b, float aspect) {
  float effA = min(aspect, 2.2);
  vec2 c = (b - .5) * vec2(effA, 1.);
  float w = max(.5, 1. + (c.x * uTilt.x + c.y * uTilt.y) * .9);
  return (c / w) / vec2(effA, 1.) + .5;
}

float tiltShade(vec2 b, float aspect) {
  float effA = min(aspect, 2.2);
  vec2 c = (b - .5) * vec2(effA, 1.);
  return clamp(1. - (c.x * uTilt.x + c.y * uTilt.y) * .35, .92, 1.05);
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

  // Perspective-receding Voronoi caustics inside the water layer.
  vec2 warp = vec2(fbm(p * 2. + t * .07), fbm(p * 2. - t * .05 + 5.2)) * .7;
  float z = .55 + below * 2.4;
  vec2 cw = vec2((p.x + uTilt.x * .25 / z) / z * 2.2, 1.6 / z) + warp + uPointer * .06;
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

  vec2 b = tiltBox((vUv - uBox.xy) / uBox.zw, uBoxAspect);
  float shade = tiltShade(b, uBoxAspect);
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
  col = mix(col, vec3(.74, .82, .91) * shade, selMask * .62);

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
  vec3 inkCol = mix(ink, blue, sat((rimA + rimB) * .9 + (grainA + grainB) * .45)) * shade;
  col = mix(col, inkCol, inkAlpha);
  col = mix(col, vec3(.22, .45, .80) * shade, caretMask);
  col = mix(col, vec3(.29, .45, .62) * shade, ulMask * .85);

  float smokeA = gSrc * (1. - ageA) * smoothstep(0., .06, ageA) * smoothstep(0., .05, disA);
  float smokeB = gDst * (1. - ageB) * smoothstep(0., .06, ageB) * smoothstep(0., .15, formB);
  float mask = sat((smokeA + smokeB) * 1.6) * (1. - sat(max(solidA, solidB) * 4.));
  o = vec4(sat3(col), mask);
}
`;

export const MUSEUM = `
uniform vec4 uBox;
uniform float uBoxAspect;

float relicShape(vec2 sp, int id) {
  if (id == 0) return sdBox(sp, vec2(.18, .22), .02);
  if (id == 1) return length(sp - vec2(0., -.02)) - .18;
  if (id == 2) return min(sdBox(sp, vec2(.22, .14), .03), length(sp) - .10);
  if (id == 3) return sdBox(sp - vec2(0., .02), vec2(.16, .20), .04);
  if (id == 4) return min(length(sp - vec2(-.07, .02)) - .09, sdBox(sp - vec2(.09, -.02), vec2(.13, .04), .01));
  return sdBox(sp, vec2(.17, .17), .03);
}

void main() {
  float ar = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(ar, 1.);
  vec3 col = paperAt(p);

  vec2 b = tiltBox((vUv - uBox.xy) / uBox.zw, uBoxAspect);
  float shade = tiltShade(b, uBoxAspect);
  vec2 q = vec2(b.x * uBoxAspect, b.y);
  float qpx = 1. / max(uBox.w * uRes.y, 1.);
  vec2 shOff = vec2(-uTilt.x, -uTilt.y - .6) * .035;

  float cabW = min(uBoxAspect * .92, 1.08);
  float cabH = min(.68, cabW / 1.48);
  vec2 cabC = vec2(uBoxAspect * .5, .56);

  float dCab = sdBox(q - cabC, vec2(cabW, cabH) * .5, .022);
  float dCabSh = sdBox(q - cabC - shOff, vec2(cabW, cabH) * .5, .022);
  float inCab = smoothstep(qpx * 1.5, -qpx * 1.5, dCab);
  col *= 1. - exp(-max(dCabSh, 0.) * 32.) * .22 * (1. - inCab);

  float grain = fbm(vec2(q.x * 2., q.y * 40.)) - .5;
  vec3 walnut = (vec3(.36, .24, .16) + grain * .10) * shade;
  float cabBevel = exp(-abs(dCab) / (qpx * 2.8)) * .28;
  col = mix(col, walnut + vec3(.14, .11, .08) * cabBevel, inCab);

  float pad = .03 * min(cabW, cabH);
  float div = .024 * min(cabW, cabH);
  float iw = cabW - pad * 2.;
  float ih = cabH - pad * 2.;
  float cw = (iw - div * 2.) / 3.;
  float ch = (ih - div) / 2.;
  float ix0 = cabC.x - iw * .5;
  float iyTop = cabC.y + ih * .5;

  float mask = 0.;
  for (int i = 0; i < 6; i++) {
    int ci = i % 3;
    int ri = i / 3;
    vec2 cc = vec2(ix0 + cw * .5 + float(ci) * (cw + div), iyTop - ch * .5 - float(ri) * (ch + div));
    vec2 hc = vec2(cw, ch) * .5;
    float dCell = sdBox(q - cc, hc, .008);
    float inCell = smoothstep(qpx * 1.5, -qpx * 1.5, dCell);
    float cellBevel = exp(-abs(dCell) / (qpx * 2.5)) * .22;
    col = mix(col, col + vec3(.14, .11, .08), cellBevel * inCab);

    if (inCell > .001) {
      float lit = smoothstep(float(i) * .1, float(i) * .1 + .2, uU);
      vec2 bc = cc - uTilt * .06 * vec2(cw, ch);
      vec2 hb = hc * .74;
      float dBack = sdBox(q - bc, hb, .005);
      float inBack = smoothstep(qpx * 1.4, -qpx * 1.4, dBack);
      float backSeam = exp(-abs(dBack) / (qpx * 1.8)) * .35;

      // Recessed inner side walls shaded by facing direction.
      vec2 rel = (q - bc) / hb;
      float wallY = mix(.72, 1.12, smoothstep(-.03, .03, rel.y));
      float wallX = mix(.86, .95, smoothstep(-.03, .03, rel.x));
      float wallMult = mix(wallX, wallY, smoothstep(-.03, .03, abs(rel.y) - abs(rel.x)));
      vec3 wallCol = (vec3(.23, .16, .12) + grain * .02) * wallMult;
      vec2 cuWall = (q - cc) / (hc * 2.) + .5;
      float wallCone = exp(-pow((cuWall.x - .5) * 1.35, 2.) * 6.) * exp(-max(1. - cuWall.y, 0.) * 2.3) * lit;
      wallCol += vec3(.98, .86, .62) * wallCone * .24;

      // Back wall carries relic, spotlight and floating dust motes.
      vec2 cu = (q - bc) / (hb * 2.) + .5;
      vec3 backCol = vec3(.17, .12, .09) + grain * .02;
      float dRelic = relicShape((cu - vec2(.5, .44)) * vec2(cw / ch, 1.), i);
      float inRelic = smoothstep(.015, -.015, dRelic);
      backCol = mix(backCol, vec3(.27, .20, .15), inRelic * (.35 + .65 * lit));

      vec2 sp = vec2((cu.x - .5) * 1.35, 1. - cu.y);
      float cone = exp(-sp.x * sp.x * 7.5) * exp(-max(sp.y, 0.) * 2.1) * lit;
      backCol += vec3(.98, .86, .62) * cone * .58;

      vec2 dg = cu * vec2(8., 10.) + vec2(float(i) * 3.1, -uTime * .30);
      vec2 did = floor(dg), df = fract(dg);
      vec2 dp = .2 + .6 * hash22(did);
      float tw = .5 + .5 * sin(uTime * 2.2 + hash12(did) * 6.2831);
      float mote = smoothstep(.18, .02, length(df - dp)) * tw * step(.58, hash12(did + 9.7)) * lit;
      backCol += vec3(1., .92, .72) * mote * .42;

      vec3 inner = mix(wallCol, backCol, inBack) * (1. - backSeam) * shade;
      col = mix(col, inner, inCell);
      mask = max(mask, inCell * sat(mix(wallCone * .7, cone * 1.1, inBack)) * .9);
    }
  }

  // Cream exhibition placard sliding up below the cabinet.
  float placU = smoothstep(.72, .90, uU);
  if (placU > .001) {
    vec2 placC = vec2(cabC.x, cabC.y - cabH * .5 - .095 - (1. - placU) * .03);
    vec2 placS = vec2(cabW * .54, .085);
    float dPlac = sdBox(q - placC, placS * .5, .008);
    float dPlacSh = sdBox(q - placC - shOff * .5, placS * .5, .008);
    float inPlac = smoothstep(qpx * 1.5, -qpx * 1.5, dPlac) * placU;
    col *= 1. - exp(-max(dPlacSh, 0.) * 38.) * .14 * placU * (1. - inPlac);
    float placBorder = exp(-abs(dPlac) / (qpx * 1.4)) * .16 * placU;
    vec2 pu = (q - placC) / placS + .5;
    float bar1 = smoothstep(.015, -.015, sdBox(pu - vec2(.36, .64), vec2(.24, .07), .02));
    float bar2 = smoothstep(.015, -.015, sdBox(pu - vec2(.44, .36), vec2(.32, .05), .015));
    vec3 placCol = vec3(.96, .93, .86);
    placCol = mix(placCol, vec3(.44, .41, .38), bar1 * .75);
    placCol = mix(placCol, vec3(.64, .61, .57), bar2 * .65);
    col = mix(col, placCol * shade, inPlac);
    col = mix(col, vec3(.75, .71, .64) * shade, placBorder);
    mask *= 1. - inPlac;
  }

  o = vec4(sat3(col), sat(mask));
}
`;

export const PIWEB = `
uniform vec4 uBox;
uniform float uBoxAspect;
uniform sampler2D uTree;
uniform float uTreeAspect, uLines;

void main() {
  float ar = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(ar, 1.);
  vec3 col = paperAt(p);

  vec2 b = tiltBox((vUv - uBox.xy) / uBox.zw, uBoxAspect);
  float shade = tiltShade(b, uBoxAspect);
  vec2 q = vec2(b.x * uBoxAspect, b.y);
  float qpx = 1. / max(uBox.w * uRes.y, 1.);
  float u = uU;
  vec2 shOff = vec2(-uTilt.x, -uTilt.y - .6) * .035;

  float lw = .46 * uBoxAspect;
  float rw = .46 * uBoxAspect;
  float pTop = .92, pBot = .08, ph = pTop - pBot;
  vec2 leftC = vec2(lw * .5, .5);
  vec2 rightC = vec2(uBoxAspect - rw * .5, .5);

  float dLeft = sdBox(q - leftC, vec2(lw, ph) * .5, .022);
  float dRight = sdBox(q - rightC, vec2(rw, ph) * .5, .022);
  float inLeft = smoothstep(qpx * 1.5, -qpx * 1.5, dLeft);
  float inRight = smoothstep(qpx * 1.5, -qpx * 1.5, dRight);

  float dLeftSh = sdBox(q - leftC - shOff, vec2(lw, ph) * .5, .022);
  float dRightSh = sdBox(q - rightC - shOff, vec2(rw, ph) * .5, .022);
  col *= 1. - exp(-max(min(dLeftSh, dRightSh), 0.) * 36.) * .14 * (1. - max(inLeft, inRight));

  float borderL = exp(-abs(dLeft) / (qpx * 1.2));
  float borderR = exp(-abs(dRight) / (qpx * 1.2));
  vec3 panelBg = vec3(.955, .948, .935) * shade;
  vec3 panelEdge = vec3(.86, .84, .80) * shade;
  col = mix(col, panelBg, max(inLeft, inRight));
  col = mix(col, panelEdge, sat(max(borderL, borderR) * .85));

  // Left panel: monospace file tree typed line by line.
  float tPad = .04 * min(lw, ph);
  float avW = lw - tPad * 2.;
  float avH = ph - tPad * 2.;
  float tw = avW;
  float th = tw / max(uTreeAspect, .1);
  if (th > avH) { th = avH; tw = th * uTreeAspect; }
  vec2 tOrig = vec2(tPad, pTop - tPad - th);
  vec2 tuv = (q - tOrig) / vec2(tw, th);
  float line3Y = tOrig.y + th * (1. - 3.5 / uLines);

  if (tuv.x >= 0. && tuv.x <= 1. && tuv.y >= 0. && tuv.y <= 1.) {
    float L = clamp(floor((1. - tuv.y) * uLines), 0., uLines - 1.);
    float hlOn = smoothstep(.38, .46, u) * (1. - smoothstep(.76, .92, u));
    if (abs(L - 3.) < .5) {
      col = mix(col, vec3(.74, .82, .91) * shade, hlOn * .68 * inLeft);
    }
    float show = smoothstep((L + tuv.x) / uLines - .02, (L + tuv.x) / uLines + .02, u * 1.6);
    float inkA = texture(uTree, tuv).r * show * inLeft;
    col = mix(col, vec3(.15, .145, .12) * shade, inkA);
  }

  // Right panel: bottom input box + three streaming agent bubbles.
  float rPad = .045 * min(rw, ph);
  float rInW = rw - rPad * 2.;
  vec2 inputC = vec2(rightC.x, pBot + rPad + .06);
  vec2 inputS = vec2(rInW, .11);
  float dIn = sdBox(q - inputC, inputS * .5, .016);
  col = mix(col, vec3(.988, .984, .975) * shade, smoothstep(qpx * 1.5, -qpx * 1.5, dIn) * inRight);
  col = mix(col, panelEdge, exp(-abs(dIn) / (qpx * 1.1)) * .9 * inRight);

  float mask = 0.;
  for (int i = 0; i < 3; i++) {
    float t0 = .68 + float(i) * .08;
    float vis = smoothstep(t0, t0 + .08, u);
    if (vis > .001) {
      float bh = i == 2 ? .18 : .125;
      float bw = i == 1 ? rInW * .78 : rInW * .90;
      float by = pTop - rPad - .085 - float(i) * .185 - (1. - vis) * .025;
      vec2 bc = vec2(rightC.x - (rInW - bw) * .5, by);
      float dB = sdBox(q - bc, vec2(bw, bh) * .5, .018);
      float inB = smoothstep(qpx * 1.5, -qpx * 1.5, dB) * vis * inRight;
      col = mix(col, vec3(.90, .92, .95) * shade, inB);

      vec2 bu = (q - bc) / vec2(bw, bh) + .5;
      float streamProg = i == 2 ? smoothstep(.82, .99, u) : 1.;
      float linesCount = i == 2 ? 3. : 2.;
      for (int li = 0; li < 3; li++) {
        if (float(li) >= linesCount) break;
        float rowProg = i == 2 ? sat((streamProg * 3. - float(li))) : 1.;
        float ly = .70 - float(li) * (i == 2 ? .22 : .34);
        float fullLen = li == 2 ? .52 : (li == 1 ? .78 : .84);
        float curLen = fullLen * rowProg;
        if (curLen > .02) {
          float dBar = sdBox(bu - vec2(.08 + curLen * .5, ly), vec2(curLen * .5, .055), .02);
          float inBar = smoothstep(.015, -.015, dBar) * inB;
          col = mix(col, vec3(.45, .52, .61) * shade, inBar * .78);
          if (i == 2 && rowProg > 0. && streamProg < 1.) {
            mask = max(mask, inBar * .85);
          }
        }
      }
    }
  }

  // Elevated reference chip casting a deeper shadow while traveling to chat input.
  float chipFade = smoothstep(.48, .53, u);
  if (chipFade > .001) {
    float cp = smoothstep(.50, .74, u);
    float chipLift = sin(3.14159265 * cp);
    vec2 chipA = vec2(tOrig.x + tw * .52, line3Y);
    vec2 chipB = vec2(inputC.x - inputS.x * .26, inputC.y);
    vec2 chipP = mix(chipA, chipB, cp) + vec2(0., chipLift * .12);
    vec2 chipS = vec2(.13 * uBoxAspect, .05) * (1. + .08 * chipLift);
    float dChip = sdBox(q - chipP, chipS * .5, .016);
    float inChip = smoothstep(qpx * 1.5, -qpx * 1.5, dChip) * chipFade;
    float dChipSh = sdBox(q - chipP - shOff * (1. + chipLift), chipS * .5, .016);
    col *= 1. - exp(-max(dChipSh, 0.) * 32.) * .22 * chipFade * (1. - inChip);
    col = mix(col, vec3(.24, .42, .66) * shade, inChip);
    vec2 cu = (q - chipP) / chipS + .5;
    float chipBar = smoothstep(.02, -.02, sdBox(cu - vec2(.5, .5), vec2(.32, .12), .05));
    col = mix(col, vec3(.94, .96, 1.) * shade, chipBar * inChip * .85);
  }

  o = vec4(sat3(col), sat(mask));
}
`;

export const COMMUNITY = `
uniform vec4 uBox;
uniform float uBoxAspect;

vec2 nodePosZ(vec2 c, out float z) {
  z = hash12(c + 11.);
  return c + .2 + .6 * hash22(c) + uTilt * (z - .5) * 1.2;
}

void main() {
  vec3 col = mix(vec3(.055, .07, .11), vec3(.09, .115, .17), sat(vUv.y));

  vec2 b = tiltBox((vUv - uBox.xy) / uBox.zw, uBoxAspect);
  float shade = tiltShade(b, uBoxAspect);
  vec2 q = vec2(b.x * uBoxAspect, b.y);
  float inBox = step(0., b.x) * step(b.x, 1.) * step(0., b.y) * step(b.y, 1.);

  // Faint twinkling stars shifting softly with tilt.
  vec2 starGrid = (vUv + uTilt * .3 * .02) * uRes * .45;
  vec2 sid = floor(starGrid), sf = fract(starGrid);
  if (hash12(sid) > .993) {
    vec2 sp = .25 + .5 * hash22(sid + 1.3);
    float tw = .4 + .6 * sin(uTime * 1.8 + hash12(sid + 7.) * 6.2831853);
    float sd = smoothstep(.36, .04, length(sf - sp)) * tw * (1. - inBox * .65);
    col += vec3(.78, .85, .95) * sd * .65;
  }

  float cols = max(2., floor(uBoxAspect * 5.));
  float rows = 5.;
  vec2 g = q * 5.;
  vec2 baseC = floor(g);
  float gpx = 5. / max(uBox.w * uRes.y, 1.);
  vec2 hubC = floor(vec2(cols * .5, rows * .5));

  float haloMask = 0.;
  float coreLock = 0.;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = baseC + vec2(float(i), float(j));
      if (c.x < 0. || c.x >= cols || c.y < 0. || c.y >= rows) continue;

      float zA;
      vec2 pos = nodePosZ(c, zA);
      float tN = hash12(c + 3.7) * .35;
      float nLit = smoothstep(tN, tN + .12, uU);
      float zBright = mix(.45, 1., zA);
      float dNode = length(g - pos);
      float isHub = step(length(c - hubC), .1);
      float rad = mix(gpx * 2.2, gpx * 3.8, isHub) * mix(.7, 1.25, zA);

      float core = smoothstep(rad * 1.5, rad * .5, dNode) * nLit * zBright;
      float halo = exp(-dNode * 2.5) * nLit * mix(.38, .62, isHub) * zBright;
      col += vec3(1., .82, .55) * (halo + core * .85) * shade;
      haloMask = max(haloMask, sat(halo * 1.6));
      coreLock = max(coreLock, core);

      if (isHub > .5) {
        float rr = fract(uTime * .48);
        float ring = exp(-abs(dNode - rr * 1.85) * 26.) * (1. - rr) * nLit;
        col += vec3(.62, .78, .96) * ring * .55 * shade;
        coreLock = max(coreLock, ring);
      }

      for (int k = 0; k < 2; k++) {
        vec2 off = k == 0 ? vec2(1., 0.) : vec2(0., 1.);
        vec2 nb = c + off;
        if (nb.x >= cols || nb.y >= rows) continue;
        if (hash12(c * 13. + off * 7.1) <= .30) continue;

        float zB;
        vec2 pB = nodePosZ(nb, zB);
        float tE = .25 + hash12(c * 5.3 + off * 19.7) * .45;
        float eProg = smoothstep(tE, tE + .25, uU);
        if (eProg <= .001) continue;

        vec2 endP = mix(pos, pB, eProg);
        vec2 pa = g - pos, ba = endP - pos;
        float ba2 = dot(ba, ba);
        float h = ba2 > 1e-6 ? sat(dot(pa, ba) / ba2) : 0.;
        float dEdge = length(pa - ba * h);
        float line = smoothstep(gpx * 1.5, gpx * .4, dEdge);
        float lineGlow = exp(-dEdge * 12.) * .22;
        float eBright = mix(.55, 1., (zA + zB) * .5);
        col += vec3(.55, .68, .85) * (line * .75 + lineGlow) * eBright * shade;
        coreLock = max(coreLock, line);

        if (uU > .75) {
          float pOn = smoothstep(.75, .85, uU);
          float pt = fract(uTime * .35 + hash12(c * 9.1 + off * 3.3));
          vec2 pp = mix(pos, pB, pt);
          float pulse = smoothstep(gpx * 2.8, gpx * .6, length(g - pp)) * pOn;
          col += vec3(.88, .94, 1.) * pulse * .9 * shade;
          coreLock = max(coreLock, pulse);
        }
      }
    }
  }

  float mask = sat(haloMask) * (1. - sat(coreLock * 2.5));
  o = vec4(sat3(col), mask);
}
`;

export const BUILDING = `
uniform vec4 uBox;
uniform float uBoxAspect;
uniform sampler2D uLevels;
uniform float uWeeks;

void main() {
  float ar = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(ar, 1.);
  vec3 col = paperAt(p);

  vec2 b = tiltBox((vUv - uBox.xy) / uBox.zw, uBoxAspect);
  float shade = tiltShade(b, uBoxAspect);
  vec2 q = vec2(b.x * uBoxAspect, b.y);
  float qpx = 1. / max(uBox.w * uRes.y, 1.);

  float shown = min(uWeeks, max(1., floor(uBoxAspect * 7.)));
  float cs = min(uBoxAspect / shown, 1. / 7.) * .94;
  float gw = shown * cs;
  float gh = 7. * cs;
  vec2 g0 = vec2((uBoxAspect - gw) * .5, (1. - gh) * .5 - .02);
  vec2 gc = (q - g0) / cs;

  float frontX = (uU / .70) * shown;
  float frontGlow = exp(-abs(gc.x - frontX) * .55) * (1. - smoothstep(.80, .92, uU))
                  * step(0., gc.y) * step(gc.y, 7.2) * step(-.5, gc.x) * step(gc.x, shown + .5);
  col = mix(col, vec3(.58, .76, .95), frontGlow * .20);

  float mask = 0.;
  if (gc.x >= 0. && gc.x < shown && gc.y >= 0. && gc.y < 7.3) {
    float colIdx = floor(gc.x);
    float baseRow = floor(gc.y);
    float week = uWeeks - shown + colIdx;
    float start = (colIdx / shown) * .70;
    float asciiOn = smoothstep(start, start + .04, uU);
    float solidOn = smoothstep(start + .10, start + .22, uU);
    float pxCell = qpx / max(cs, 1e-4);

    // Evaluate back row then front row so extruded top faces never clip at row seams.
    for (int dr = 0; dr >= -1; dr--) {
      float rowIdx = baseRow + float(dr);
      if (rowIdx < 0. || rowIdx >= 7.) continue;
      vec2 lv = texture(uLevels, vec2((week + .5) / uWeeks, (rowIdx + .5) / 7.)).rg;
      if (lv.g <= .5) continue;

      float l = floor(lv.r * 255. / 63. + .5);
      vec3 cellC = l < .5 ? vec3(.93, .92, .90) : mix(vec3(.80, .87, .93), vec3(.18, .34, .54), l / 4.);
      vec2 lc = gc - vec2(colIdx + .5, rowIdx + .5);

      if (dr == 0 && abs(lc.x) < .5 && abs(lc.y) < .5) {
        float asciiA = asciiOn * (1. - solidOn);
        if (asciiA > .001) {
          col = mix(col, cellC, asciiA);
          mask = max(mask, asciiA);
        }
      }

      if (solidOn > .001) {
        float h = (.10 + l * .07) * solidOn;
        vec2 off = vec2(uTilt.x * .6, .35 - uTilt.y * .6) * h;
        float sc = mix(.85, 1., solidOn);
        vec2 hs = vec2(.41 * sc);
        float rad = .08 * sc;

        float dSh = sdBox(lc - vec2(-uTilt.x, -uTilt.y - .6) * .09, hs, rad);
        col *= 1. - exp(-max(dSh, 0.) * 12.) * .12 * solidOn;

        float dSide = min(
          min(sdBox(lc, hs, rad), sdBox(lc - off * .333, hs, rad)),
          min(sdBox(lc - off * .667, hs, rad), sdBox(lc - off, hs, rad))
        );
        float inSide = smoothstep(pxCell * 1.3, -pxCell * 1.3, dSide);
        vec3 sideC = (l < .5 ? vec3(.84, .83, .80) : cellC * .72) * shade;
        col = mix(col, sideC, inSide * solidOn);

        float dTop = sdBox(lc - off, hs, rad);
        float inTop = smoothstep(pxCell * 1.3, -pxCell * 1.3, dTop);
        vec3 topC = cellC * shade;
        if (l < .5) {
          float border = exp(-abs(dTop) / (pxCell * 1.4)) * .35;
          topC = mix(cellC, vec3(.83, .81, .78), border) * shade;
        }
        col = mix(col, topC, inTop * solidOn);
        mask *= 1. - solidOn * max(inTop, inSide);
      }
    }
  }

  o = vec4(sat3(col), sat(mask));
}
`;

export const COMPOSITE = `
uniform sampler2D uA, uB, uGlyphs;
uniform float uK, uDir, uGlyphCount, uAscii, uMouseOn, uDpr, uDarkA, uDarkB;
uniform vec2 uCell, uMouse;
const vec3 PAPER = vec3(.985, .977, .965);

vec4 sceneAt(vec2 uv, out float seamD, out float isDark) {
  seamD = 1e3;
  isDark = uDarkA;
  if (uK <= 0.) return texture(uA, uv);
  float ar = uRes.x / uRes.y;
  float wobble = (fbm(vec2(uv.y * 4.5, uTime * .35)) - .5) * .055;
  float s = (uDir >= 0. ? mix(-.15, 1.15, uK) : mix(1.15, -.15, uK)) + wobble;
  float dx = uv.x - s;
  seamD = dx;
  float band = exp(-abs(dx) * ar * 30.);
  vec2 ruv = vec2(clamp(uv.x - sign(dx) * band * .012, 0., 1.), uv.y);
  float pickB = smoothstep(1.5 / uRes.x, -1.5 / uRes.x, dx * sign(uDir + .5));
  isDark = mix(uDarkA, uDarkB, pickB);
  return mix(texture(uA, ruv), texture(uB, ruv), pickB);
}

void main() {
  float ar = uRes.x / uRes.y;
  float env = sin(3.14159265 * sat(uK));
  float seamD, seamC, sDark, cDark;
  vec4 s = sceneAt(vUv, seamD, sDark);
  vec3 col = s.rgb;

  vec2 frag = vUv * uRes;
  vec2 cellId = floor(frag / uCell);
  vec2 cellUv = fract(frag / uCell);
  vec2 cuv = (cellId + .5) * uCell / uRes;
  vec4 sc = sceneAt(cuv, seamC, cDark);

  float seamMask = uK > 0. ? exp(-abs(seamC) * ar * 9.) * env : 0.;
  float mask = sat(max(sc.a, seamMask)) * uAscii;
  float dev = sat(dot(PAPER - sc.rgb, vec3(.333)) * 3.2 + length(sc.rgb - PAPER) * 1.2);

  float lum = dot(sc.rgb, vec3(.299, .587, .114));
  float warm = sat((sc.r - sc.b) * 4.) * (1. - cDark);
  vec3 blueInk = mix(vec3(.43, .60, .78), vec3(.18, .34, .54), dev);
  vec3 warmInk = mix(sc.rgb, vec3(1., .90, .68), .55);
  vec3 darkInk = mix(sc.rgb, vec3(1.), .55);
  vec3 lightInk = mix(blueInk, warmInk, warm);
  vec3 inkC = mix(lightInk, darkInk, cDark);

  vec3 lightBase = mix(mix(PAPER, sc.rgb, .22), sc.rgb * .72, warm);
  vec3 base = mix(lightBase, sc.rgb * .85, cDark);
  float lightLevel = mix(sat(dev * .8 + mask * .2), sat(lum * 1.15 + mask * .2), warm);
  float level = mix(lightLevel, sat(lum * 1.3 + mask * .2), cDark);

  float amb = smoothstep(.56, .86, fbm(cellId * vec2(.07, .11) + vec2(0., -uTime * .18)));
  float lens = uMouseOn * exp(-length(frag - uMouse) / (150. * uDpr));
  float ambLevel = sat(amb * .45 + lens * .55);

  float lvl = mask > .02 ? level : ambLevel;
  float flick = step(.985, hash12(cellId + floor(uTime * 8.)));
  float idx = clamp(floor(lvl * (uGlyphCount - 1.) + .5 + flick), 0., uGlyphCount - 1.);
  float g = texture(uGlyphs, vec2((idx + cellUv.x) / uGlyphCount, cellUv.y)).r;

  col = mix(col, mix(base, inkC, g), mask);

  float ambAlpha = (amb * .07 + lens * .38) * (1. - mask) * uAscii;
  vec3 ambInk = mix(mix(vec3(.40, .45, .50), vec3(.24, .45, .75), lens),
                    mix(vec3(.55, .62, .72), vec3(.64, .80, 1.), lens), sDark);
  col = mix(col, ambInk, g * ambAlpha);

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
