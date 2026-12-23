// Before the forest: title, radio check (microphone), and the sign-in sheet where the party gathers.
// The scene behind it is the real one. The mouse holds the flashlight.
import { env, permission, watchPermission, diagnose, promptSpot, iconSpot, signText, TROUBLE, canOpenSettings, listMics, niceLabel } from './mic.js';
import { clamp, damp } from './util.js';
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/**
 * api: { audio, store, params, peers(): Map, netId(), isHost(), hostId(), load(code), progress(): 0..1, enter(host, code), go(late), hello(), lampFlicker(), echo() }
 */
export function makeMenu(api) {
  const { audio, store, params } = api, root = $('menu');
  let greet = null, met = new Set(), step = 'home', state = '', code = '', heard = 0, checkT = 0, peak = 0, floor = .006, clear = false, echoed = false, asking = false, asked = 0, scan = null, hold = null, entered = false, waitT = 0, sig = '';

  // ---- flashlight: follows the pointer on a loose wrist, or points at whatever matters right now
  const beam = { x: innerWidth * .56, y: innerHeight * .5, vx: 0, vy: 0, tx: innerWidth * .56, ty: innerHeight * .5, idle: 9 };
  addEventListener('pointermove', e => { beam.tx = e.clientX; beam.ty = e.clientY; beam.idle = 0; greet = null; if (hold?.soft) hold = null; });
  const pointAt = (x, y, soft = false) => { hold = { x, y, soft }; };
  const lit = [...document.querySelectorAll('.retro, .paper')];
  function moveBeam(dt, T) {
    beam.idle += dt; let x = beam.tx, y = beam.ty; if (hold) { x = hold.x; y = hold.y; } else if (beam.idle > 7 && !calm) { x += Math.sin(T * .31) * innerWidth * .13; y += Math.sin(T * .47 + 1) * innerHeight * .06; }
    const k = 46, c = 10.5; beam.vx += ((x - beam.x) * k - beam.vx * c) * dt; beam.vy += ((y - beam.y) * k - beam.vy * c) * dt; beam.x += beam.vx * dt; beam.y += beam.vy * dt;
    for (const n of lit) { if (!n.offsetParent) continue; const r = n.getBoundingClientRect(); n.style.setProperty('--x', (beam.x - r.left).toFixed(0) + 'px'); n.style.setProperty('--y', (beam.y - r.top).toFixed(0) + 'px'); }
    return { x: clamp(beam.x / innerWidth, -.1, 1.1) * 2 - 1, y: 1 - clamp(beam.y / innerHeight, -.1, 1.1) * 2 };
  }

  let lampV = 1; const lamp = v => { if (Math.abs(v - lampV) > .03 || (v === 0) !== (lampV === 0)) { lampV = v; root.style.setProperty('--lamp', v.toFixed(2)); } }; // the title and the sheet are lit by the same flashlight as the trees

  // ---- steps
  function show(s) { if (step === 'mic' && s !== 'mic') { stopScan(); if (audio.air) audio.radioOff(); } step = s; root.dataset.step = s; root.scrollTop = 0; status(''); requestAnimationFrame(() => { const n = s === 'line' ? $('signin') : s === 'mic' ? $('iver') : null; if (n) { const r = n.getBoundingClientRect(); pointAt(r.left + r.width * .5, r.top + r.height * .45, true); } }); }
  const status = t => { $('load').textContent = t; };
  function setName() { const n = $('name').value.trim(); store.set('name', n); return n; }

  async function begin(asHost) {
    if (!asHost) { const c = $('code').value.trim().toUpperCase(); if (!c) { $('code').focus(); status('Type the party code first.'); return; } code = c; } else code = api.freshCode();
    api.setHost(asHost, setName()); audio.resume(); api.load(code).catch(fail);
    if (params.has('nomic')) return line();
    const perm = await permission(); if (perm === 'granted' && store.get('micok')) { if (!await open(store.get('mic'))) return line(); return show('mic'), render(state); }
    show('mic'); render(perm === 'denied' ? 'blocked' : perm === 'granted' ? 'check' : 'ask'); if (perm === 'granted') request(store.get('mic')); else if (perm !== 'denied') audio.radioWhenReady('base_check');
  }
  const fail = e => { console.error(e); status('The forest did not load: ' + e.message + '. Check your connection and reload the page.'); };

  // ---- getting hold of the microphone. Returns '' when it worked, otherwise the name of the problem.
  async function open(id) {
    const t = performance.now(); try { if (!navigator.mediaDevices?.getUserMedia) throw 0; await audio.openMic(id); store.set('micok', 1); store.set('mic', audio.micId || ''); api.hello(); if (step === 'line') { myMic(); drawLine(); } return state = ''; }
    catch (e) { if (id && ['OverconstrainedError', 'NotFoundError'].includes(e?.name)) return open(); return state = await diagnose(e, performance.now() - t); }
  }
  async function request(id) {
    const ask = () => { document.body.classList.add('asking'); if (step === 'mic') render('asking'); sign(promptSpot(), signText()); }; if (asking) { ask(); return ''; }
    asking = true; asked = performance.now(); const perm = await permission(); if (perm !== 'granted') ask();
    const bad = await open(id); asking = false; sign(null); document.body.classList.remove('asking'); if (step === 'mic') render(bad || 'check'); return bad;
  }
  function sign(spot, text) {
    const n = $('sign'); if (!spot) { n.className = ''; if (hold && !hold.soft) hold = null; return; }
    const s = spot.sign; n.firstChild.textContent = text[0]; n.lastChild.textContent = text[1] || ''; n.style.left = s.left + 'px'; n.style.top = s.top + 'px'; n.className = `on ${s.dir}${s.centre ? ' centre' : ''}`; pointAt(spot.x, spot.y);
  }
  watchPermission(s => { if (s === 'granted' && !audio.stream) { if (step === 'mic') request(store.get('mic')); else if (!asking && (step === 'line' || document.body.classList.contains('play'))) open(store.get('mic')).then(pauseMic); } });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (step === 'mic' && state === 'none') request(); else if (scan) startScan(); });
  audio.onunplug = async () => {
    const inside = document.body.classList.contains('play'), tell = t => inside ? api.say(t) : step === 'line' && status(t), perm = await permission(), off = perm === 'denied' || perm === 'prompt'; // taken back in the browser, not pulled out: asking again would be rude
    const bad = off ? 'blocked' : await open(); if (bad) { audio.closeMic(); api.hello(); } tell(off ? `${env.name} turned your microphone off for this page.` : bad ? `Your microphone was unplugged.${inside ? ' Press Esc to choose another.' : ''}` : `Your microphone was unplugged. Now using ${micName()}.`);
    if (step === 'mic') render(perm === 'prompt' ? 'ask' : bad || 'check'); else if (step === 'line') { myMic(); drawLine(); } pauseMic();
  };
  const micName = () => niceLabel(audio.stream?.getAudioTracks()[0]?.label || '') || 'your microphone';

  // ---- radio check, right-hand side
  const CLIPS = 'While you play, the game keeps short clips of what it hears in memory and may play them back. Nothing is saved or uploaded.';
  const skip = () => el('button', { type: 'button', className: 'link', textContent: entered && !audio.stream ? 'Back to the sheet' : 'Go in without a microphone', onclick: () => { audio.closeMic(); api.hello(); sign(null); document.body.classList.remove('asking'); line(); } });
  const btn = (t, fn, c = 'main') => el('button', { type: 'button', className: c, textContent: t, onclick: fn });
  function render(s) {
    state = s; const p = $('mic-ui'); p.replaceChildren(); sign(null); $('iver').classList.toggle('off', s !== 'check'); $('heard').textContent = ''; $('saylead').textContent = s === 'check' ? 'Say his name. Normal voice.' : 'Radio check';
    if (s === 'ask') { p.append(el('h2', { textContent: 'Turn your radio on' }), el('p', { className: 'big', textContent: `Headphones on. You find people out there by listening, and they only hear you if you are close. ${env.name} will ask if this page may use your microphone.` }), btn('Turn on my microphone', () => request()), skip(), el('p', { className: 'note', textContent: CLIPS })); }
    else if (s === 'asking') { const late = el('p', { className: 'note', textContent: env.id === 'safari' ? 'Nothing there? Look for a question from Safari at the top of the window.' : `Nothing there? Click the icon ${env.rtl ? 'right' : 'left'} of the address and turn the microphone on.` }); const out = skip(); out.style.visibility = late.style.visibility = 'hidden'; setTimeout(() => { out.style.visibility = late.style.visibility = ''; }, 7000); p.append(el('h2', { textContent: `Answer ${env.name}` }), el('p', { className: 'big', textContent: `The question is ${env.id === 'safari' ? 'in the middle, at the top' : env.framed ? 'at the top of the window' : env.rtl ? 'at the top right' : 'at the top left'}.${env.framed ? '' : ' Your light is on it.'}` }), late, out); }
    else if (s === 'check') { clear = false; heard = checkT = peak = 0; const go = btn(entered ? 'Back to the sheet' : 'Sign in', () => line()); go.id = 'micdone'; go.disabled = !entered; const cur = el('div', { className: 'cur' }, el('p', { className: 'lab', textContent: 'Listening to' }), el('b', { id: 'curname', textContent: micName() }), el('i', { className: 'lv', id: 'curlv' }));
      const back = btn('Hear how you sound', () => { audio.playSelf(); }, 'q'); back.id = 'micback'; back.disabled = true; p.append(cur, el('div', { id: 'miclist' }), btn('Wrong one? Choose another', () => startScan(), 'link'), back, go, skip()); p.querySelector('.link').id = 'micother'; }
    else { const t = TROUBLE[s]; p.append(el('h2', { textContent: t.h }), el('p', { className: 'big', textContent: t.p })); if (t.steps) p.append(steps(t.steps)); if (t.win && canOpenSettings) p.append(el('a', { className: 'btn q', href: t.win, textContent: 'Open it in Windows Settings' })); if (t.tab) p.append(btn('Open the game in its own tab', () => window.open(location.href, '_blank'))); if (t.again) p.append(btn(t.again, () => request())); p.append(skip()); const spot = t.icon && iconSpot(); if (spot) sign(spot, ['Click this icon', 'Then turn on the microphone']); }
  }
  const steps = l => { const o = el('ol'); for (const h of l) o.append(el('li', { innerHTML: h })); return o; }; // our own fixed text from mic.js

  // Every microphone at once, each with its own meter: talk, and pick the one that moves.
  async function startScan() {
    stopScan(); const box = $('miclist'); if (!box) return; $('micother').hidden = true; const mine = scan = { rows: [], dead: false }, list = await listMics({ id: audio.micId, group: audio.micGroup }), many = env.chromium; if (mine.dead) return;
    box.className = 'mics'; box.replaceChildren(el('p', { className: 'lab', textContent: many ? 'Talk, and pick the one that moves.' : 'Pick the one you are talking into.' }));
    for (const m of list) { const lv = el('i', { className: 'lv' }), b = el('button', { type: 'button', onclick: () => choose(m.id) }, m.name); if (many) b.append(lv); b.setAttribute('aria-pressed', m.on); box.append(b); const row = { m, b, lv, v: 0 }; mine.rows.push(row);
      if (many) navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: m.id } } }).then(s => { if (mine.dead) return s.getTracks().forEach(t => t.stop()); row.s = s; row.node = audio.c.createMediaStreamSource(s); row.an = audio.c.createAnalyser(); row.an.fftSize = 1024; row.node.connect(row.an); row.buf = new Float32Array(1024); }).catch(() => { row.b.append(' (in use elsewhere)'); }); }
  }
  function stopScan() { if (!scan) return; scan.dead = true; for (const r of scan.rows) { r.s?.getTracks().forEach(t => t.stop()); r.node?.disconnect(); } scan = null; const box = $('miclist'); if (box) { box.className = ''; box.replaceChildren(); $('micother').hidden = false; } }
  async function choose(id) { stopScan(); const bad = await open(id); render(bad || 'check'); }

  let said = null; const base = () => { const p = audio.phrase(); if (p === said) return; said = p; const h = $('heard'); h.classList.toggle('base', p !== null); h.textContent = p === null || p < 0 ? '' : api.lines[audio.air.name].split('|')[p]; }; // Base, word for word while she says it
  function tickMic(dt) {
    if (state !== 'check' || !audio.stream) return; const v = audio.level, L = $('iver').children; checkT += dt; peak = Math.max(peak, v); floor = v < floor ? damp(floor, v, 3, dt) : damp(floor, v, .06, dt); const base = audio.radioEnd > audio.c.currentTime, speaking = v > Math.max(base ? .05 : .016, floor * 2.4); $('curlv')?.style.setProperty('--v', clamp(v * 5));
    if (scan) for (const r of scan.rows) if (r.an) { r.an.getFloatTimeDomainData(r.buf); let s = 0; for (const x of r.buf) s += x * x; r.v = Math.max(Math.sqrt(s / 1024), r.v * .9); r.lv.style.setProperty('--v', clamp(r.v * 6)); }
    if (speaking && !clear) heard = Math.min(1, heard + dt / .75); for (let i = 0; i < 4; i++) L[i].style.setProperty('--f', clear ? clamp(.72 + v * 3) : clamp(heard * 4 - i));
    const back = $('micback'); if (back?.disabled && audio.lastSelf()) back.disabled = false;
    if (heard >= 1 && !clear) { clear = true; $('micdone').disabled = false; $('micdone').focus({ preventScroll: true }); $('heard').textContent = ''; audio.radioWhenReady('base_clear'); api.lampFlicker(.2); if (!echoed) { echoed = true; setTimeout(() => api.echo(), 7500); } }
    if (!clear && said === null && !$('heard').textContent) {
      if (checkT > 5 && peak < .003) { $('heard').textContent = `Nothing at all from ${micName()}. Look for a mute button on it or on the cable.`; if (!scan) startScan(); }
      else if (checkT > 9) { $('heard').textContent = 'I can hear the room, but not you. Come closer, or try another microphone.'; if (!scan) startScan(); }
    }
    if (checkT > 14 && $('micdone')?.disabled) { $('micdone').disabled = false; $('micdone').textContent = 'Sign in anyway'; } // never trap anyone here
  }

  // ---- how loud each of the others is, for me alone. Remembered by name for the next night.
  function volume(o) { const n = o.name || 'Volunteer', i = el('input', { type: 'range', min: 0, max: 2, step: .05, value: audio.vols.get(o.id) ?? 1, title: 'Double-click for normal volume' }); i.setAttribute('aria-label', `Volume for ${n}`);
    const set = v => { audio.vols.set(o.id, v); store.set('vol_' + n, v); for (const e of document.querySelectorAll(`[data-vol="${CSS.escape(o.id)}"]`)) if (e !== i) e.value = v; i.setAttribute('aria-valuetext', v ? `${Math.round(v * 100)} percent` : 'silent'); }; i.dataset.vol = o.id; i.oninput = () => set(+i.value); i.ondblclick = () => { i.value = 1; set(1); }; return i; }
  function refresh() { for (const o of api.peers().values()) if (o.name !== undefined && !audio.vols.has(o.id)) audio.vols.set(o.id, clamp(+(store.get('vol_' + (o.name || 'Volunteer')) ?? 1), 0, 2)); drawLine(); if ($('pause').classList.contains('on')) pauseVoices(); }
  function pauseVoices() { const l = [...api.peers().values()].filter(o => o.name !== undefined).sort((a, b) => a.at - b.at); $('pvoices').replaceChildren(...l.map(o => o.mic ? el('label', {}, el('span', {}, o.name || 'Volunteer', el('i', { className: 'lv' })), volume(o)) : el('p', { className: 'note', textContent: `${o.name || 'Volunteer'} has no microphone.` }))); [...$('pvoices').children].forEach((n, i) => { n.dataset.id = l[i].id; }); }

  // ---- the sign-in sheet
  async function line() {
    show('line'); $('sheetcode').textContent = $('bigcode').textContent = code; myMic(); drawLine(); if (entered) return; entered = true;
    try { await api.enter(code); waitT = performance.now(); drawLine(); } catch (e) { fail(e); }
  }
  const hours = n => `21:0${3 + n}`;
  function drawLine() {
    if (step !== 'line') return; const mates = [...api.peers().values()].filter(o => o.name !== undefined).sort((a, b) => a.at - b.at), host = api.isHost(), lead = api.peers().get(api.hostId()), inside = !!lead?.t.ready, ready = api.progress() >= 1 && api.entered();
    const rows = [{ id: 'me', name: $('name').value.trim() || 'Volunteer', mic: audio.stream ? (audio.muted ? 2 : 1) : 0 }, ...mates.map(o => ({ id: o.id, name: o.name || 'Volunteer', mic: o.mic }))], s = JSON.stringify(rows);
    for (const o of mates) if (!met.has(o.id)) { met.add(o.id); if (beam.idle > 1.2) greet = { id: o.id, t: 7 }; }
    if (s !== sig) { sig = s; const tb = $('rows'), had = new Set([...tb.children].map(r => r.dataset.id)); tb.replaceChildren(...Array.from({ length: 6 }, (_, i) => { const r = rows[i], tr = el('tr'); if (!r) { tr.append(...Array.from({ length: 5 }, () => el('td'))); return tr; } tr.dataset.id = r.id; const wr = had.has(r.id) ? '' : 'wr', nm = el('span', { className: wr, textContent: r.name }); nm.style.setProperty('--r', ((r.name.length * 37 + i * 53) % 30 / 10 - 2).toFixed(1) + 'deg'); const radio = r.mic === 1 ? el('span', { className: 'ink' }, ...Array.from({ length: 5 }, () => el('u'))) : el('span', { className: 'no', textContent: r.mic === 2 ? 'muted' : 'no radio' }); tr.append(el('td', {}, nm), el('td', {}, el('span', { className: wr, textContent: hours(i) })), el('td', {}, radio), el('td', {}, ...(r.id !== 'me' && r.mic ? [volume(r)] : [])), el('td')); return tr; })); fit(); }
    const g = $('go'), alone = !mates.length, late = performance.now() - waitT > 12000 && waitT; g.disabled = !ready;
    if (!ready) g.textContent = `Forest loading, ${Math.round(api.progress() * 100)}%`; else if (host) g.textContent = alone ? 'Walk in alone' : 'Lead them in'; else if (inside) g.textContent = 'Go in after them'; else if (lead) { g.textContent = `Waiting for ${lead.name || 'the leader'}`; g.disabled = true; } else { g.textContent = late ? 'Lead the search yourself' : 'Looking for the others'; g.disabled = !late; }
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname), mute = mates.filter(o => o.mic === 0).map(o => o.name || 'Volunteer');
    $('linehint').textContent = mute.length ? `${mute.join(' and ')} ${mute.length > 1 ? 'have' : 'has'} no microphone. They can hear you, but you will not hear them.` : inside ? 'They are already in there. Go in after them.' : !alone ? 'You can all hear each other here. In there, only up close. Someone too loud? Turn them down on the sheet.' : !host && ready && late ? 'Nobody else is here. Check the code with whoever sent it.' : local ? 'This copy only runs on your own computer. Friends can join once the game is online.' : 'Send the link to your friends, or read them the code. Their names turn up on the sheet.';
  }
  function fit() { for (const n of $('rows').querySelectorAll('td > span:not(.ink)')) { n.style.fontSize = ''; const room = n.parentElement.clientWidth - 6, w = n.offsetWidth; if (w > room && room > 0) n.style.fontSize = (room / w).toFixed(3) + 'em'; } } // long names are written smaller, not cut off
  addEventListener('resize', () => step === 'line' && fit()); document.fonts?.ready.then(() => step === 'line' && fit());
  function myMic() { $('mymicname').textContent = audio.stream ? micName() : 'No microphone'; $('micchange').textContent = audio.stream ? 'Change' : 'Turn it on'; }
  function tickLine(dt) {
    if (greet) { const f = (greet.t -= dt) > 0 && api.face(greet.id); if (f) pointAt(f[0], f[1], true); else { greet = null; hold = null; } } // someone new: put the light on them as they come out of the fog
    for (const tr of $('rows').children) { const id = tr.dataset.id; if (!id) break; const v = id === 'me' ? (audio.muted ? 0 : audio.level) : audio.heard.get(id)?.lv || 0, n = Math.ceil(clamp((v - .008) * 8) * 5), u = tr.querySelectorAll('u'); for (let i = 0; i < u.length; i++) u[i].className = i < n ? 'on' : ''; }
    $('mymic').firstElementChild.style.setProperty('--v', audio.stream ? clamp(audio.level * 5) : 0);
  }

  // ---- microphone in the pause menu
  async function pauseMic() { pauseVoices(); const on = !!audio.stream, sel = $('pdev'); sel.parentElement.hidden = !on; $('pmic').querySelector('.lv').hidden = !on; $('pon').hidden = on; if (on) { $('pmsg').replaceChildren(); const l = await listMics({ id: audio.micId, group: audio.micGroup }); sel.replaceChildren(...l.map(m => el('option', { value: m.id, textContent: m.name, selected: m.on }))); } }
  $('pdev').onchange = async e => { const bad = await open(e.target.value); if (bad) trouble(bad); pauseMic(); };
  $('pon').onclick = async () => { const bad = await request(); if (bad) trouble(bad); pauseMic(); };
  const trouble = k => { const t = TROUBLE[k]; if (!t) return; $('pmsg').replaceChildren(el('b', { textContent: t.h }), ...(t.steps ? [steps(t.steps)] : [el('p', { textContent: t.p })])); };

  // ---- wiring
  $('host').onclick = () => begin(true); $('join').onclick = () => begin(false); $('f').onsubmit = e => e.preventDefault(); for (const i of ['name', 'code']) $(i).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); begin(!$('code').value.trim()); } });
  $('own').onclick = () => { history.replaceState(0, '', location.pathname + location.search); $('code').value = ''; invited(''); $('host').focus(); };
  $('go').onclick = () => api.go(); $('leave').onclick = () => { location.hash = ''; location.reload(); };
  $('micchange').onclick = async () => { show('mic'); if (audio.stream) { render('check'); startScan(); } else { const p = await permission(); render(p === 'denied' ? 'blocked' : 'ask'); if (p === 'granted') request(); } };
  const copy = (b, t) => async () => { try { await navigator.clipboard.writeText(location.href); b.textContent = 'Copied'; } catch { b.textContent = location.href; } setTimeout(() => { b.textContent = t; }, 1800); }; for (const [i, t] of [['copylink', 'Copy invite link'], ['copy', 'Copy invite link'], ['phonelink', 'Copy the link']]) $(i).onclick = copy($(i), t);
  $('q').onchange = () => { store.set('q', $('q').value); api.load(api.shownCode()).catch(fail); }; $('code').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  function invited(c) { $('own').hidden = !c; $('host').hidden = !!c; $('code').parentElement.hidden = !!c; $('join').textContent = c ? `Join party ${c}` : 'Join'; $('join').className = c ? 'main' : 'q'; $('tag').textContent = c ? `Party ${c} is one short tonight. Iver Holm, eight years old, has been gone for three nights. When you call his name, something answers.` : 'Iver Holm, eight years old, has been gone for three nights. When you call his name, something answers.'; }
  const c0 = location.hash.slice(1, 7).toUpperCase().replace(/[^A-Z0-9]/g, ''); $('code').value = c0; invited(c0); if (env.phone) { step = 'phone'; root.dataset.step = 'phone'; }

  let slowT = 0;
  return {
    phone: env.phone, get step() { return step; }, beam: moveBeam, lamp, refresh, fail, pauseMic, again() { line(); waitT = performance.now(); sig = ''; drawLine(); }, // another night, the same sheet
    tick(dt) { if (step === 'mic') { base(); tickMic(dt); } else if (step === 'line') { tickLine(dt); if ((slowT -= dt) < 0) { slowT = .5; drawLine(); } } else if (step === 'home') { const p = api.progress(); if (p < 1 && !/did not|first/.test($('load').textContent)) status(`The forest is on its way. ${Math.round(p * 100)}%`); else if (/on its way/.test($('load').textContent)) status(''); } },
    tickPause() { for (const n of $('pvoices').children) n.querySelector('.lv')?.style.setProperty('--v', clamp((audio.heard.get(n.dataset.id)?.lv || 0) * 5)); if (audio.stream) $('pmic').querySelector('.lv').style.setProperty('--v', clamp(audio.level * 5)); },
  };
}
