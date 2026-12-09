// Brand-style scene illustrations. One 300x360 canvas per concept; bg is also the card colour.
(() => {
  const C = { cream:'#F3EEE2', ink:'#151515', red:'#FF5A36', yellow:'#FFCF33', blue:'#2D46E0', green:'#11624A', mint:'#9FD9B8', navy:'#101C42', lilac:'#C8B5FF', blush:'#FFB3A1', white:'#FFFFFF' };
  const star = (x, y, r, f) => `<path d="M${x} ${y-r}Q${x} ${y} ${x+r} ${y}Q${x} ${y} ${x} ${y+r}Q${x} ${y} ${x-r} ${y}Q${x} ${y} ${x} ${y-r}Z" fill="${f}"/>`;
  const dots = (x, y, cols, rows, gap, f) => Array.from({ length: cols * rows }, (_, i) => `<circle cx="${x + (i % cols) * gap}" cy="${y + Math.floor(i / cols) * gap}" r="2" fill="${f}"/>`).join('');
  const coin = (x, y, r = 14) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.yellow}"/><circle cx="${x}" cy="${y}" r="${r * .58}" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`;
  const person = (x, y, f) => `<circle cx="${x}" cy="${y}" r="17" fill="${f}"/><path d="M${x-30} ${y+62}v-12a30 30 0 0 1 60 0v12Z" fill="${f}"/>`;
  const official = (x, y, f) => `<path d="M${x-30} ${y-8}h60v7h-60Z" fill="${C.ink}"/><path d="M${x-15} ${y-8}v-10a15 15 0 0 1 30 0v10Z" fill="${C.ink}"/><circle cx="${x}" cy="${y+10}" r="12" fill="${C.cream}"/><path d="M${x-27} ${y+60}v-14a27 25 0 0 1 54 0v14Z" fill="${f}"/><path d="M${x-9} ${y+23}L${x} ${y+36}l9-13" fill="none" stroke="${C.cream}" stroke-width="4"/>`;
  const bubble = (d, f) => `<path d="${d}" fill="${f}"/>`;

  const scenes = {
    unit: { bg: C.cream, ink: C.ink, art: `
      <circle cx="238" cy="78" r="52" fill="${C.blush}"/>${dots(26, 34, 7, 5, 13, C.green)}
      <path d="M52 122q58-24 116 0l12 172H40Z" fill="${C.green}"/>
      <path d="M72 82h76l20 40q-58-24-116 0Z" fill="${C.green}"/><path d="M68 100h84" stroke="${C.yellow}" stroke-width="9"/>
      <path d="M196 196q34-14 68 0l8 98h-84Z" fill="${C.red}"/><path d="M208 172h44l12 24q-34-14-68 0Z" fill="${C.red}"/><path d="M205 183h50" stroke="${C.cream}" stroke-width="6"/>
      <g transform="translate(74 190)"><rect width="72" height="54" rx="6" fill="${C.yellow}"/><text x="36" y="36" text-anchor="middle" font-size="23" font-weight="800" fill="${C.ink}">100g</text></g>
      <g transform="translate(194 232)"><rect width="72" height="54" rx="6" fill="${C.yellow}"/><text x="36" y="36" text-anchor="middle" font-size="23" font-weight="800" fill="${C.ink}">100g</text></g>
      <rect x="0" y="294" width="300" height="12" fill="${C.ink}"/>
      <g transform="translate(232 62) rotate(18)"><path d="M-26-18h40l18 18-18 18h-40Z" fill="${C.ink}"/><circle cx="14" r="4" fill="${C.cream}"/></g>` },

    dividend: { bg: C.green, ink: C.cream, art: `
      <circle cx="138" cy="126" r="108" fill="none" stroke="${C.mint}" stroke-width="2" stroke-dasharray="3 10"/>
      <path d="M130 134V50a84 84 0 1 0 84 84Z" fill="${C.cream}"/>
      <path d="M130 134V50a84 84 0 0 0-72 42Z" fill="${C.mint}"/>
      <path d="M150 116V30a86 86 0 0 1 86 86Z" fill="${C.yellow}"/>
      <path d="M214 128q26 42 14 92M190 140q-8 40-40 78M170 150q-48 20-90 68" fill="none" stroke="${C.mint}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
      ${coin(231, 190)}${coin(160, 204)}${coin(88, 212)}
      ${person(68, 252, C.red)}${person(150, 252, C.blush)}${person(232, 252, C.mint)}
      <rect y="312" width="300" height="48" fill="${C.ink}" opacity=".22"/>` },

    meteor: { bg: C.navy, ink: C.cream, art: `
      ${star(40, 52, 11, C.cream)}${star(92, 118, 6, C.lilac)}${star(258, 170, 9, C.cream)}${star(140, 30, 5, C.yellow)}${dots(190, 214, 5, 3, 22, '#43518A')}${dots(24, 160, 3, 4, 19, '#43518A')}
      <circle cx="150" cy="560" r="296" fill="#243A8F"/><circle cx="150" cy="560" r="270" fill="${C.blue}"/><circle cx="150" cy="560" r="240" fill="${C.mint}"/>
      <path d="M62 360q10-36 56-30t38-18q22-22 54-2t46 50Z" fill="${C.green}"/>
      <path d="M92 168L292 6 172 224Z" fill="${C.red}"/>
      <path d="M100 180L306 70 166 236Z" fill="${C.yellow}"/>
      <path d="M96 176L232 82 160 214Z" fill="${C.cream}"/>
      <circle cx="116" cy="212" r="52" fill="${C.cream}"/>
      <circle cx="98" cy="196" r="11" fill="${C.lilac}"/><circle cx="132" cy="232" r="16" fill="${C.lilac}"/><circle cx="130" cy="190" r="5" fill="${C.lilac}"/>` },

    exoplanet: { bg: C.blue, ink: C.white, art: `
      ${star(36, 42, 9, C.white)}${star(268, 36, 12, C.white)}${star(252, 232, 6, C.white)}${star(30, 206, 6, C.mint)}
      <circle cx="150" cy="132" r="112" fill="#4259E8"/><circle cx="150" cy="132" r="94" fill="#5C70EE"/>
      <circle cx="150" cy="132" r="74" fill="${C.yellow}"/><path d="M150 58a74 74 0 0 1 0 148 96 96 0 0 0 0-148Z" fill="#FFB81F"/>
      <ellipse cx="150" cy="140" rx="128" ry="36" fill="none" stroke="${C.white}" stroke-width="3" transform="rotate(-10 150 140)"/>
      <circle cx="176" cy="163" r="27" fill="${C.navy}"/><path d="M158 150a27 27 0 0 1 36-1 40 40 0 0 0-36 1Z" fill="${C.mint}"/>
      <rect x="24" y="258" width="252" height="76" rx="14" fill="${C.navy}"/>
      <path d="M42 280h62c20 0 22 34 46 34s26-34 46-34h62" fill="none" stroke="${C.mint}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="150" cy="314" r="7" fill="${C.yellow}"/>` },

    press: { bg: C.yellow, ink: C.ink, art: `
      <circle cx="104" cy="150" r="118" fill="#FFDD6B"/>
      <g transform="rotate(-9 104 170)"><path d="M44 56h92l38 38v196H44Z" fill="${C.white}"/><path d="M136 56v38h38Z" fill="${C.ink}"/>
        <rect x="62" y="112" width="86" height="18" fill="${C.red}"/><path d="M62 150h92M62 170h92M62 190h64" stroke="${C.ink}" stroke-width="8"/>
        <rect x="62" y="212" width="42" height="46" fill="${C.blue}"/><path d="M116 220h38M116 236h38M116 252h26" stroke="${C.ink}" stroke-width="6"/></g>
      <path d="M196 152l62-42v108l-62-42Z" fill="${C.ink}"/><rect x="174" y="148" width="30" height="32" rx="6" fill="${C.red}"/><path d="M182 180l8 40h16l-6-40Z" fill="${C.ink}"/>
      <path d="M270 128q20 36 0 72M284 108q34 56 0 112" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
      <g fill="${C.ink}"><rect x="188" y="40" width="46" height="34" rx="4" transform="rotate(14 211 57)"/><rect x="222" y="262" width="46" height="34" rx="4" transform="rotate(-12 245 279)"/></g>
      <path d="M196 52l15 12 20-6M226 270l25 8 14-18" fill="none" stroke="${C.yellow}" stroke-width="3"/>` },

    rebuttal: { bg: C.lilac, ink: C.ink, art: `
      ${dots(206, 34, 6, 5, 14, C.ink)}<circle cx="56" cy="272" r="76" fill="#D9CCFF"/>
      ${bubble('M28 52a18 18 0 0 1 18-18h140a18 18 0 0 1 18 18v84a18 18 0 0 1-18 18H86l-46 38 8-40a18 18 0 0 1-20-18Z', C.ink)}
      <path d="M52 66h108M52 90h128M52 114h76" stroke="${C.lilac}" stroke-width="10" stroke-linecap="round"/>
      ${bubble('M272 172a18 18 0 0 0-18-18H114a18 18 0 0 0-18 18v84a18 18 0 0 0 18 18h100l46 38-8-40a18 18 0 0 0 20-18Z', C.red)}
      <path d="M122 186h124M122 210h94M122 234h112" stroke="${C.cream}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="232" cy="130" r="30" fill="${C.yellow}"/><path d="M219 122h26l-8-8M245 138h-26l8 8" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` },

    hunmin: { bg: C.cream, ink: C.ink, art: `
      <g font-size="30" font-weight="800" fill="#CFC6AE" text-anchor="middle"><text x="40" y="44">ㄱ</text><text x="95" y="44">ㄴ</text><text x="150" y="44">ㅁ</text><text x="205" y="44">ㅅ</text><text x="260" y="44">ㅇ</text></g>
      <circle cx="96" cy="112" r="44" fill="${C.red}"/>
      <rect x="40" y="188" width="118" height="30" fill="${C.ink}"/>
      <rect x="196" y="68" width="30" height="150" fill="${C.blue}"/>
      <path d="M22 250q64-24 128 6 64-30 128-6v78q-64-24-128 6-64-30-128-6Z" fill="${C.green}"/>
      <path d="M32 238q58-20 118 8 60-28 118-8v76q-58-20-118 8-60-28-118-8Z" fill="${C.white}"/>
      <path d="M150 246v76" stroke="${C.ink}" stroke-width="3"/>
      <path d="M54 256v46M74 252v46M94 252v46M114 256v46M186 256v46M206 252v46M226 252v46M246 256v46" stroke="${C.ink}" stroke-width="5" stroke-dasharray="9 5"/>
      ${star(252, 98, 18, C.yellow)}` },

    tangpyeong: { bg: C.blush, ink: C.ink, art: `
      <circle cx="150" cy="168" r="132" fill="#FFC7BA"/>
      <path d="M146 164H80a66 66 0 0 1 66-66Z" fill="${C.red}"/><path d="M154 164V98a66 66 0 0 1 66 66Z" fill="${C.blue}"/>
      <path d="M154 172h66a66 66 0 0 1-66 66Z" fill="${C.ink}"/><path d="M146 172v66a66 66 0 0 1-66-66Z" fill="${C.cream}"/>
      <circle cx="150" cy="168" r="22" fill="${C.yellow}"/>
      ${official(56, 46, C.red)}${official(244, 46, C.blue)}${official(56, 250, C.green)}${official(244, 250, C.ink)}` },
  };

  const back = `<svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="420" fill="${C.ink}"/>
    ${Array.from({ length: 35 }, (_, i) => {
      const x = (i % 5) * 60, y = Math.floor(i / 5) * 60, k = (i * 7 + Math.floor(i / 5)) % 4;
      const shape = ['M0 0h60A60 60 0 0 1 0 60Z', 'M60 60H0A60 60 0 0 1 60 0Z', 'M30 4a26 26 0 1 1 0 52 26 26 0 0 1 0-52Z', 'M30 6q0 24 24 24-24 0-24 24 0-24-24-24 24 0 24-24Z'][k];
      return `<path transform="translate(${x} ${y})" d="${shape}" fill="#2A2A2C"/>`;
    }).join('')}
    <circle cx="150" cy="198" r="76" fill="${C.cream}"/>
    <path d="M108 166l42 72 42-72h-24l-18 32-18-32Z" fill="${C.ink}"/><circle cx="150" cy="168" r="10" fill="${C.red}"/>
  </svg>`;

  window.ART = {
    back,
    scene: (key) => `<svg viewBox="0 0 300 340" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${scenes[key].art}</svg>`,
    colors: (key) => `--bg:${scenes[key].bg};--ink:${scenes[key].ink}`,
  };
})();
