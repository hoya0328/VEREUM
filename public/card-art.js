// Reusable vector emblems for the card UI, distinct from the preserved pixel island art.
const motifs = {
  exchange:'<path d="M26 70h110l-20-20m20 20-20 20M154 108H44l20-20m-20 20 20 20"/><circle cx="65" cy="47" r="22"/><circle cx="115" cy="131" r="22"/><path d="M58 39v16m-7-11 7 11 7-11m43 79h15m-15 8h15"/>',
  'purchasing-power':'<path d="M39 105V72c0-31 102-31 102 0v33l-8 28H47z"/><path d="m64 64-7 18m32-25-7 22m35-18-8 20M47 104h86"/><circle cx="124" cy="119" r="26"/><path d="M115 109h17m-17 9h17m-9-12v26"/>',
  'central-bank':'<path d="m30 69 60-35 60 35zM38 140h104M32 148h116M47 79v49m28-49v49m30-49v49m28-49v49"/><circle cx="90" cy="57" r="10"/><path d="m82 57 6 6 10-12"/>',
  legislature:'<path d="M43 35h73l23 23v88H43zM116 35v25h23M60 78h59M60 93h59M60 108h32"/><path d="m104 116 27-27 13 13-27 27-19 6zM129 91l13 13"/>',
  executive:'<path d="M44 147V68h93v79M35 68l55-33 55 33M59 85h13m37 0h13M59 102h13m37 0h13M79 146v-28h22v28M90 35V19h30l-7 9 7 9H90"/><path d="M32 149h115"/>',
  judiciary:'<path d="M90 39v101m-35 7h70M46 66h88M90 38l-9 13 9 12 9-12zM46 66l-23 44h46zM134 66l-23 44h46zM24 115c8 24 36 24 44 0m44 0c8 24 36 24 44 0"/>',
  climate:'<circle cx="67" cy="58" r="22"/><path d="M67 21v-8m-31 24-7-7m-1 30h-10m97 31c-1-35-48-41-59-9-32-3-37 42-5 42h75c27-1 29-37-11-33zM60 136l-6 12m33-12-6 12m33-12-6 12"/>',
  'light-year':'<path d="m42 108 65-47 20 27-65 47zM106 61l15-11 21 27-16 11M73 126l-12 32m18-35 24 35M33 94l10-7M145 35v19m-9-9h18M50 34v14m-7-7h14M102 21v10m-5-5h10"/><circle cx="153" cy="120" r="10"/><path d="m25 138 14-10"/>',
  earthquake:'<path d="M24 126h48l10-29 12 49 10-30h52M37 111V67l27-21 27 21v30m-43 14V80h27v31M109 95V46l24-17 24 17v52M121 59h7m9 0h7m-23 14h7m9 0h7"/>'
};
export function cardArt(theme) {
  return `<svg class="card-emblem" viewBox="0 0 180 180" aria-hidden="true"><circle class="emblem-orbit" cx="90" cy="90" r="72"/><g class="emblem-lines" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${motifs[theme]??motifs['light-year']}</g><path class="emblem-spark" d="m151 16 4 8 9 4-9 4-4 8-4-8-9-4 9-4z"/></svg>`;
}
