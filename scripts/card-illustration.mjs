import { createHash } from 'node:crypto';
const xml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c],
  );
const motifs = {
  wing: '<path d="M88 18Q90 8 98 18L104 66L161 105L160 118L104 97L102 127L121 141V149L93 141L66 149V141L84 127L82 97L26 118V105L82 66Z" fill="var(--paper)"/><path d="M94 26V125M37 108L80 84M112 84L150 108" stroke="var(--accent)"/>',
  coin: '<circle cx="90" cy="80" r="66" fill="var(--gold)"/><circle cx="90" cy="80" r="51"/><path d="M55 63L68 99L90 55L112 99L125 63M54 78H125"/>',
  calendar:
    '<rect x="24" y="29" width="135" height="118" rx="8" fill="var(--paper)"/><path d="M24 64H159M54 13V45M130 13V45"/><path d="M49 87H63M83 87H97M117 87H131M49 112H63M83 112H97M117 112H131" stroke="var(--accent)" stroke-width="10"/>',
  sun: '<circle cx="90" cy="79" r="40" fill="var(--gold)"/><path d="M90 10V26M90 132V148M21 79H37M143 79H159M41 30L52 41M128 117L139 128M41 128L52 117M128 41L139 30"/>',
  anchor:
    '<path d="M90 42V139M33 77H147M19 99Q24 140 90 147Q156 140 161 99M19 99L15 122M19 99L42 105M161 99L165 122M161 99L138 105"/><circle cx="90" cy="25" r="17" fill="var(--gold)"/>',
  bell: '<path d="M26 123L41 107V64Q41 18 90 18Q139 18 139 64V107L155 123Z" fill="var(--gold)"/><path d="M71 135Q90 161 109 135M90 18V6"/>',
  book: '<path d="M26 23Q62 14 90 31V115Q60 99 26 109ZM90 31Q120 14 154 23V109Q120 99 90 115Z" fill="var(--paper)"/><path d="M90 31V115M40 39L73 43M40 54L73 58M108 42L140 38M108 57L140 53"/>',
  ledger:
    '<rect x="38" y="14" width="105" height="122" rx="6" fill="var(--paper)"/><path d="M60 14V136M77 40H125M77 61H125M77 82H125M77 103H106"/><rect x="104" y="92" width="50" height="37" rx="4" fill="var(--accent)"/><path d="M115 103H143M115 116H133"/>',
  bank: '<path d="M19 51L90 10L161 51Z" fill="var(--accent)"/><path d="M29 126H151V140H29ZM39 59H58V119H39ZM80 59H99V119H80ZM121 59H140V119H121Z" fill="var(--paper)"/><circle cx="90" cy="36" r="11" fill="var(--gold)"/>',
  wallet:
    '<rect x="23" y="35" width="134" height="98" rx="11" fill="var(--accent)"/><path d="M30 35L135 17V35" fill="var(--paper)"/><rect x="113" y="70" width="49" height="35" rx="6" fill="var(--gold)"/><circle cx="128" cy="87" r="3" fill="var(--ink)"/>',
  basket:
    '<path d="M24 61H157L142 132H40Z" fill="var(--accent)"/><path d="M51 61L74 18M130 61L107 18M59 79L66 119M90 79V119M122 79L116 119"/><path d="M24 61H157" stroke-width="12"/>',
  scroll:
    '<path d="M43 26H136V116Q136 137 114 137H24Q48 130 43 113Z" fill="var(--paper)"/><path d="M43 26Q43 8 61 8H146Q126 12 136 26M24 137Q10 115 31 113H110Q105 136 114 137M62 46H115M62 65H115M62 84H96"/>',
  briefcase:
    '<rect x="18" y="47" width="144" height="85" rx="10" fill="var(--accent)"/><path d="M62 47V23H119V47M18 75L80 96H100L162 75"/><rect x="78" y="84" width="26" height="27" rx="3" fill="var(--gold)"/>',
  shield:
    '<path d="M90 10L151 36V78Q149 119 90 147Q31 119 29 78V36Z" fill="var(--accent)"/><path d="M59 76L81 99L126 51" stroke="var(--paper)" stroke-width="12"/>',
  key: '<circle cx="57" cy="48" r="35" fill="var(--gold)"/><circle cx="57" cy="48" r="12" fill="var(--paper)"/><path d="M83 73L143 134L158 119L145 106L133 118L120 105L132 92L107 67Z" fill="var(--gold)"/>',
  balance:
    '<path d="M90 18V130M46 142H135M32 49H149M35 49L13 101H60ZM147 49L124 101H170Z" fill="var(--gold)"/><circle cx="90" cy="37" r="12" fill="var(--accent)"/>',
  telescope:
    '<path d="M31 75L122 24L148 66L58 117Z" fill="var(--accent)"/><path d="M122 24L140 14L166 54L148 66M77 106L51 151M86 100L119 150" fill="var(--gold)"/><ellipse cx="39" cy="97" rx="10" ry="24" transform="rotate(-30 39 97)" fill="var(--paper)"/>',
  globe:
    '<circle cx="90" cy="74" r="61" fill="var(--accent)"/><ellipse cx="90" cy="74" rx="27" ry="61"/><path d="M29 74H151M38 43H142M38 105H142M90 13V135M60 151H120M90 135V151"/>',
  ship: '<path d="M17 104H165L132 140H49Z" fill="var(--accent)"/><path d="M89 12V98H29ZM102 30V98H154Z" fill="var(--paper)"/><path d="M90 12V141M29 151Q46 140 63 151T98 151T133 151T167 151"/>',
  house:
    '<path d="M26 76L90 19L158 76" fill="var(--accent)"/><path d="M42 65V143H141V65L90 25Z" fill="var(--paper)"/><path d="M77 143V95H107V143M53 79H66V98H53ZM117 79H131V98H117Z" fill="var(--gold)"/>',
  lock: '<rect x="32" y="62" width="117" height="86" rx="10" fill="var(--accent)"/><path d="M52 62V43Q52 6 90 6Q128 6 128 43V62"/><circle cx="90" cy="99" r="13" fill="var(--gold)"/><path d="M90 111V126"/>',
  ballot:
    '<path d="M30 64H152V142H30Z" fill="var(--accent)"/><path d="M60 77H125"/><path d="M53 11L119 18L110 90L44 82Z" fill="var(--paper)"/><path d="M67 43L77 55L101 31"/>',
  newspaper:
    '<rect x="23" y="14" width="133" height="132" rx="4" fill="var(--paper)"/><path d="M39 37H140M39 52H140M93 70H139M93 85H139M39 114H140M39 129H112"/><rect x="39" y="70" width="39" height="31" fill="var(--accent)"/>',
  flask:
    '<path d="M63 13H116M72 13V62L30 130Q23 146 43 146H137Q157 146 148 130L107 62V13" fill="var(--paper)"/><path d="M51 99H128L148 130Q157 146 137 146H43Q23 146 30 130Z" fill="var(--accent)"/><circle cx="80" cy="116" r="7" fill="var(--gold)"/><circle cx="106" cy="131" r="5" fill="var(--paper)"/>',
  drop: '<path d="M90 7Q38 64 34 94Q27 151 90 151Q153 151 146 94Q142 64 90 7Z" fill="var(--accent)"/><path d="M60 91Q49 121 79 127" stroke="var(--paper)" stroke-width="8"/>',
  cloud:
    '<circle cx="65" cy="41" r="28" fill="var(--gold)"/><path d="M39 113Q7 109 21 81Q29 67 49 70Q55 32 95 44Q118 50 121 74Q161 64 166 96Q169 117 143 119H39" fill="var(--paper)"/><path d="M56 134L49 150M93 134L86 150M130 134L123 150"/>',
  leaf: '<path d="M30 137Q9 45 149 14Q163 123 30 137Z" fill="var(--accent)"/><path d="M26 151L132 37M64 109L59 70M86 85L126 87M107 61L105 37"/>',
  heart:
    '<path d="M90 142L26 78Q1 37 35 19Q66 3 90 34Q116 3 146 19Q179 40 153 79Z" fill="var(--accent)"/><path d="M24 83H65L78 57L96 108L111 78H155" stroke="var(--paper)" stroke-width="7"/>',
  bolt: '<path d="M93 6L33 88H83L70 153L149 61H101L119 6Z" fill="var(--gold)"/>',
  battery:
    '<rect x="28" y="40" width="118" height="90" rx="8" fill="var(--paper)"/><path d="M146 66H160V103H146" fill="var(--accent)"/><path d="M84 50L55 91H86L72 123L121 79H91L105 50Z" fill="var(--gold)"/>',
  chip: '<rect x="43" y="37" width="92" height="92" rx="5" fill="var(--accent)"/><rect x="64" y="58" width="50" height="50" fill="var(--gold)"/><path d="M59 37V15M89 37V15M119 37V15M59 129V151M89 129V151M119 129V151M43 53H20M43 83H20M43 113H20M135 53H159M135 83H159M135 113H159"/>',
  mountain:
    '<path d="M13 143L76 24L111 85L133 47L172 143Z" fill="var(--accent)"/><path d="M54 65L76 24L100 66L80 58L68 73Z" fill="var(--paper)"/>',
  compass:
    '<circle cx="90" cy="81" r="66" fill="var(--paper)"/><path d="M114 40L104 94L64 124L77 70Z" fill="var(--accent)"/><path d="M77 70L104 94"/><circle cx="90" cy="82" r="5" fill="var(--gold)"/>',
  clock:
    '<circle cx="90" cy="81" r="67" fill="var(--paper)"/><path d="M90 36V83L121 104M90 14V24M90 138V148M23 81H33M147 81H157"/><circle cx="90" cy="82" r="6" fill="var(--gold)"/>',
  tag: '<path d="M24 47V106L104 150L158 64L79 17Z" fill="var(--accent)"/><circle cx="53" cy="55" r="11" fill="var(--paper)"/><path d="M86 63L125 88M74 85L112 110"/>',
  people:
    '<circle cx="88" cy="38" r="24" fill="var(--gold)"/><path d="M49 141V104Q49 71 88 71Q127 71 127 104V141Z" fill="var(--accent)"/><circle cx="29" cy="64" r="17" fill="var(--paper)"/><circle cx="150" cy="64" r="17" fill="var(--paper)"/><path d="M7 141V112Q7 86 29 86M173 141V112Q173 86 150 86"/>',
  seed: '<path d="M90 147V73M90 91Q37 100 23 48Q79 39 90 91ZM90 73Q84 19 145 12Q162 68 90 73Z" fill="var(--accent)"/><path d="M42 149H138"/>',
  chart:
    '<path d="M26 15V141H165"/><path d="M45 141V93H69V141M84 141V65H108V141M123 141V35H147V141" fill="var(--accent)"/><path d="M36 76L73 54L99 61L148 17" stroke="var(--gold)" stroke-width="9"/>',
  prism:
    '<path d="M90 12L17 141H164Z" fill="var(--paper)"/><path d="M90 12L72 141M72 141L164 141M17 141L90 12L164 141"/><path d="M17 87H67M117 70L173 51M123 86H176M127 102L173 123" stroke="var(--accent)" stroke-width="10"/>',
  window:
    '<rect x="29" y="11" width="123" height="137" rx="3" fill="var(--paper)"/><path d="M90 11V148M29 80H152"/><path d="M46 31L72 56M109 98L133 122" stroke="var(--accent)" stroke-width="9"/>',
  jar: '<path d="M47 28H135V45L146 62V138Q146 148 135 148H45Q34 148 34 138V62L47 45Z" fill="var(--paper)"/><rect x="42" y="9" width="99" height="22" rx="4" fill="var(--gold)"/><rect x="36" y="78" width="108" height="45" fill="var(--accent)"/><path d="M64 99H117"/>',
  orbit:
    '<circle cx="90" cy="82" r="31" fill="var(--gold)"/><ellipse cx="90" cy="82" rx="83" ry="37" transform="rotate(-30 90 82)"/><circle cx="151" cy="46" r="14" fill="var(--accent)"/><path d="M31 19V38M22 28H40M145 133V148M137 140H153"/>',
  kettle:
    '<path d="M44 59Q35 19 84 19Q128 19 121 59"/><path d="M28 59H137V118Q137 143 109 143H54Q28 143 28 118Z" fill="var(--accent)"/><path d="M137 72H168L137 104M29 80H14V111H29" fill="var(--gold)"/><path d="M66 13Q55 2 68-8M93 9Q82-3 94-13"/>',
  recycle:
    '<path d="M64 33L90 9L117 54L94 49M135 72L164 83L135 128L128 105M99 143L62 147L35 103L59 110M67 35L38 84M135 77L112 36M94 142H145" fill="none" stroke="var(--accent)" stroke-width="14"/>',
  network:
    '<path d="M90 73L32 27M90 73L149 26M90 73L31 134M90 73L150 135"/><circle cx="90" cy="73" r="25" fill="var(--gold)"/><circle cx="31" cy="25" r="18" fill="var(--accent)"/><circle cx="151" cy="25" r="18" fill="var(--paper)"/><circle cx="31" cy="135" r="18" fill="var(--paper)"/><circle cx="151" cy="135" r="18" fill="var(--accent)"/>',
};
const aliases = {
  receipt: 'ledger',
  market: 'basket',
  shop: 'house',
  hall: 'bank',
  gavel: 'balance',
  flag: 'ballot',
  notebook: 'book',
  factory: 'house',
  beacon: 'lantern',
  lantern: 'lock',
  forest: 'leaf',
  river: 'drop',
  weather: 'cloud',
  stamp: 'scroll',
  umbrella: 'shield',
  air: 'window',
};
export function illustrateCard(card) {
  const seed = createHash('sha256').update(card.id).digest();
  const palettes = [
    ['#e5f0e6', '#34675b', '#f3c66f'],
    ['#e7ecf8', '#50668f', '#e1b76f'],
    ['#f4e4db', '#9c6754', '#e7bd77'],
    ['#eee9d9', '#6d7855', '#d5aa5d'],
    ['#e6e2f1', '#78628c', '#e4bf82'],
    ['#e5eef1', '#3f7283', '#daba70'],
  ];
  const [sky, accent, gold] = palettes[seed[0] % palettes.length];
  const motif = motifs[card.art?.motif] ?? motifs[aliases[card.art?.motif]] ?? motifs.book;
  const companionName =
    card.art?.companion === card.art?.motif
      ? { harbor: 'coin', civic: 'ballot', science: 'leaf' }[card.regionId]
      : card.art?.companion;
  const companion = motifs[companionName] ?? motifs[aliases[companionName]] ?? motifs.compass;
  const side = seed[1] % 2 ? 1 : -1,
    shift = (seed[2] % 19) - 9,
    variant = seed[3] % 4;
  const decor = Array.from({ length: 5 }, (_, i) => {
    const x = 25 + ((seed[8 + i] * 7) % 270),
      y = 30 + ((seed[14 + i] * 5) % 110);
    return `<path d="M${x} ${y - 5}V${y + 5}M${x - 5} ${y}H${x + 5}" stroke="${accent}" stroke-width="2" opacity=".4"/>`;
  }).join('');
  const props =
    variant === 0
      ? '<rect x="32" y="253" width="50" height="9" rx="2"/><rect x="39" y="243" width="46" height="8" rx="2"/>'
      : variant === 1
        ? '<path d="M244 262V236M244 247Q225 247 224 227Q245 224 244 247M244 239Q247 217 265 219Q265 238 244 239"/>'
        : variant === 2
          ? '<circle cx="54" cy="249" r="14"/><path d="M48 249H60M54 243V255"/>'
          : '<path d="M239 249L254 234L269 249L254 264Z"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" role="img" aria-labelledby="title"><title id="title">${xml(card.title)} — VEREUM 개별 카드 시안</title><style>:root{--accent:${accent};--paper:#fff8e6;--gold:${gold};--ink:#29424b}</style><rect width="320" height="320" fill="${sky}"/><path d="M0 223Q82 ${172 + shift} 163 216T320 205V320H0Z" fill="${accent}" opacity=".16"/><circle cx="${side > 0 ? 235 : 79}" cy="61" r="${29 + (seed[4] % 16)}" fill="#fff8e6"/><path d="M20 285Q160 ${244 + shift} 300 285" fill="none" stroke="${accent}" stroke-width="2" opacity=".4"/>${decor}<ellipse cx="160" cy="252" rx="87" ry="14" fill="${accent}" opacity=".18"/><path d="M70 248L160 276L251 248L160 222Z" fill="#fff8e6"/><path d="M70 248V261L160 290V276M251 248V261L160 290" fill="${gold}" stroke="${accent}" stroke-width="2"/><g transform="translate(${70 + shift} 71) rotate(${(seed[5] % 7) - 3} 90 80)" fill="none" stroke="#29424b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${motif}</g><g transform="translate(224 176) scale(.35)" fill="none" stroke="#29424b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><circle cx="90" cy="80" r="96" fill="#fff8e6" stroke="none"/>${companion}</g><g fill="${gold}" stroke="#29424b" stroke-width="2">${props}</g><path d="M14 18V9H34M286 9H306V29M14 288V308H34M286 308H306V288" fill="none" stroke="${accent}" stroke-width="2"/><text x="160" y="307" text-anchor="middle" font-family="sans-serif" font-size="${card.title.length > 15 ? 10 : 12}" fill="#29424b">${xml(card.title)}</text></svg>`;
  return svg
    .replace(/<style>[\s\S]*?<\/style>/, '')
    .replaceAll('var(--accent)', accent)
    .replaceAll('var(--paper)', '#fff8e6')
    .replaceAll('var(--gold)', gold)
    .replaceAll('var(--ink)', '#29424b');
}
