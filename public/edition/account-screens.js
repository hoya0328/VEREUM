// 회원가입·로그인·계정 관리 화면. screens.js처럼 HTML 문자열만 돌려줘요.
import { cardFront, escapeHtml as esc } from './edition-card.js';

const head = '<div class="head"><button type="button" class="icon" data-action="account-back" aria-label="이전">‹</button></div>';
const field = (label, name, attrs, help = '') =>
  `<label class="field"><span>${label}</span><input name="${name}" ${attrs} required>${help ? `<small>${help}</small>` : ''}</label>`;
const email = (value = '') =>
  field('이메일', 'email', `type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" placeholder="name@example.com" value="${esc(value)}"`);
const password = (label, name, kind, help) =>
  field(label, name, `type="password" autocomplete="${kind}" maxlength="128"${kind === 'new-password' ? ' minlength="8"' : ''}`, help);
const check = (name, html, attrs = 'required') => `<label class="agree"><input type="checkbox" name="${name}" ${attrs}><span>${html}</span></label>`;
const NEW_HELP = '8자 이상. 다른 곳에서 쓰지 않는 비밀번호가 안전해요.';
const showPassword = '<button type="button" class="textbtn" data-action="show-password" aria-pressed="false">비밀번호 보기</button>';
// 손님 카드가 있는 기기에서 다른 계정으로 로그인할 때만 나타나요.
const leaveGuest = `<div class="leave-guest" hidden>${check('leaveGuest', '이 기기의 카드는 두고 로그인할게요', '')}<button type="button" class="textbtn" data-action="go" data-to="signup">대신 이 카드로 회원가입하기</button></div>`;

const form = (id, title, lede, fields, submit, after = '', top = head) =>
  `<div class="scroll account">${top}<h1 class="headline">${title}</h1><p class="lede">${lede}</p>
    <form data-form="${id}" novalidate>${fields}<p class="form-error" role="alert" hidden></p><button class="${id === 'delete' ? 'ghost danger' : 'primary'}">${submit}</button></form>${after}</div>`;
const link = (to, label) => `<button type="button" class="textbtn" data-action="go" data-to="${to}">${label}</button>`;

const signupFields =
  email() +
  password('비밀번호', 'password', 'new-password', NEW_HELP) +
  showPassword +
  check('agree', '만 14세 이상이고, <a href="/privacy.html" target="_blank" rel="noopener">개인정보 안내</a>에 동의해요');
const signupForm = (title, lede, top) => form('signup', title, lede, signupFields, '가입하기', link('login', '이미 계정이 있어요'), top);
export const signup = (owned = 0) =>
  signupForm('회원가입', owned ? `지금까지 모은 카드 ${owned}장이 계정으로 그대로 이어져요.` : '가입하면 폰을 바꿔도 모은 카드가 이어져요.');
// 처음 온 사람이 첫 문제를 마치면 메인 화면보다 먼저 보여줘요. 가입은 권하기만 하고, 언제든 미룰 수 있어요.
const skipHead = '<div class="head"><span class="icon-gap"></span><button type="button" class="textbtn skip" data-action="skip-signup">나중에 할게요</button></div>';
export const firstSignup = (card) =>
  card
    ? signupForm('첫 카드를 안전하게 보관할까요?', '가입하면 폰을 바꿔도 이 카드가 그대로 남아요.', `${skipHead}<div class="first-card" aria-hidden="true">${cardFront(card)}</div>`)
    : signupForm('앞으로 모을 카드를 보관할까요?', '가입하면 폰을 바꿔도 모은 카드가 이어져요.', skipHead);
export const login = () =>
  form('login', '로그인', '가입한 이메일로 카드를 이어서 모아요.', email() + password('비밀번호', 'password', 'current-password') + showPassword + leaveGuest, '로그인', link('reset', '비밀번호를 잊었어요') + link('signup', '처음이에요, 회원가입') + '<a class="textbtn" href="/?ui=legacy">예전 기록 키가 있어요</a>');
export const reset = () =>
  form(
    'reset',
    '비밀번호 다시 정하기',
    '가입할 때 받은 복구 코드가 필요해요.',
    email() +
      field('복구 코드', 'code', 'type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="ABCDE-12345-ABCDE-12345"') +
      password('새 비밀번호', 'next', 'new-password', NEW_HELP) +
      showPassword +
      leaveGuest,
    '비밀번호 바꾸기',
  );
export const changePassword = () =>
  form('password', '비밀번호 바꾸기', '바꾸면 다른 기기에서는 로그아웃되고, 복구 코드도 새로 받아요.', password('지금 비밀번호', 'password', 'current-password') + password('새 비밀번호', 'next', 'new-password', NEW_HELP) + showPassword, '바꾸기');
export const removeAccount = (owned = 0) =>
  form(
    'delete',
    '계정 삭제',
    `계정과 함께 모은 카드 ${owned}장, 메모, 연속 기록이 모두 지워져요. 되돌릴 수 없어요.`,
    password('비밀번호', 'password', 'current-password') + check('confirm', '모두 지워지는 것을 확인했어요'),
    '계정 삭제하기',
    link('account', '그만두기'),
  );

// 서버는 코드의 해시만 가지고 있어서, 이 화면을 닫으면 다시 보여줄 수 없어요.
export const recoveryCode = (code) =>
  `<div class="scroll account"><h1 class="headline">복구 코드를 보관해 주세요</h1>
    <p class="lede">비밀번호를 잊었을 때 카드를 되찾는 유일한 방법이에요. 지금 한 번만 보여 드려요.</p>
    <p class="code" translate="no">${esc(code)}</p>
    <button type="button" class="ghost" data-action="copy-code">복사하기</button></div>
    <div class="dock"><button type="button" class="primary" data-action="account-done">보관했어요</button></div>`;

export const account = ({ email: address, createdAt }) =>
  `<div class="scroll account">${head}<h1 class="headline">계정</h1>
    <div class="panel"><p>${esc(address)}</p><p class="muted">${new Date(createdAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}에 가입했어요</p></div>
    <div class="list">${[['password', '비밀번호 바꾸기'], ['delete', '계정 삭제']].map(([to, label]) => `<button type="button" data-action="go" data-to="${to}">${label}</button>`).join('')}<a href="/privacy.html">개인정보 안내</a></div>
    <button type="button" class="ghost" data-action="logout">로그아웃</button></div>`;

// ‘나’ 화면에 들어가는 조각
export const accountPanel = (row) =>
  row
    ? `<div class="list"><button type="button" data-action="go" data-to="account">${esc(row.email)}</button></div>`
    : `<div class="panel join"><p>지금은 이 기기에만 저장돼요. 가입하면 폰을 바꿔도 카드가 그대로 이어져요.</p><button type="button" class="primary" data-action="go" data-to="signup">회원가입</button>${link('login', '로그인')}</div>`;
