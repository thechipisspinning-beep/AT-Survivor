'use strict';
/* Post-processing WebGL: bloom a più livelli (dual Kawase), onde d'urto che deformano
   lo schermo, aberrazione cromatica, curvatura, linee di scansione e grana.
   Se WebGL non è disponibile il gioco usa un bloom semplificato in Canvas 2D. */

const POST = {
  ok: false, gl: null, canvas: null, P: {}, levels: [], sceneTex: null, buf: null, w: 0, h: 0,
  waves: new Float32Array(32),

  init(canvas) {
    try {
      const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      this.gl = gl; this.canvas = canvas;
      const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
      const HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 uv;\n';
      this.P.pre = this.program(VS, HEAD + `
        uniform sampler2D t; uniform vec2 texel; uniform float thr;
        void main(){
          vec3 c = texture2D(t, uv + texel*vec2(-1.0,-1.0)).rgb + texture2D(t, uv + texel*vec2(1.0,-1.0)).rgb
                 + texture2D(t, uv + texel*vec2(-1.0,1.0)).rgb + texture2D(t, uv + texel*vec2(1.0,1.0)).rgb;
          c *= 0.25;
          float b = max(c.r, max(c.g, c.b));
          float k = smoothstep(thr, thr + 0.45, b);
          gl_FragColor = vec4(c * k, 1.0);
        }`, ['t', 'texel', 'thr']);
      this.P.down = this.program(VS, HEAD + `
        uniform sampler2D t; uniform vec2 texel;
        void main(){
          vec3 s = texture2D(t, uv).rgb * 4.0;
          s += texture2D(t, uv - texel).rgb + texture2D(t, uv + texel).rgb;
          s += texture2D(t, uv + vec2(texel.x, -texel.y)).rgb + texture2D(t, uv - vec2(texel.x, -texel.y)).rgb;
          gl_FragColor = vec4(s / 8.0, 1.0);
        }`, ['t', 'texel']);
      this.P.up = this.program(VS, HEAD + `
        uniform sampler2D t; uniform vec2 texel; uniform float k;
        void main(){
          vec2 h = texel;
          vec3 s = texture2D(t, uv + vec2(-h.x*2.0, 0.0)).rgb + texture2D(t, uv + vec2(h.x*2.0, 0.0)).rgb
                 + texture2D(t, uv + vec2(0.0, h.y*2.0)).rgb + texture2D(t, uv + vec2(0.0, -h.y*2.0)).rgb;
          s += (texture2D(t, uv + vec2(-h.x, h.y)).rgb + texture2D(t, uv + vec2(h.x, h.y)).rgb
              + texture2D(t, uv + vec2(h.x, -h.y)).rgb + texture2D(t, uv + vec2(-h.x, -h.y)).rgb) * 2.0;
          gl_FragColor = vec4(s / 12.0 * k, 1.0);
        }`, ['t', 'texel', 'k']);
      this.P.comp = this.program(VS, HEAD + `
        uniform sampler2D uScene; uniform sampler2D uBloom;
        uniform vec2 uRes; uniform float uTime, uAberr, uBloomK, uHurt, uGrain, uCurve, uFlash;
        uniform vec4 uWaves[8];
        void main(){
          vec2 q = uv;
          vec2 cc = q - 0.5;
          float r2 = dot(cc, cc);
          q = 0.5 + cc * (1.0 + uCurve * r2);
          float aspect = uRes.x / uRes.y;
          vec2 off = vec2(0.0);
          float glow = 0.0;
          for (int i = 0; i < 8; i++) {
            vec4 w = uWaves[i];
            if (w.w == 0.0) continue;
            vec2 d = q - w.xy; d.x *= aspect;
            float dist = length(d);
            float band = dist - w.z;
            float f = band * exp(-band * band * 700.0);
            vec2 dir = d / max(dist, 1e-4); dir.x /= aspect;
            off -= dir * f * w.w * 1.6;
            glow += exp(-band * band * 2500.0) * abs(w.w) * 0.18;
          }
          q += off;
          vec2 dir = q - 0.5;
          float ab = uAberr + uHurt * 0.012;
          vec3 col;
          col.r = texture2D(uScene, q + dir * ab).r;
          col.g = texture2D(uScene, q).g;
          col.b = texture2D(uScene, q - dir * ab).b;
          vec3 bl = texture2D(uBloom, q).rgb;
          col += bl * uBloomK;
          col += vec3(0.55, 0.75, 1.0) * glow;
          col += uFlash;
          float scan = 0.955 + 0.045 * sin(gl_FragCoord.y * 1.5708);
          col *= scan;
          float vig = clamp(1.0 - r2 * 1.25, 0.0, 1.0);
          col *= mix(0.55, 1.0, vig);
          col += vec3(1.0, 0.08, 0.25) * uHurt * smoothstep(0.12, 0.36, r2) * 0.7;
          float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
          col += (n - 0.5) * uGrain;
          vec3 ex = max(col - 1.0, 0.0);
          col += (ex.r + ex.g + ex.b) * 0.12;
          if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) col = vec3(0.0);
          gl_FragColor = vec4(col, 1.0);
        }`, ['uScene', 'uBloom', 'uRes', 'uTime', 'uAberr', 'uBloomK', 'uHurt', 'uGrain', 'uCurve', 'uFlash', 'uWaves']);
      this.buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.sceneTex = this.texture();
      this.ok = true;
      return true;
    } catch (err) {
      console.warn('WebGL non disponibile, uso il rendering semplificato:', err && err.message);
      this.ok = false;
      return false;
    }
  },
  program(vsSrc, fsSrc, uniforms) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (const n of uniforms) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  },
  texture() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  },
  target(w, h) {
    const gl = this.gl, tex = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  },
  resize(w, h) {
    if (!this.ok) return;
    const gl = this.gl;
    this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    for (const l of this.levels) { gl.deleteTexture(l.tex); gl.deleteFramebuffer(l.fb); }
    this.levels = [];
    for (let i = 0; i < 5; i++) {
      const d = Math.pow(2, i + 1);
      this.levels.push(this.target(Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d))));
    }
  },
  pass(prog, target, tex, setU) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (prog.u.t) gl.uniform1i(prog.u.t, 0);
    setU && setU(prog.u);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  },
  render(src, U) {
    const gl = this.gl;
    if (gl.isContextLost()) { this.ok = false; return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    // carica la scena disegnata in Canvas 2D
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const L = this.levels;
    this.pass(this.P.pre, L[0], this.sceneTex, u => { gl.uniform2f(u.texel, 1 / src.width, 1 / src.height); gl.uniform1f(u.thr, U.thr); });
    for (let i = 1; i < L.length; i++) {
      const s = L[i - 1];
      this.pass(this.P.down, L[i], s.tex, u => gl.uniform2f(u.texel, 1 / s.w, 1 / s.h));
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = L.length - 1; i > 0; i--) {
      const s = L[i];
      this.pass(this.P.up, L[i - 1], s.tex, u => { gl.uniform2f(u.texel, 1 / s.w, 1 / s.h); gl.uniform1f(u.k, 1.0); });
    }
    gl.disable(gl.BLEND);
    const c = this.P.comp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(c.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex); gl.uniform1i(c.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L[0].tex); gl.uniform1i(c.u.uBloom, 1);
    gl.uniform2f(c.u.uRes, this.w, this.h);
    gl.uniform1f(c.u.uTime, U.time); gl.uniform1f(c.u.uAberr, U.aberr); gl.uniform1f(c.u.uBloomK, U.bloomK);
    gl.uniform1f(c.u.uHurt, U.hurt); gl.uniform1f(c.u.uGrain, U.grain); gl.uniform1f(c.u.uCurve, U.curve); gl.uniform1f(c.u.uFlash, U.flash);
    gl.uniform4fv(c.u.uWaves, U.waves);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
  }
};
