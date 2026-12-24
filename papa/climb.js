// Plays raus.mp4 with transparency. Browsers have no common video format with alpha, so the file holds two pictures:
// colour (premultiplied) on top, alpha as grey below. A small shader puts them together.

const VERTEX = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x + 1.0, 1.0 - p.y) * 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
// `e` keeps half a pixel away from the line between both pictures. The alpha noise of the codec is cut off near zero.
const FRAGMENT = `precision mediump float; varying vec2 v; uniform sampler2D t; uniform float e;
void main() {
  float y = clamp(v.y * 0.5, e, 0.5 - e);
  float a = clamp((texture2D(t, vec2(v.x, y + 0.5)).r - 0.012) / 0.976, 0.0, 1.0);
  gl_FragColor = vec4(min(texture2D(t, vec2(v.x, y)).rgb, a), a);
}`;

const later = (ms) => new Promise((r) => setTimeout(r, ms, false));

/** Throws when WebGL is missing. `url` must be same-origin or a blob. */
export function createClimb(canvas, { w, h, n, fps }, url) {
  canvas.width = w;
  canvas.height = h;
  // The buffer is kept, because he sits still on it for minutes.
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('no WebGL');

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('shader failed');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(gl.getUniformLocation(program, 'e'), 0.25 / h);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
    gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
  }
  gl.viewport(0, 0, w, h);

  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', src: url, className: 'climb-source' });
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  canvas.after(video); // Safari decodes more reliably when the video is part of the page

  function draw() {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // A browser may hand over an empty picture without an error.
  function visible() {
    if (gl.isContextLost()) return false;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let hits = 0;
    for (let i = 3; i < px.length; i += 64) if (px[i] > 200) hits += 1;
    return hits > 50 && hits < (px.length / 64) * 0.95; // neither empty nor a filled rectangle
  }

  const nextFrame = () => new Promise((r) => { if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => r(true)); });

  let first = null;

  return {
    /** Puts the first picture on the canvas. False when the browser does not let the video run (yet). */
    first() {
      first ||= (async () => {
        try {
          // iOS only decodes after play(). In low power mode that needs a tap, so walk.js calls this again then.
          if (await Promise.race([video.play().then(() => true), later(1500)]) !== true) throw new Error('video does not start');
          video.pause();
          const shown = nextFrame();
          const seeked = new Promise((r) => video.addEventListener('seeked', r, { once: true }));
          video.currentTime = 0;
          await Promise.race([seeked, later(800)]);
          await Promise.race([shown, later(120)]);
          draw();
          if (!visible()) throw new Error('empty picture');
          return true;
        } catch { first = null; return false; }
      })();
      return first;
    },

    /** Runs once. True at the end, false when something went wrong on the way. */
    async play() {
      let going = true;
      let ticks = 0;
      const tick = () => {
        if (!going) return;
        ticks += 1;
        draw();
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
      };
      const raf = () => { if (going) { draw(); requestAnimationFrame(raf); } };
      const ended = new Promise((r) => {
        video.addEventListener('ended', () => r(true), { once: true });
        video.addEventListener('error', () => r(false), { once: true });
        canvas.addEventListener('webglcontextlost', () => r(false), { once: true });
      });
      try {
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
        await video.play();
        setTimeout(() => { if (ticks < 2) raf(); }, 250); // frame callbacks stay away: follow the screen instead
        const ok = await Promise.race([ended, later((n / fps) * 1000 + 1200)]);
        if (ok) draw();
        return ok && !gl.isContextLost();
      } catch { return false; } finally { going = false; }
    },

    /** Back to the first picture, for example after the back button. */
    rewind() { first = null; video.pause(); return this.first(); },

    dispose() { first = null; video.pause(); video.remove(); },
  };
}
