// localStorage can throw (private mode, blocked storage); the app must still work without it.
const mem = new Map();
export const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return mem.get(key) ?? null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { mem.set(key, value); }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { mem.delete(key); }
  },
};
