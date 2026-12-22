// 비밀번호는 기기 밖으로 나가지 않아요. 무거운 계산(PBKDF2 60만 번)은 여기서 하고, 서버에는 결과(열쇠)만 보내요.
// 반복 횟수나 소금 규칙을 바꾸면 이미 가입한 사람이 로그인할 수 없어요.
const ITERATIONS = 600_000; // OWASP의 PBKDF2-SHA256 권장값

const normalizeEmail = (email) => email.trim().toLowerCase();

export function checkNewPassword(email, password) {
  if (password.length < 8 || password.length > 128)
    throw new Error('비밀번호는 8자 이상 128자 이하로 정해 주세요.');
  if (new Set(password).size < 4 || password.trim().toLowerCase() === normalizeEmail(email))
    throw new Error('쉽게 맞힐 수 있는 비밀번호예요. 다르게 정해 주세요.');
}

export async function passwordKey(email, password) {
  if (!globalThis.crypto?.subtle)
    throw new Error('이 주소에서는 안전하게 로그인할 수 없어요. https 주소로 열어 주세요.');
  const encode = (text) => new TextEncoder().encode(text);
  const base = await crypto.subtle.importKey(
    'raw',
    encode(password.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const salt = encode(`vereum-account-v1:${normalizeEmail(email)}`);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    base,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
