import { useSyncExternalStore } from 'react';

/* One counter for the whole app. The logic in controller.ts changes plain objects, as the website's script does,
   then calls emit(); every screen that called useStore() draws again from those objects. */
let version = 0, queued = false;
const subs = new Set<() => void>();
export function emit() {
  version++;
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; subs.forEach(f => f()); });
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = () => useSyncExternalStore(subscribe, () => version, () => version);

/* small separate channels for things that change many times a second (lit keys, the playback cursor),
   so they do not redraw the whole screen */
export function channel<T>(initial: T) {
  let value = initial;
  const ls = new Set<() => void>();
  return {
    get: () => value,
    set(v: T) { value = v; ls.forEach(f => f()); },
    use: () => useSyncExternalStore((f: () => void) => { ls.add(f); return () => { ls.delete(f); }; }, () => value, () => value),
  };
}
