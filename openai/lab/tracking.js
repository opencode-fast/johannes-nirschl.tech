// The game draws on the main thread. The worker takes only one new camera
// frame at a time. No video or landmarks are sent to a server.
function poseThread() {
  let model;
  self.onmessage = async ({ data }) => {
    try {
      if (data.assets) {
        const [loader, wasm, body] = data.assets;
        const js = URL.createObjectURL(new Blob([loader], { type: 'text/javascript' }));
        const bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
        try {
          model = await PoseTasks.PoseLandmarker.createFromOptions(
            { wasmLoaderPath: js, wasmBinaryPath: bin },
            { baseOptions: { modelAssetBuffer: body, delegate: data.backend },
              numPoses: 1, runningMode: 'VIDEO', outputSegmentationMasks: false,
              minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .6 });
        } finally {
          URL.revokeObjectURL(js);
          URL.revokeObjectURL(bin);
        }
        postMessage({ ready: true });
        return;
      }
      const result = model.detectForVideo(data.bitmap, data.time);
      postMessage({ landmarks: result.landmarks, time: data.time });
    } catch (error) {
      postMessage({ error: String(error) });
    } finally { data.bitmap?.close(); }
  };
}

let preload;
export function loadTrackingFiles() {
  if (!preload) {
    preload = (async () => {
      // Load sequentially to avoid resetting sockets on single-threaded dev servers (e.g. python3 -m http.server)
      const out = [];
      for (const name of ['vision', 'loader', 'wasm', 'pose']) {
        out.push(await unpackWithRetry(name));
      }
      return out;
    })();
    preload.catch(() => { preload = undefined; });
  }
  return preload;
}

async function unpackWithRetry(name, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      return await unpack(name, controller.signal);
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 250 * (i + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError;
}

async function unpack(name, signal) {
  const response = await fetch(new URL('../tracking/' + name + '.bin', import.meta.url), { signal });
  if (!response.ok) throw Error('Missing tracker file: ' + name + ' (HTTP ' + response.status + ')');
  if (typeof DecompressionStream === 'function' && response.body?.pipeThrough) {
    return new Uint8Array(await new Response(
      response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  throw Error('Browser does not support DecompressionStream (update Chrome/Safari/Firefox).');
}

// A software WebGL implementation can be slower than the CPU delegate.
// The worker still retries with CPU if the real model rejects this device.
function supportsGPU() {
  let gl;
  try {
    gl = new OffscreenCanvas(1, 1).getContext('webgl2');
    if (!gl) return false;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
    return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  } finally {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

export function startTracker(video, onReady, onPose, onError) {
  let worker, stream, stopped = false, callback = 0, busy = false;
  let previous = -1, fresh = false, loading = true;
  let files, backend, didStart = false;
  let received = false, bodySeen = false, retried = false;
  function recover(error, coldTimeout = false) {
    if (stopped) return;
    if (backend !== 'GPU') return fail(error);
    // A cold GPU can finish compiling a first inference late. One clean
    // worker retry reuses the driver's cache and keeps the original webcam.
    const retry = coldTimeout && !retried;
    if (retry) retried = true;
    console.warn(retry ? 'Restarting GPU tracking' : 'Using CPU tracking', error);
    worker?.terminate();
    worker = undefined;
    loading = true;
    busy = false;
    try { boot(retry ? 'GPU' : 'CPU'); } catch (e) { fail(e); }
  }
  const nativeVideo = typeof video.requestVideoFrameCallback === 'function';
  let timer;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    if (nativeVideo) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
    worker?.terminate();
    stream?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    window.removeEventListener('pagehide', stop);
  }
  function fail(e) {
    if (stopped) return;
    stop();
    onError(e);
  }
  function armTimeout(ms, coldTimeout = false) {
    clearTimeout(timer);
    timer = setTimeout(() => recover(Error('The tracking worker did not answer.'), coldTimeout), ms);
  }
  function schedule() {
    callback = nativeVideo ? video.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
  }
  function frame(now, meta) {
    if (stopped) return;
    schedule();
    const mediaTime = meta?.mediaTime ?? video.currentTime;
    if (document.hidden || video.readyState < 2 || previous === mediaTime) return;
    previous = mediaTime;
    fresh = true;
    sendLatest();
  }
  async function sendLatest() {
    // At 30 Hz a pose taking 34 ms would otherwise skip the next frame and
    // wait a full extra camera tick. Keep a single flag, never a bitmap queue.
    if (!fresh || busy || stopped || loading || document.hidden || video.readyState < 2) return;
    fresh = false;
    busy = true;
    try {
      const current = worker;
      const time = performance.now();
      const width = Math.min(640, video.videoWidth);
      const opts = width < video.videoWidth
        ? {resizeWidth: width, resizeHeight: Math.round(width * video.videoHeight / video.videoWidth), resizeQuality:'low'}
        : undefined;
      const bitmap = await createImageBitmap(video, opts);
      if (stopped || current !== worker) { bitmap.close(); return; }
      // A fresh Chrome profile compiles shaders during the first detection
      // and the first visible body. Only apply the live deadline after that.
      const cold = backend === 'GPU' && !bodySeen;
      armTimeout(cold ? 10000 : backend === 'GPU' ? 3500 : 6500, cold);
      worker.postMessage({bitmap, time}, [bitmap]);
    } catch (e) { recover(e); }
  }
  async function openCameraStream() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw Error(window.isSecureContext
        ? 'No camera API available in this browser.'
        : 'Camera access requires HTTPS or localhost.');
    }
    const attempts = [
      { audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, aspectRatio: { ideal: 4/3 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' } },
      { audio: false, video: { facingMode: 'user' } },
      { audio: false, video: true },
    ];
    let lastError;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        lastError = err;
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError' || err?.name === 'NotReadableError') {
          throw err;
        }
      }
    }
    throw lastError;
  }
  async function init() {
    const assetsReady = loadTrackingFiles();
    const input = await openCameraStream();
    if (stopped) { input.getTracks().forEach(t => t.stop()); return; }
    stream = input;
    video.srcObject = input;
    input.getVideoTracks()[0].addEventListener('ended', () => fail(Error('Video stopped.')));
    // Do not arm the worker timeout before files finish downloading on slow machines/servers.
    [files] = await Promise.all([
      assetsReady,
      video.play().catch((err) => {
        if (err?.name === 'AbortError') return undefined;
        throw err;
      })
    ]);
    if (stopped) return;
    if (video.paused) {
      await video.play().catch(() => {});
    }
    const requested = new URLSearchParams(location.search).get('tracker');
    const gpu = requested !== 'cpu' && supportsGPU();
    try { boot(gpu || requested === 'gpu' ? 'GPU' : 'CPU'); }
    catch (error) { recover(error); }
  }
  function boot(nextBackend) {
    backend = nextBackend;
    bodySeen = false;
    const [bundle, ...assets] = files;
    const url = URL.createObjectURL(new Blob([bundle,'\n(',poseThread.toString(),')();'], {type:'text/javascript'}));
    try { worker = new Worker(url); } finally { URL.revokeObjectURL(url); }
    const current = worker;
    armTimeout(backend === 'GPU' ? 15000 : 45000);
    current.onerror = () => {
      if (current === worker) recover(Error('Tracking stopped.'));
    };
    current.onmessage = ({ data }) => {
      if (stopped || current !== worker) return;
      clearTimeout(timer);
      if (data.error) return recover(Error(data.error));
      if (data.ready) {
        loading = false;
        armTimeout(12000);
        if (!didStart) { didStart = true; schedule(); }
        else sendLatest();
        return;
      }
      busy = false;
      if (data.landmarks?.length) bodySeen = true;
      if (!received) {
        received = true;
        onReady(backend);
      }
      // A multi-second initialization frame would otherwise count as the
      // entire stand-still period or skew the displayed tracking latency.
      if (!document.hidden && performance.now() - data.time < 450) onPose(data, data.time, backend);
      sendLatest();
    };
    // Keep an untransferred copy for fallback and offline camera reconnection.
    current.postMessage({assets, backend});
  }
  window.addEventListener('pagehide', stop);
  init().catch(fail);
  return {stop};
}
