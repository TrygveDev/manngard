// Everything about getting a microphone out of a browser: which browser this is, where it asks,
// what went wrong when it says no, and what the player has to press to fix it.

import { ui } from './labels.js';
export { ui };
export const env = (() => {
  const ua = navigator.userAgent, d = navigator.userAgentData, brands = (d?.brands || []).map(b => b.brand).join(' ');
  const os = /Win/i.test(d?.platform || ua) ? 'windows' : /Mac/i.test(d?.platform || ua) ? 'mac' : /CrOS/.test(ua) ? 'chromeos' : /Linux/i.test(ua) ? 'linux' : 'other';
  const id = navigator.brave ? 'brave' : /Edg\//.test(ua) || /Edge/.test(brands) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /Firefox\//.test(ua) ? 'firefox' : /Chrom(e|ium)\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other';
  const name = { brave: 'Brave', edge: 'Edge', opera: 'Opera', firefox: 'Firefox', chrome: 'Chrome', safari: 'Safari', other: 'Your browser' }[id];
  const rtl = /^(ar|fa|he|iw|ur)/.test(ui?.lang); // these put the whole browser window the other way round
  const phone = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  return { os, id, name, rtl, phone, framed: window.top !== window, chromium: ['brave', 'edge', 'opera', 'chrome'].includes(id) };
})();

// ---- where the browser puts its question
// Page zoom shrinks our pixels but not the browser's own popup, so undo it. A sidebar also makes the two widths differ: only trust real zoom steps.
function zoom() { if (env.framed) return 1; const z = outerWidth / innerWidth; return [.5, .67, .75, .8, .9, 1.1, 1.25, 1.5, 1.75, 2].find(s => Math.abs(s - z) < .025) || 1; }

/** Best guess, in page pixels: the point the player has to press, and where our sign fits beside the popup. */
const mirror = (e, s) => e.rtl ? { ...s, x: innerWidth - s.x, sign: { ...s.sign, left: innerWidth - s.sign.left, dir: { left: 'right' }[s.sign.dir] || s.sign.dir } } : s;
export const promptSpot = (e = env) => { if (e.framed) return null; const s = prompt(e); s.sign.top ??= s.y; return mirror(e, s); };
export const iconSpot = (e = env) => { const s = e.framed ? null : icon1(e); // inside another site's page we can't know where the window is
  return s && mirror(e, s); };
function prompt(e) {
  const z = zoom();
  if (e.id === 'safari') return { x: innerWidth / 2, y: 190, sign: { left: innerWidth / 2, top: 330, dir: 'up', centre: true } };
  if (e.id === 'firefox') { const l = Math.max(110, innerWidth * .1); return { x: l + 220, y: 170 / z, sign: { left: Math.min(l + 450, innerWidth - 380), dir: 'left' } }; }
  if (e.id === 'edge') return { x: 216 / z, y: 226 / z, sign: { left: 376 / z, dir: 'left' } };
  return { x: 276 / z, y: 236 / z, sign: { left: 458 / z, dir: 'left' } }; // Chrome and its relatives: three stacked buttons, the first one is right
}
/** The small icon left of the address that opens this site's permissions. Only where its place is predictable. */
function icon1(e) { const z = zoom(); return ['chrome', 'brave'].includes(e.id) ? { x: 118 / z, y: 0, sign: { left: 118 / z, top: 16, dir: 'up' } } : null; }

// Quote the button exactly as this browser writes it, whatever language it is in.
const q = t => `\u201c${t}\u201d`;
export function signText(e = env, u = ui) {
  if (['chrome', 'brave'].includes(e.id)) return ['Press the top button', u ? q(u.visit) : 'It lets this page use your microphone'];
  if (e.id === 'edge') { const t = { en: 'Allow while visiting the site', nb: 'Tillat når du besøker området' }[u?.lang?.slice(0, 2)]; return ['Press the top button', t ? q(t) : 'It lets this page use your microphone']; } // Edge has its own translations, these two are read off the real thing
  return [u ? `Press ${q(u.allow)}` : 'Say yes to this', 'It lets this page use your microphone'];
}

// ---- permission
const query = () => navigator.permissions?.query({ name: 'microphone' });
export async function permission() { try { return (await query()).state; } catch { return 'unknown'; } }
export async function watchPermission(fn) { try { const p = await query(); p.onchange = () => fn(p.state); } catch { } }

/** Turns a getUserMedia failure into one of our screens. `ms` is how long the browser took to say no: a person needs longer than a remembered block. */
export async function diagnose(err, ms) {
  if (!navigator.mediaDevices?.getUserMedia) return isSecureContext ? 'unsupported' : 'insecure';
  const n = err?.name, perm = await permission();
  if (n === 'NotAllowedError' || n === 'SecurityError') {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (env.framed && policy?.allowsFeature && !policy.allowsFeature('microphone')) return 'framed';
    if (/system/i.test(err.message) || perm === 'granted') return 'system';
    return perm === 'denied' || ms < 250 ? 'blocked' : 'dismissed';
  }
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'none';
  return 'busy';
}

// ---- what to tell the player
const icon = {
  sliders: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h9m6 0h3M3 16h3m6 0h9"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/></svg>',
  micoff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9V6a3 3 0 0 1 6 0v5m-1.2 2.4A3 3 0 0 1 9 12M6 11.5a6 6 0 0 0 9.6 4.8M18 11.5a6 6 0 0 1-.5 2.4M12 17.8V21M4 3l16 18"/></svg>',
};
const pic = k => `<i class="ico">${icon[k]}</i>`;
const MIC = ui?.mic || 'Microphone', ALLOW = ui?.allow || 'Allow';
const unblock = {
  chrome: [`Click this icon ${pic('sliders')} left of the address.`, `Turn on <b>${MIC}</b>.`, 'Come back here. It carries on by itself.'],
  edge: [`Click the icon left of the address, then ${/^en/.test(ui?.lang) ? '<b>Permissions for this site</b>' : 'the line about permissions for this site'}.`, `Set <b>${MIC}</b> to <b>${ALLOW}</b>.`, 'Come back here. If nothing happens, press Try again.'],
  firefox: [`Click the crossed-out microphone ${pic('micoff')} left of the address.`, 'Press the <b>X</b> next to <b>Blocked</b>.', `Press Try again, and this time choose <b>${ALLOW}</b>.`],
  safari: ['Open <b>Safari</b> \u203a <b>Settings</b> \u203a <b>Websites</b> \u203a <b>Microphone</b>.', 'Set this site to <b>Allow</b>.', 'Press Try again.'],
  other: ['Click the icon left of the address.', 'Allow the microphone for this site.', 'Press Try again.'],
}; unblock.brave = unblock.chrome; unblock.opera = unblock.other;
const system = {
  windows: ['Press the button below. It opens the right page in Windows Settings.', 'Turn on the switches at the top of that page.', 'Further down, turn on the one for desktop apps.'],
  mac: ['Open <b>System Settings</b> \u203a <b>Privacy & Security</b> \u203a <b>Microphone</b>.', `Turn on <b>${env.name}</b>.`, `If ${env.name} asks to reopen, let it.`],
}[env.os] || ['Open the privacy settings on your computer.', `Let ${env.name} use the microphone.`];

export const TROUBLE = {
  dismissed: { h: 'The question went away', p: `${env.name} closed it before you answered. It will ask again.`, again: 'Ask me again' },
  blocked: { h: `${env.name} is blocking it`, p: 'Someone said no to the microphone on this page. To undo that:', steps: unblock[env.id], again: 'Try again', icon: true },
  system: { h: `${env.name} isn't allowed to listen`, p: 'This page may use your microphone, but your computer is stopping the browser.', steps: system, again: 'Try again', win: 'ms-settings:privacy-microphone' },
  none: { h: 'No microphone found', p: 'Plug one in, or turn your headset on. This page notices by itself.', again: 'Look again', win: 'ms-settings:sound' },
  busy: { h: 'Something else has your microphone', p: 'Close other calls or recording programs, then try again. Unplugging it and plugging it back in also works.', again: 'Try again' },
  framed: { h: 'This page can\u2019t ask from here', p: 'The site you opened the game on doesn\u2019t let it use a microphone. In its own tab, it can.', tab: true },
  insecure: { h: 'This address can\u2019t use a microphone', p: 'Browsers only allow microphones on addresses that start with https. Ask for the https version of the link.' },
  unsupported: { h: 'This browser can\u2019t use a microphone', p: 'Open the same link in Chrome, Edge, Firefox or Safari.' },
};
export const canOpenSettings = env.os === 'windows';

// ---- devices
/** "Default - Microphone (5- Shure MV7) (14ed:1012)" becomes "Shure MV7". */
export function niceLabel(s) { s = s.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').replace(/^(default|communications|standard|kommunikasjon)\s*-\s*/i, ''); const m = s.match(/^([^()]+)\((?:\d+-\s*)?(.+)\)$/); return (m ? /^(built.?in|bluetooth|usb|virtual|aggregate|airplay)$/i.test(m[2]) ? m[1] : m[2] : s).trim(); }
export async function listMics(cur = {}) { // `on` marks the one in use, also when the browser only calls it "default"
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.label), real = all.filter(d => !['default', 'communications'].includes(d.deviceId)), l = real.length ? real : all;
  const g = all.find(d => d.deviceId === cur.id)?.groupId || cur.group, used = all.find(d => d.deviceId === cur.id); let on = l.find(d => d === used) || l.find(d => g && d.groupId === g); if (!on && used) l.unshift(on = used);
  const names = l.map(d => niceLabel(d.label)); return l.map((d, i) => ({ id: d.deviceId, on: d === on, name: names.filter(n => n === names[i]).length > 1 ? d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '') : names[i] }));
}
