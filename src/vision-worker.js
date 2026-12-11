self.window = self;
if (!self.document) {
  self.document = {
    createElement: (tag) =>
      tag === 'canvas' && typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(1, 1)
        : {},
  };
}

importScripts('../assets/vision_bundle.js');

let handLandmarker = null;

async function handleInit(msg) {
  const baseUrl = msg.baseUrl || '';
  if (!self.Vision || !self.Vision.FilesetResolver || !self.Vision.HandLandmarker) {
    throw new Error('Vision bundle unavailable');
  }

  const [vision, modelRes] = await Promise.all([
    self.Vision.FilesetResolver.forVisionTasks(`${baseUrl}assets/wasm`),
    fetch(`${baseUrl}assets/hand_landmarker.data`),
  ]);

  if (!modelRes.ok) throw new Error(`Model HTTP ${modelRes.status}`);
  const modelBuffer = new Uint8Array(await modelRes.arrayBuffer());

  handLandmarker = await self.Vision.HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetBuffer: modelBuffer, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.45,
    minHandPresenceConfidence: 0.35,
    minTrackingConfidence: 0.35,
  });

  self.postMessage({ type: 'ready' });
}

function handleFrame(msg) {
  const { bitmap, ts } = msg;
  let landmarks = null;
  let worldLandmarks = null;
  try {
    if (handLandmarker && bitmap) {
      const res = handLandmarker.detectForVideo(bitmap, ts);
      if (res && res.landmarks && res.landmarks.length > 0) {
        landmarks = res.landmarks[0];
        if (res.worldLandmarks && res.worldLandmarks.length > 0) {
          worldLandmarks = res.worldLandmarks[0];
        }
      }
    }
  } catch (_) {
    landmarks = null;
    worldLandmarks = null;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      try {
        bitmap.close();
      } catch (_) {}
    }
  }
  self.postMessage({ type: 'result', landmarks, worldLandmarks });
}

self.onmessage = (event) => {
  const msg = event.data;
  if (!msg) return;
  if (msg.type === 'init') {
    handleInit(msg).catch((err) => {
      self.postMessage({ type: 'error', message: (err && err.message) || 'Init failed' });
    });
  } else if (msg.type === 'frame') {
    handleFrame(msg);
  }
};
