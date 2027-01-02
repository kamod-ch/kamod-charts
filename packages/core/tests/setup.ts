const pendingFrames = new Map<number, FrameRequestCallback>();
let nextFrame = 1;
let frameDepth = 0;

// The first animation frame in a turn runs immediately so pointer tests see the
// sample without a production shortcut. A frame requested from inside a frame
// stays a microtask, which keeps animation loops from recursing forever.
// cancelAnimationFrame drops a callback that has not started. A test that needs
// a deferred frame stubs requestAnimationFrame itself.
const runFrame = (handle: number) => {
  const queued = pendingFrames.get(handle);
  if (!queued) {
    return;
  }
  pendingFrames.delete(handle);
  frameDepth += 1;
  try {
    queued(0);
  } finally {
    frameDepth -= 1;
  }
};

globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number => {
  const handle = nextFrame++;
  pendingFrames.set(handle, callback);
  if (frameDepth > 0) {
    queueMicrotask(() => runFrame(handle));
    return handle;
  }
  runFrame(handle);
  return handle;
};

globalThis.cancelAnimationFrame = (handle: number): void => {
  pendingFrames.delete(handle);
};
