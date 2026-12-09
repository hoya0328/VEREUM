// localStorage는 시크릿 모드나 차단 설정에서 에러가 날 수 있어요. 그래도 앱은 멈추면 안 되니까 메모리로 대신해요.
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
