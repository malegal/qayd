import 'fake-indexeddb/auto';

// خدمات قيد تستخدم window.setTimeout وlocalStorage؛ نوفّر ما يلزم لبيئة node
const g = globalThis as any;
if (!g.window) g.window = g;
if (!g.localStorage) {
  const store = new Map<string, string>();
  g.localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  };
}
