// Minimal WebGL2 layer for the home story: one fullscreen triangle, lazily compiled
// fragment programs, two offscreen targets for transitions. No third-party renderer.

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // One oversized triangle covers the viewport without a diagonal seam.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Story shader failed: ${log}`);
    }
    return shader;
  };

  const program = (fragment) => {
    const vs = compile(gl.VERTEX_SHADER, VERTEX), fs = compile(gl.FRAGMENT_SHADER, fragment);
    const id = gl.createProgram();
    gl.attachShader(id, vs); gl.attachShader(id, fs);
    gl.bindAttribLocation(id, 0, 'aPos');
    gl.linkProgram(id);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Story program failed: ${gl.getProgramInfoLog(id)}`);
    const locations = new Map();
    const where = name => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(id, name));
      return locations.get(name);
    };
    return {
      id,
      use() { gl.useProgram(id); return this; },
      f(name, ...v) { const l = where(name); if (l) gl[`uniform${v.length}f`](l, ...v); return this; },
      i(name, v) { const l = where(name); if (l) gl.uniform1i(l, v); return this; },
      dispose() { gl.deleteProgram(id); },
    };
  };

  const target = () => {
    const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
    let width = 0, height = 0;
    return {
      texture, framebuffer,
      size(w, h) {
        if (w === width && h === height) return;
        width = w; height = h;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      },
      get width() { return width; },
      get height() { return height; },
    };
  };

  // Static image data (e.g. typeset text) uploaded once per layout.
  const texture = () => {
    const id = gl.createTexture();
    return {
      id,
      upload(source, { nearest = false } = {}) {
        const filter = nearest ? gl.NEAREST : gl.LINEAR;
        gl.bindTexture(gl.TEXTURE_2D, id);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      },
    };
  };

  const bindTexture = (unit, id) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, id); };

  const draw = (framebuffer, width, height) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return { gl, program, target, texture, bindTexture, draw };
}
