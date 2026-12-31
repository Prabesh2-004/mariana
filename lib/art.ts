// @ts-nocheck
/* Drawings carried over from the prototype. They stand in until a real photo is uploaded.
   Every text that reaches this file is escaped, because the result is used as raw SVG. */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexOr = (c, d) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c : d);
function mix(a, b, t) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const shade = (c, t) => mix(c, '#0b1c22', t);
const tint = (c, t) => mix(c, '#ffffff', t);
const mirror = (s) => s + `<g transform="translate(400 0) scale(-1 1)">${s}</g>`;
let artId = 0;

/* ---------- Garments, drawn in a 400 x 400 box ---------- */
const GARMENTS = {
  shirt(c) {
    const d = shade(c, 0.13), l = shade(c, 0.3), h = tint(c, 0.45);
    return mirror(`<path d="M118 106Q84 116 76 152L46 298Q66 312 92 310L126 196Z" fill="${d}"/>
      <path d="M92 150Q84 220 74 292" stroke="${l}" stroke-width="2" fill="none" opacity=".45"/>
      <path d="M49 286L44 312Q68 326 94 322L99 296Q72 300 49 286Z" fill="${c}" stroke="${l}" stroke-width="1.5"/><circle cx="84" cy="309" r="2.6" fill="${l}"/>`) +
      `<path d="M152 90L112 108Q122 190 112 344Q200 360 288 344Q278 190 288 108L248 90Q200 112 152 90Z" fill="${c}"/>
      <path d="M288 344Q278 190 288 108L264 97Q266 220 256 350Z" fill="${d}" opacity=".75"/>
      <path d="M132 180Q142 260 134 338M168 230Q172 290 166 346M238 250Q232 300 240 346" stroke="${l}" stroke-width="2" fill="none" opacity=".35"/>
      <path d="M152 90Q200 68 248 90L200 130Z" fill="${l}"/><path d="M176 82Q200 76 224 82L220 92Q200 88 180 92Z" fill="#0a5560"/>
      <path d="M189 124H211V354Q200 356 189 354Z" fill="${h}" stroke="${l}" stroke-width="1.2" stroke-opacity=".5"/>
      ${[150, 188, 226, 264, 302, 336].map((y) => `<circle cx="200" cy="${y}" r="4" fill="${tint(c, 0.7)}" stroke="${l}" stroke-width="1.4"/>`).join('')}
      <path d="M226 176H268V214L247 224L226 214Z" fill="${c}" stroke="${l}" stroke-width="1.5"/><path d="M226 185H268" stroke="${l}" stroke-width="1.2" opacity=".6"/>` +
      mirror(`<path d="M154 82L200 128L170 160L138 100Q145 88 154 82Z" fill="${h}" stroke="${l}" stroke-width="1.5"/>`);
  },
  kurta(c) {
    const d = shade(c, 0.13), l = shade(c, 0.32), h = tint(c, 0.25), g = '#f1c667';
    return mirror(`<path d="M126 80Q92 90 84 124L58 266Q78 278 104 274L132 168Z" fill="${d}"/><path d="M61 252L58 268Q78 280 104 276L107 260Q84 264 61 252Z" fill="${g}" opacity=".8"/>`) +
      `<path d="M158 62L120 80Q130 170 102 362Q200 380 298 362Q270 170 280 80L242 62Q200 82 158 62Z" fill="${c}"/>
      <path d="M298 362Q270 170 280 80L258 70Q250 200 264 369Z" fill="${d}" opacity=".8"/>
      <path d="M112 290L108 362M288 290L292 362" stroke="${l}" stroke-width="2.5"/>
      <path d="M148 200Q152 290 138 366M222 230Q230 300 224 370" stroke="${l}" stroke-width="2" fill="none" opacity=".35"/>
      <path d="M158 62Q200 44 242 62Q222 88 200 90Q178 88 158 62Z" fill="${l}"/>
      <path d="M156 54Q168 84 196 92V106Q160 98 146 66ZM244 54Q232 84 204 92V106Q240 98 254 66Z" fill="${h}" stroke="${l}" stroke-width="1.3"/>
      <path d="M186 98H214V204L200 218L186 204Z" fill="${h}" stroke="${g}" stroke-width="2.5"/>
      ${[118, 142, 166, 190].map((y) => `<circle cx="200" cy="${y}" r="3.8" fill="${g}"/>`).join('')}
      <path d="M104 350Q200 368 296 350" stroke="${g}" stroke-width="3" fill="none"/>`;
  },
  hoodie(c) {
    const d = shade(c, 0.16), l = shade(c, 0.36), h = tint(c, 0.14);
    return mirror(`<path d="M124 112Q82 122 72 164L44 304Q68 320 100 314L130 206Z" fill="${d}"/><path d="M46 292L40 326Q68 340 98 332L103 302Q70 306 46 292Z" fill="${l}"/>`) +
      `<path d="M146 100L112 114Q120 220 110 330H290Q280 220 288 114L254 100Z" fill="${c}"/>
      <path d="M290 330Q280 220 288 114L264 104Q262 220 262 330Z" fill="${d}" opacity=".8"/>
      <path d="M112 326H288L284 356H116Z" fill="${l}"/>${Array.from({ length: 16 }, (_, i) => `<path d="M${124 + i * 10} 329V353" stroke="${c}" stroke-width="1.6" opacity=".45"/>`).join('')}
      <path d="M138 112Q128 38 200 34Q272 38 262 112Q236 150 200 152Q164 150 138 112Z" fill="${d}"/>
      <path d="M138 112Q128 38 200 34Q178 46 168 74Q158 110 200 152Q164 150 138 112Z" fill="${h}"/>
      <path d="M164 104Q158 62 200 58Q242 62 236 104Q222 134 200 138Q178 134 164 104Z" fill="${l}"/>
      <path d="M184 136Q180 170 184 200M216 136Q220 168 215 192" stroke="${tint(c, 0.75)}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M152 242H248L274 304H126Z" fill="${h}" stroke="${l}" stroke-width="2"/>`;
  },
  jacket(c) {
    const d = shade(c, 0.16), l = shade(c, 0.38), s = '#e8b777';
    return mirror(`<path d="M120 104Q82 114 74 152L46 290Q68 304 98 300L128 196Z" fill="${d}"/><path d="M50 276L45 304Q68 318 98 312L103 286Q74 290 50 276Z" fill="${c}" stroke="${s}" stroke-width="1.6" stroke-dasharray="5 3"/>`) +
      `<path d="M150 88L112 106Q120 190 114 312H286Q280 190 288 106L250 88Z" fill="${c}"/>
      <path d="M176 100L200 180L224 100Q200 88 176 100Z" fill="#eef1ee"/><path d="M200 170V336" stroke="${l}" stroke-width="4"/>
      <path d="M112 310H288L284 340H116Z" fill="${d}" stroke="${s}" stroke-width="1.6" stroke-dasharray="5 3"/>
      <path d="M116 160H186M214 160H284M150 206L168 308M250 206L232 308" stroke="${s}" stroke-width="1.8" stroke-dasharray="5 3" fill="none"/>` +
      mirror(`<path d="M130 164H178V204L154 214L130 204Z" fill="${tint(c, 0.12)}" stroke="${s}" stroke-width="1.6" stroke-dasharray="5 3"/><path d="M128 162H180V176L154 188L128 176Z" fill="${d}"/><circle cx="154" cy="178" r="3.6" fill="${s}"/>
        <path d="M156 78L200 176L160 160L132 104Q142 88 156 78Z" fill="${tint(c, 0.16)}" stroke="${l}" stroke-width="1.5"/>`) +
      [196, 230, 264, 298, 326].map((y) => `<circle cx="209" cy="${y}" r="4.4" fill="${s}" stroke="${shade(s, 0.4)}"/>`).join('');
  },
  trousers(c) {
    const d = shade(c, 0.14), l = shade(c, 0.34);
    return `<path d="M136 48H264L292 352Q254 364 216 358L200 156L184 358Q146 364 108 352Z" fill="${c}"/>
      <path d="M264 48L292 352Q272 360 256 360L236 52Z" fill="${d}" opacity=".8"/><path d="M200 156L184 358Q172 360 164 360L190 110Z" fill="${d}" opacity=".8"/>
      <path d="M134 44H266L268 70H132Z" fill="${tint(c, 0.12)}" stroke="${l}" stroke-width="1.5"/>
      ${[150, 178, 218, 246].map((x) => `<rect x="${x}" y="40" width="7" height="34" rx="2" fill="${d}"/>`).join('')}
      <circle cx="200" cy="57" r="4.6" fill="${l}"/><path d="M200 70V150M200 72Q218 100 200 126" stroke="${l}" stroke-width="2" fill="none"/>
      <path d="M134 76Q152 104 126 122M266 76Q248 104 274 122" stroke="${l}" stroke-width="2.4" fill="none"/>
      <path d="M146 130L142 350M254 130L258 350" stroke="${l}" stroke-width="1.6" opacity=".4"/>
      <path d="M109 340Q146 352 185 346M215 346Q254 352 291 340" stroke="${l}" stroke-width="1.6" fill="none" opacity=".6"/>`;
  },
  shawl(c) {
    const d = shade(c, 0.16), l = shade(c, 0.34), g = tint(c, 0.6);
    const fr = (x0, x1, y0, y1, n) => Array.from({ length: n }, (_, i) => { const x = x0 + ((x1 - x0) * i) / (n - 1), y = y0 + Math.sin((i / (n - 1)) * Math.PI) * 10; return `<path d="M${x} ${y}l${i % 2 ? 2 : -2} ${y1 - y0}" stroke="${g}" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
    return `${fr(176, 312, 318, 348, 24)}<path d="M150 60Q230 44 296 66L320 316Q246 334 170 316Z" fill="${d}"/>
      <path d="M178 286Q248 302 317 286M176 270Q246 286 316 270" stroke="${g}" stroke-width="4" fill="none" opacity=".75"/>
      ${fr(84, 226, 296, 330, 26)}<path d="M112 72Q176 50 236 64Q206 170 232 294Q156 314 78 294Q100 180 112 72Z" fill="${c}"/>
      <path d="M236 64Q206 170 232 294Q216 299 204 301Q186 170 208 60Z" fill="${d}" opacity=".7"/>
      <path d="M142 66Q128 180 118 300M172 60Q160 180 160 304" stroke="${l}" stroke-width="2.4" fill="none" opacity=".35"/>
      <path d="M82 262Q156 282 229 262M84 244Q156 264 228 244" stroke="${g}" stroke-width="5" fill="none"/>
      ${Array.from({ length: 8 }, (_, i) => `<path d="M${94 + i * 17} ${255 + Math.sin((i / 7) * 3.14) * 8}l6 -7 6 7 -6 7z" fill="${g}"/>`).join('')}`;
  },
  topi(c) {
    const id = 'tp' + ++artId, l = shade(c, 0.4), cols = ['#f1c667', '#ffffff', '#1d6f77', '#f1c667'];
    let pat = '';
    for (let r = 0; r < 9; r++) for (let i = 0; i < 13; i++) {
      const x = 70 + i * 22 + (r % 2) * 11, y = 104 + r * 22;
      pat += `<path d="M${x} ${y - 9}l9 9-9 9-9-9z" fill="${cols[(r + i) % 4]}" opacity=".92"/><path d="M${x} ${y - 4}l4 4-4 4-4-4z" fill="${c}"/>`;
    }
    return `<clipPath id="${id}"><path d="M84 272L116 140Q190 78 292 146L320 268Q206 318 84 272Z"/></clipPath>
      <g clip-path="url(#${id})"><rect x="60" y="70" width="290" height="250" fill="${c}"/>${pat}
      <path d="M116 140Q190 78 292 146Q236 176 176 168Q138 162 116 140Z" fill="${l}" opacity=".5"/><path d="M262 120L330 110V320H280Z" fill="${l}" opacity=".28"/>
      <path d="M70 236Q206 290 336 232V330H70Z" fill="${l}" opacity=".35"/></g>
      <path d="M116 140Q138 162 176 168Q236 176 292 146" fill="none" stroke="${l}" stroke-width="3"/>`;
  },
  tote(c) {
    const d = shade(c, 0.13), l = shade(c, 0.32);
    return `<path d="M150 160V104Q150 52 200 52Q250 52 250 104V160" fill="none" stroke="${l}" stroke-width="13"/>
      <path d="M102 146H298L314 352Q200 366 86 352Z" fill="${c}"/><path d="M298 146L314 352Q292 356 272 357L266 146Z" fill="${d}"/>
      <path d="M102 146H298L299 162H101Z" fill="${d}"/><path d="M146 172V112Q146 44 200 44Q254 44 254 112V172" fill="none" stroke="${tint(c, 0.25)}" stroke-width="12"/>
      <g fill="none" stroke="#0a5560" stroke-width="9" stroke-linecap="round"><path d="M146 296V258Q146 230 170 230Q194 230 194 258V296M194 258Q194 230 218 230Q242 230 242 258V280Q242 298 260 294"/></g>
      <path d="M130 200Q136 280 124 350" stroke="${l}" stroke-width="2" fill="none" opacity=".35"/>`;
  },
};

/* view: front | detail | hem */
function productArt(p, { color, view = 'front', bg } = {}) {
  const c = color || p.colors[0].hex;
  const box = { front: '0 0 400 400', detail: p.crop || '120 60 160 160', hem: '150 220 160 160' }[view];
  return `<svg class="art" viewBox="${box}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p.name)}">
    <rect width="400" height="400" fill="${bg || p.bg}"/><ellipse cx="200" cy="364" rx="128" ry="13" fill="${shade(bg || p.bg, 0.25)}" opacity=".55"/>${GARMENTS[p.art](c)}</svg>`;
}

/* ---------- Brand marks ---------- */
function logoMark(size = 36) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="var(--field)"/>
    <g fill="none" stroke-width="6" stroke-linecap="round"><path d="M22 35V22a7 7 0 0 1 14 0V35" stroke="var(--twin)"/><path d="M12 35V22a7 7 0 0 1 14 0V35" stroke="#fff"/></g></svg>`;
}
function twinMark(size = 40, on = true) {
  const a = on ? "var(--twin)" : '#93a5a8', b = on ? "color-mix(in srgb,var(--twin) 50%,#fff)" : '#c3cfd1';
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="30" cy="24" r="16" fill="${b}"/><circle cx="19" cy="24" r="16" fill="${a}"/>
    <g fill="#fff"><circle cx="14" cy="21" r="2.3"/><circle cx="24" cy="21" r="2.3"/></g><path d="${on ? 'M13 28q6 6 12 0' : 'M14 30h10'}" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
}
/* ---------- Portraits ---------- */
const PEOPLE = {
  aarav: { bg: '#bfe0e2', skin: '#c98f66', hair: '#20191a', top: '#0a5560', style: 'short' },
  maya: { bg: '#ffd3c4', skin: '#dba57d', hair: '#2b1c1a', top: '#b5341a', style: 'long' },
  aama: { bg: '#f7dfa6', skin: '#c28a62', hair: '#8e8886', top: '#8c2340', style: 'bun', tika: 1 },
  rohan: { bg: '#cfd9e8', skin: '#b97e56', hair: '#17181c', top: '#2f4a6d', style: 'curly', beard: 1 },
  sunita: { bg: '#d6e6c9', skin: '#d59c73', hair: '#3a2320', top: '#3c6b46', style: 'bob' },
  prakriti: { bg: '#f3cfdc', skin: '#d9a27a', hair: '#241a1d', top: '#7d3b5c', style: 'bun' },
  bikash: { bg: '#e2d8c8', skin: '#b67b54', hair: '#1c1716', top: '#5a4636', style: 'topi' },
  sabina: { bg: '#cbe5dd', skin: '#cf9870', hair: '#1f1718', top: '#d8743c', style: 'long' },
  anil: { bg: '#d3e3d0', skin: '#b87f58', hair: '#1d1a1b', top: '#34508c', style: 'curly' },
  deepa: { bg: '#f1dcc4', skin: '#d39a70', hair: '#2a1d1c', top: '#2f7466', style: 'bob' },
  kiran: { bg: '#e6e0f0', skin: '#c08558', hair: '#26201f', top: '#54467a', style: 'short', glasses: 1 },
};
function portrait(id) {
  const p = PEOPLE[id] || PEOPLE.aarav, h = p.hair;
  const back = { long: `<path d="M20 38Q18 14 40 13Q62 14 60 38L64 66H16Z" fill="${h}"/>`, bob: `<path d="M20 38Q18 14 40 13Q62 14 60 38L61 52H19Z" fill="${h}"/>`, bun: `<circle cx="40" cy="12" r="9" fill="${h}"/>` }[p.style] || '';
  const front = {
    long: `<path d="M24 36Q24 18 42 17Q56 18 56 36Q48 32 43 23Q36 33 24 36Z" fill="${h}"/>`, bob: `<path d="M23 38Q22 17 40 16Q58 17 57 38Q55 28 50 26Q36 30 27 27Q24 30 23 38Z" fill="${h}"/>`,
    bun: `<path d="M24 36Q23 17 40 16Q57 17 56 36Q52 25 40 23Q28 25 24 36Z" fill="${h}"/>`, short: `<path d="M23 35Q20 14 41 14Q60 14 57 35Q55 26 50 24Q38 27 30 23Q25 27 23 35Z" fill="${h}"/>`,
    curly: `<g fill="${h}"><circle cx="28" cy="23" r="7"/><circle cx="37" cy="18" r="8"/><circle cx="47" cy="19" r="8"/><circle cx="54" cy="26" r="6"/><circle cx="25" cy="30" r="4"/></g>`,
    topi: `<path d="M22 28L27 10Q42 4 55 12L58 28Q40 34 22 28Z" fill="#a83232"/><path d="M27 20l5-5 5 5-5 5zM38 19l5-5 5 5-5 5zM49 21l4-4 4 4-4 5z" fill="#f1c667"/>`,
  }[p.style];
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${p.bg}"/>${back}<path d="M10 82Q12 58 40 58Q68 58 70 82Z" fill="${p.top}"/>
    <path d="M33 48H47V60Q40 66 33 60Z" fill="${shade(p.skin, 0.14)}"/><ellipse cx="40" cy="37" rx="16.5" ry="19" fill="${p.skin}"/>
    ${p.beard ? `<path d="M24 40Q25 58 40 58Q55 58 56 40Q52 49 40 48Q28 49 24 40Z" fill="${h}"/>` : ''}${front}
    <g fill="#1d1616"><circle cx="33.5" cy="37" r="1.9"/><circle cx="46.5" cy="37" r="1.9"/></g><path d="M34.5 46Q40 50.5 45.5 46" stroke="${p.beard ? '#f3d3c0' : '#7c3a2c'}" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${p.glasses ? '<g fill="none" stroke="#2b2b33" stroke-width="1.6"><circle cx="33" cy="37" r="5.4"/><circle cx="47" cy="37" r="5.4"/><path d="M38.4 37h3.2"/></g>' : ''}${p.tika ? '<circle cx="40" cy="27.5" r="2.4" fill="#c8321c"/>' : ''}</svg>`;
}

/* ---------- Scenes for stories, covers and hub images ---------- */
const SCENES = {
  mountain: `<rect width="360" height="640" fill="#f9b48c"/><rect y="0" width="360" height="210" fill="#f58f6c"/><circle cx="250" cy="232" r="46" fill="#ffe9bd"/>
    <path d="M0 340L70 232L112 286L176 178L250 300L300 244L360 320V640H0Z" fill="#8a5b78"/><path d="M176 178L146 229L166 222L180 240L196 220L212 237Z" fill="#fff1e6"/><path d="M70 232L52 260L68 256L82 268L88 255Z" fill="#fff1e6"/>
    <path d="M0 400Q90 330 180 384T360 360V640H0Z" fill="#5c3f63"/><path d="M0 480Q120 400 220 462T360 440V640H0Z" fill="#2f2b49"/><path d="M0 566Q140 500 360 556V640H0Z" fill="#171b33"/>
    <path d="M40 330Q180 392 330 318" stroke="#2f2b49" stroke-width="2" fill="none"/>${['#2f7f9b', '#fff', '#d8402a', '#3c8a55', '#f3b63f', '#2f7f9b', '#fff', '#d8402a'].map((c, i) => `<path d="M${66 + i * 32} ${340 + Math.sin(((i + 1) / 9) * 3.14) * 20}h18v20h-18z" fill="${c}"/>`).join('')}
    <g fill="#0c0f1f"><circle cx="118" cy="482" r="9"/><path d="M108 494h20l6 44h-10l-4 32h-10l-3-32h-8z"/><rect x="98" y="494" width="13" height="26" rx="4"/><circle cx="160" cy="490" r="8"/><path d="M151 501h18l5 40h-9l-3 30h-9l-3-30h-7z"/></g>`,
  tea: `<rect width="360" height="640" fill="#1c5960"/><rect y="400" width="360" height="240" fill="#a5643c"/><path d="M0 400h360v14H0zM0 470h360M0 550h360" fill="#7f4829" stroke="#8d5230" stroke-width="3"/>
    <rect x="40" y="60" width="280" height="260" rx="6" fill="#f6cf9b"/><path d="M40 260L110 180L160 230L230 140L320 240V320H40Z" fill="#7fa6a2"/><path d="M180 60v260M40 190h280" stroke="#e9eeea" stroke-width="10"/><rect x="40" y="60" width="280" height="260" rx="6" fill="none" stroke="#e9eeea" stroke-width="12"/>
    <ellipse cx="180" cy="520" rx="122" ry="26" fill="#6e3c21" opacity=".6"/><ellipse cx="180" cy="506" rx="110" ry="24" fill="#f3efe6"/><path d="M112 392H248L234 488Q180 508 126 488Z" fill="#fffaf0"/><path d="M248 408q42-4 36 30t-44 30" fill="none" stroke="#fffaf0" stroke-width="13"/><path d="M226 392H248L234 488Q222 494 210 497Z" fill="#dcd3c2"/><ellipse cx="180" cy="392" rx="68" ry="14" fill="#e4dccd"/><ellipse cx="180" cy="394" rx="58" ry="10" fill="#b8703a"/>
    <path d="M156 364q-14-20 2-38t0-38M196 360q-14-20 2-38t0-38" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".55"/>`,
  momo: `<rect width="360" height="640" fill="#e8a23c"/><path d="M0 0H360V150Q180 210 0 150Z" fill="#d98a24"/><circle cx="180" cy="350" r="158" fill="#a86c1a" opacity=".45"/><circle cx="180" cy="338" r="156" fill="#fbf7ee"/><circle cx="180" cy="338" r="128" fill="#ece4d3"/>
    <circle cx="180" cy="338" r="40" fill="#8f2415"/><circle cx="180" cy="338" r="33" fill="#d84a28"/><path d="M164 330q14-12 30 0M170 348q12 8 22-2" stroke="#ffb27d" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283; return `<g transform="translate(${180 + Math.cos(a) * 86} ${338 + Math.sin(a) * 86}) rotate(${i * 45})"><ellipse cy="4" rx="31" ry="27" fill="#c9b998"/><ellipse rx="30" ry="26" fill="#fff8e8"/><path d="M0 0L-20-14M0 0L0-23M0 0L20-14M0 0L22 9M0 0L-22 9M0 0L0 22" stroke="#d9c8a4" stroke-width="3" stroke-linecap="round"/><circle r="5" fill="#d9c8a4"/></g>`; }).join('')}`,
  rooftops: `<rect width="360" height="640" fill="#9fd4dd"/><rect width="360" height="190" fill="#7cc0cf"/><path d="M0 330L80 250L130 290L210 220L290 300L360 256V420H0Z" fill="#cfe8ea"/><path d="M0 380Q100 330 190 366T360 346V460H0Z" fill="#5f9c92"/>
    <g><path d="M206 350H326V640H206Z" fill="#b5512f"/><path d="M186 356L266 306L346 356Z" fill="#7d2f1c"/><path d="M222 306L266 272L310 306Z" fill="#7d2f1c"/><rect x="236" y="306" width="60" height="16" fill="#c96a42"/><path d="M262 250h8v24h-8z" fill="#f3b63f"/>
    <path d="M0 430H150V640H0Z" fill="#d98a5a"/><path d="M-10 432H164V416H-10Z" fill="#8a4a2c"/><path d="M118 500H252V640H118Z" fill="#e9c9a0"/><path d="M108 500H262V486H108Z" fill="#a3683f"/></g>
    ${[[24, 470], [84, 470], [24, 550], [84, 550], [232, 392], [284, 392], [288, 470], [140, 536], [196, 536]].map(([x, y]) => `<rect x="${x}" y="${y}" width="32" height="44" rx="3" fill="#4b2a22"/><path d="M${x + 16} ${y}v44M${x} ${y + 20}h32" stroke="#e8b777" stroke-width="3"/>`).join('')}
    <path d="M60 416Q110 260 92 150M300 300Q270 190 288 96" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M92 104l30 38-30 46-30-46z" fill="#d8402a"/><path d="M92 104v84M62 142h60" stroke="#8c2315" stroke-width="2"/><path d="M288 54l26 34-26 40-26-40z" fill="#f3b63f"/><path d="M288 54v74M262 88h52" stroke="#a8741a" stroke-width="2"/>`,
};
function railScene(p) {
  const b = p.bg;
  return `<svg class="art" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p.name)} on a rail"><rect width="360" height="640" fill="${b}"/><path d="M0 0H360V640H250Q180 300 0 210Z" fill="${tint(b, 0.28)}"/>
    <rect y="546" width="360" height="94" fill="${shade(b, 0.28)}"/><path d="M-10 120H370" stroke="#3b2a20" stroke-width="9"/><path d="M180 120q0-20 14-20t12 16q-2 12-26 16v12L96 192h168l-84-48" fill="none" stroke="#3b2a20" stroke-width="5"/>
    <ellipse cx="180" cy="566" rx="118" ry="13" fill="${shade(b, 0.42)}" opacity=".6"/><g transform="translate(-6 138) scale(.93)">${GARMENTS[p.art](p.colors[0].hex)}</g></svg>`;
}

/* A product as drawn art. p: { name, art, bg, colors } */
export function productSvg(p, color, view = 'front') {
  const bg = hexOr(p.bg, '#d9e6ea');
  if (!GARMENTS[p.art]) return `<svg class="art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p.name)}"><rect width="400" height="400" fill="${bg}"/><g fill="none" stroke="${shade(bg, 0.45)}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"><path d="M120 150h160l18 160H102z"/><path d="M155 150v-20a45 45 0 0 1 90 0v20"/></g></svg>`;
  return productArt({ name: p.name, art: p.art, bg, colors: [{ hex: hexOr(p.colors?.[0]?.hex, '#f6f3ec') }] }, { color: hexOr(color, undefined), view });
}
export function railSvg(p) {
  return GARMENTS[p.art] ? railScene({ name: p.name, art: p.art, bg: hexOr(p.bg, '#d9e6ea'), colors: [{ hex: hexOr(p.colors?.[0]?.hex, '#f6f3ec') }] }) : productSvg(p);
}
export const SCENE_NAMES = ['tea', 'mountain', 'momo', 'rooftops'];
export function sceneSvg(name, wide = false) {
  const key = SCENES[name] ? name : 'rooftops';
  const box = wide ? { mountain: '0 165 360 200', rooftops: '0 185 360 250' }[key] || '0 200 360 240' : '0 0 360 640';
  return `<svg class="art" viewBox="${box}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration">${SCENES[key]}</svg>`;
}
/* The shop front shows the first drawn products in its window. */
export function storefrontSvg(name, color, products: any[] = []) {
  const c0 = hexOr(color, '#0a5560'), c1 = shade(c0, 0.45), aw = '#ff6b4a', aw2 = '#c8421f';
  const win = products.filter((p) => GARMENTS[p.art]).slice(0, 3);
  return `<svg class="art" viewBox="0 0 900 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(name)} shop front">
    <rect width="900" height="400" fill="${c0}"/><path d="M0 0H900V34H0Z" fill="${c1}"/><rect y="372" width="900" height="28" fill="#c9bda9"/>
    <rect x="70" y="120" width="500" height="236" fill="#fbe3bd"/><rect x="70" y="300" width="500" height="56" fill="#e4bd86"/><path d="M96 150H544" stroke="#5b3a22" stroke-width="6" stroke-linecap="round"/>
    ${win.map((p, i) => `<g transform="translate(${98 + i * 130} 150) scale(.46)">${GARMENTS[p.art](hexOr(p.colors?.[0]?.hex, '#f6f3ec'))}</g>`).join('')}
    <path d="M100 120L210 356H150L70 184V120ZM400 120L510 356H484L374 120Z" fill="#fff" opacity=".16"/><rect x="70" y="120" width="500" height="236" fill="none" stroke="${c1}" stroke-width="12"/>
    <rect x="630" y="120" width="170" height="252" fill="${c1}"/><rect x="646" y="136" width="138" height="150" fill="#f8d9a8"/><rect x="646" y="300" width="138" height="58" fill="${c0}"/><circle cx="776" cy="296" r="6" fill="#f3b63f"/>
    ${Array.from({ length: 19 }, (_, i) => `<path d="M${40 + i * 43} 62h43v46q-21.5 22-43 0z" fill="${i % 2 ? '#fff4ee' : aw}"/>`).join('')}<path d="M40 56H857V70H40Z" fill="${aw2}"/>
    <text x="450" y="28" font-family="Mukta,sans-serif" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">${esc(name)}</text>
    <g transform="translate(822 300)"><path d="M4 34H52L46 74H10Z" fill="#b5512f"/><path d="M28 36Q4 10 12-14Q30 4 28 36Q26-6 44-22Q52 10 28 36Z" fill="#3c8a55"/></g></svg>`;
}
/* Initials on a colour, for people and shops without a picture. */
export function initialsSvg(name, color) {
  const t = (String(name).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) || ['M']).slice(0, 2).map((w) => [...w][0].toUpperCase()).join('');
  const pal = ['#0b6474', '#8a2f4f', '#2e6b4f', '#6a4a9c', '#a34a1f', '#2c5f8a', '#5a4636'];
  let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${hexOr(color, pal[h % pal.length])}"/><text x="40" y="51" font-family="Mukta,'Anek Devanagari',sans-serif" font-size="32" font-weight="700" fill="#fff" text-anchor="middle">${esc(t)}</text></svg>`;
}
export { logoMark, twinMark, portrait };
