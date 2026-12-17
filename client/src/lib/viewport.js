// One shared IntersectionObserver per threshold for the whole app, instead of one per element.
const observers = new Map(); // threshold -> { io, callbacks }

function getObserver(threshold) {
  let entry = observers.get(threshold);
  if (!entry) {
    const callbacks = new WeakMap();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const cb = callbacks.get(e.target);
          io.unobserve(e.target);
          callbacks.delete(e.target);
          cb?.();
        }
      },
      { threshold },
    );
    entry = { io, callbacks };
    observers.set(threshold, entry);
  }
  return entry;
}

/** Calls `cb` once, the first time `el` enters the viewport. Returns a cleanup function. */
export function onceInViewport(el, cb, threshold = 0.12) {
  if (typeof IntersectionObserver === 'undefined') {
    cb();
    return () => {};
  }
  const { io, callbacks } = getObserver(threshold);
  callbacks.set(el, cb);
  io.observe(el);
  return () => {
    callbacks.delete(el);
    io.unobserve(el);
  };
}
