// The USC page: who has which booth, the company list, opening times and the floor plan editor.
import { call, demo, when } from './api.js';
import { makePlan } from './plan.js';
import { NAME, RANK, TIERS, bookingOf, openState } from './rules.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CSS = `#usc{flex:1;overflow:auto;background:#fff}
#usc .in{padding:22px var(--m) 40px;min-height:100%;display:flex;flex-direction:column}
#usc .uh{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;padding-bottom:12px;border-bottom:2px solid var(--crimson)}
#usc h1{font-size:clamp(32px,3.6vw,48px)}#usc h2{font-size:30px;letter-spacing:-.05em}
.uh p{display:flex;align-items:baseline;gap:4px 20px;flex-wrap:wrap;justify-content:flex-end}
.tabs{display:flex;gap:26px;margin:14px 0 12px}
.tabs button{font-weight:700;font-size:19px;letter-spacing:-.035em;padding:6px 0 5px;border-bottom:4px solid transparent;color:var(--mute)}
.tabs [aria-selected=true]{color:var(--ink);border-color:var(--orange)}
.sum{background:var(--cream);border-left:7px solid var(--orange);padding:13px 18px 12px;display:flex;flex-wrap:wrap;gap:4px 26px;align-items:baseline}
.sum .warn{color:var(--crimson);font-weight:700;letter-spacing:-.03em}
.btn{min-height:44px;padding:9px 17px 8px;background:var(--cream);font-weight:700;letter-spacing:-.035em}
.btn:hover{background:#ffe3cc}.btn.main{background:var(--orange);color:var(--navy)}.btn.main:hover{background:#ff9326}.btn.bad{color:var(--crimson)}.btn:disabled{opacity:.45;cursor:default}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 10px;align-items:center}
.in1{height:44px;border:1px solid #aab0c6;background:#fff;padding:0 12px;width:100%}
.bar .in1{width:auto;flex:1 1 190px;max-width:280px}.bar select.in1{flex:0 1 190px}
.in1:focus{outline:3px solid var(--orange);outline-offset:-1px}
.two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(340px,1fr);gap:34px;align-items:start}
.two aside{position:sticky;top:14px}
.two svg,.ed svg{width:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none}
#usc table{width:100%;border-collapse:collapse;font-size:16px;line-height:1.28}
#usc th{text-align:left;font-weight:700;letter-spacing:-.03em;color:var(--mute);padding:7px 12px 7px 0;border-bottom:1px solid #aab0c6;position:sticky;top:0;background:#fff}
#usc td{padding:9px 12px 8px 0;border-bottom:1px solid #e4e7ef;vertical-align:top;overflow-wrap:anywhere}
#usc tbody tr{cursor:pointer}#usc tbody tr:hover td,#usc tbody tr.hl td{background:var(--cream)}
#usc td small{display:block;font-size:14.5px;color:var(--mute)}
#usc td.bt{font-weight:700;font-size:21px;letter-spacing:-.04em;white-space:nowrap}
#usc td .none{color:var(--mute);font-weight:400;font-size:16px;letter-spacing:-.02em}
#usc td button{text-align:left;font-weight:700;letter-spacing:-.035em}
.bad1{color:var(--crimson)!important}
#usc svg text{pointer-events:none}
#usc .cap{color:var(--mute);font-size:15px;margin-top:6px}
#usc .hall{fill:#f3f4f8;stroke:#aab0c6;stroke-width:4}#usc .solid{fill:#e4e7ef}#usc .line,#usc .ring{fill:none;stroke:#c3c8d8;stroke-width:2.5}
#usc .nm text{font-size:max(17px,calc(11px*var(--px)));fill:#5c6284;text-anchor:middle;dominant-baseline:central;paint-order:stroke;stroke:#f3f4f8;stroke-width:6px}
#usc .bk{cursor:pointer}#usc .bk[data-s=mine] rect{fill:var(--orange);stroke:var(--orange)}#usc .bk[data-s=on] rect,#usc .bk.hot rect{stroke:var(--navy);stroke-width:7}
#usc .faint .hall{fill:none}#usc .faint .solid{fill:none;stroke:#c3c8d8;stroke-width:2}
.ed{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:28px;flex:1;margin-top:14px}
.ed svg{height:max(420px,calc(100dvh - 340px));border:1px solid #e4e7ef}
.ed .side{display:grid;gap:12px;align-content:start}
.lab{display:grid;gap:4px;font-weight:700;letter-spacing:-.03em;font-size:15.5px}.lab .in1{font-weight:400;font-size:17px}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#usc dialog{border:0;padding:0;margin:0 0 0 auto;height:100dvh;max-height:none;width:min(460px,100vw);background:#fff;color:var(--ink);overflow:auto}
#usc dialog::backdrop{background:#05081f8c}
#usc dialog form{padding:26px 28px 30px;display:grid;gap:15px;align-content:start;min-height:100%}
#usc dialog .pe{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr) 34px;gap:6px;margin-bottom:6px}
#usc dialog .pe button{font-size:22px;color:var(--mute)}
#usc dialog .row{display:flex;flex-wrap:wrap;gap:8px}
.codeout{background:var(--cream);border-left:7px solid var(--orange);padding:12px 16px}.codeout strong{font-size:32px;letter-spacing:.08em;display:block;line-height:1.15}
.say{position:fixed;z-index:30;left:50%;bottom:78px;transform:translateX(-50%);background:var(--navy);color:#fff;border-left:7px solid var(--orange);padding:12px 20px 11px 16px;max-width:min(560px,calc(100vw - 32px))}
@media(max-width:980px){.two{grid-template-columns:1fr;gap:20px}.two aside{position:static;order:-1}.ed{grid-template-columns:1fr}.ed svg{height:52vh}#usc th:nth-child(4),#usc td:nth-child(4){display:none}}
@media(max-width:560px){#usc th:nth-child(3),#usc td:nth-child(3){display:none}.uh p span{display:none}.btn{padding-inline:12px}}`;

const parseCSV = t => { const out = [[]]; let c = '', q = false; t = t.replace(/^\ufeff/, ''); for (let i = 0; i < t.length; i++) { const k = t[i]; if (q) { if (k === '"') { if (t[i + 1] === '"') { c += k; i++; } else q = false; } else c += k; } else if (k === '"') q = true; else if (k === ',') { out.at(-1).push(c); c = ''; } else if (k === '\n') { out.at(-1).push(c.replace(/\r$/, '')); c = ''; out.push([]); } else c += k; } out.at(-1).push(c); return out.filter(r => r.some(x => x.trim())); };
// Reads the registration form export by its column names, so extra or reordered questions do not matter.
export function readForm(text) {
  const [head, ...rows] = parseCSV(text), find = (...w) => head?.findIndex(h => w.some(x => h.replace(/\s+/g, ' ').trim().toLowerCase().startsWith(x))) ?? -1, c = find('company name'), n = find('contact name'), e = find('contact email'), t = find('desired sponsorship tier', 'tier');
  if (c < 0 || e < 0) throw Error('This file needs the columns Company Name and Contact Email. Export the form responses as CSV and try again');
  return rows.map(r => ({ name: r[c], person: r[n] || '', email: r[e], tier: /gold/i.test(r[t] || '') ? 'gold' : /silver/i.test(r[t] || '') ? 'silver' : 'standard' }));
}
const local = t => t ? new Date(t + 8 * 3600e3).toISOString().slice(0, 16) : '', fromLocal = v => v ? Date.parse(v + ':00+08:00') : null; // Singapore time

export function open(root, view, { out }) {
  let v = view, tab = 'list', q = '', show = 'all', hot = null, map, ed = null, dead = false, tt;
  root.innerHTML = `<style>${CSS}</style><div class="in"><div class="uh"><h1>Booth bookings</h1><p><span>Signed in as USC</span><button class="link" id="uout">Sign out</button></p></div><div class="tabs" role="tablist"><button role="tab" data-t="list">Bookings</button><button role="tab" data-t="plan">Floor plan</button></div><div id="ubody" style="flex:1;display:flex;flex-direction:column"></div></div><dialog id="udlg"></dialog><div class="say" id="usay" role="status" hidden></div>`;
  const $ = s => root.querySelector(s), body = $('#ubody'), dlg = $('#udlg');
  const say = (m, ms = 4200) => { const e = $('#usay'); if (!e) return; if (dlg.open) dlg.append(e); else root.append(e); e.textContent = m; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, ms); };
  const run = async (op, a = {}, ok) => { try { const r = await call('admin', { op, ...a }); v = r; if (ok) say(typeof ok === 'function' ? ok(r) : ok); return r; } catch (e) { say(e.message, 6000); if (e.status === 401) leave(); return null; } };
  const close = () => { dead = true; clearInterval(beat); ro.disconnect(); }, leave = () => { close(); out(); }; $('#uout').onclick = () => { if (ed?.dirty && !confirm2($('#uout'), 'Leave without saving the plan?')) return; leave(); };
  const armed = new WeakMap(), confirm2 = (b, t) => { if (armed.get(b)) return true; const o = b.textContent; armed.set(b, 1); b.textContent = t; setTimeout(() => { armed.delete(b); if (b.isConnected) b.textContent = o; }, 3500); return false; };
  root.querySelector('.tabs').onclick = e => { const t = e.target.dataset.t; if (!t || t === tab) return; if (ed?.dirty && !confirm2(e.target, 'Leave without saving?')) return; ed = null; tab = t; draw(); };
  const free = () => v.layout.filter(b => b.tier !== 'usc' && !v.bookings[b.id]), all = () => v.layout.filter(b => b.tier !== 'usc'), companyAt = id => v.companies[v.bookings[id]?.co];

  function summary() {
    const cos = Object.entries(v.companies), left = cos.filter(([id]) => !bookingOf(v, id)), o = openState(v, Date.now()), f = free(), std = left.filter(([, c]) => c.tier === 'standard').length, spare = f.filter(b => b.tier === 'standard').length - std, short = f.length < left.length;
    return `<div class="sum"><span><b>${all().length - f.length} of ${all().length}</b> booths booked</span><span><b>${left.length}</b> ${left.length === 1 ? 'company' : 'companies'} still to pick</span><span>${o === 'soon' ? `Opens <b>${when(v.opensAt)}</b>` : o === 'open' ? `<b>Open now</b>${v.closesAt ? `, closes ${when(v.closesAt)}` : ''}` : `<b>Closed</b> since ${when(v.closesAt)}`} <button class="link" id="utimes">Change times</button></span>${short || spare < 0 ? `<span class="warn">Not enough ${short ? '' : 'standard '}booths: ${short ? left.length : std} still to pick, ${short ? f.length : spare + std} left. Add booths on the floor plan</span>` : ''}</div>`;
  }
  function rows() {
    const k = q.toLowerCase(), l = Object.entries(v.companies).map(([id, c]) => ({ id, c, b: bookingOf(v, id) })).filter(r => (show === 'all' || (show === 'yes') === !!r.b) && (!k || `${r.c.name} ${r.b || ''} ${r.c.people.map(p => p.name + p.email).join(' ')}`.toLowerCase().includes(k)));
    l.sort((a, b) => !!b.b - !!a.b || (a.b && b.b ? v.bookings[b.b].at - v.bookings[a.b].at : RANK[b.c.tier] - RANK[a.c.tier] || a.c.name.localeCompare(b.c.name, 'en', { numeric: true })));
    return l.map(({ id, c, b }) => { const k = b && v.bookings[b], p = k || c.people[0] || {}; return `<tr data-id="${esc(id)}" class="${hot && hot === b ? 'hl' : ''}"><td class="bt">${b || '<span class="none">Not yet</span>'}</td><td><button>${esc(c.name)}</button><small>${NAME[c.tier]}</small></td><td>${esc(k ? k.rep : p.name)}<small>${esc(p.email)}</small></td><td>${k ? `${when(k.at, false)}<small class="${k.mailed === false ? 'bad1' : ''}">${k.mailed === false ? 'Email not delivered' : k.mailed ? 'Email sent' : 'Sending email'}</small>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="4">${Object.keys(v.companies).length ? 'No company matches.' : 'No companies yet. Import the registration form responses to start.'}</td></tr>`;
  }
  const paintMap = () => { for (const b of map?.layout || []) map.nodes[b.id].e.classList.toggle('hot', hot === b.id); map?.paint(b => { const c = companyAt(b.id); return { s: c ? 'mine' : v.holds[b.id] ? 'held' : 'lock', text: b.tier === 'usc' ? '' : b.id, tab: b.tier !== 'usc', label: `${b.id}, ${c ? c.name : 'free'}` }; }); };

  function list() {
    body.innerHTML = `${summary()}<div class="bar"><input class="in1" id="uq" type="search" placeholder="Search" aria-label="Search companies" value="${esc(q)}"><select class="in1" id="uf" aria-label="Show"><option value="all">All companies</option><option value="yes">Booked</option><option value="no">Not picked yet</option></select><button class="btn" id="uadd">Add company</button><button class="btn" id="uimp">Import registrations</button><button class="btn" id="udl">Download list</button><input type="file" id="ufile" accept=".csv,text/csv" hidden></div>
    <div class="two"><div><table><thead><tr><th>Booth</th><th>Company</th><th>Contact</th><th>Booked</th></tr></thead><tbody id="urows"></tbody></table></div><aside><svg id="umap" role="group" aria-label="Floor plan with bookings"></svg><p class="cap" id="ucap"></p></aside></div>`;
    $('#uf').value = show; $('#uq').oninput = e => { q = e.target.value; $('#urows').innerHTML = rows(); }; $('#uf').onchange = e => { show = e.target.value; $('#urows').innerHTML = rows(); };
    $('#urows').innerHTML = rows(); $('#urows').onclick = e => { const id = e.target.closest('tr')?.dataset.id; if (id) edit(id); }; $('#urows').onmouseover = e => { const id = e.target.closest('tr')?.dataset.id, b = id && bookingOf(v, id); if (b !== hot) { hot = b || null; paintMap(); caption(); } };
    $('#uadd').onclick = () => edit(null); $('#uimp').onclick = () => $('#ufile').click(); $('#udl').onclick = download; $('#utimes').onclick = times;
    $('#ufile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let r; try { r = readForm(await f.text()); } catch (x) { return say(x.message, 7000); } if (await run('import', { rows: r }, x => `${x.added} added, ${x.updated} updated${x.skipped.length ? `, ${x.skipped.length} skipped: ${x.skipped.slice(0, 3).join('; ')}` : ''}`)) draw(); };
    map = makePlan($('#umap'), { onpick: id => { hot = id; paintMap(); caption(); $('#urows').innerHTML = rows(); const c = id && v.bookings[id]; if (c) edit(c.co); else if (id) give(id); } }); map.set(v.layout); fit(); paintMap(); caption();
  }
  const caption = () => { const c = hot && companyAt(hot); $('#ucap').textContent = hot ? `${hot}: ${c ? c.name : 'free'}` : 'Orange booths are booked. Click a booth to open its company, or to give a free booth to someone.'; };
  function fit() { const s = tab === 'list' ? $('#umap') : $('#uplan'); if (!s || !s.clientWidth) return; if (tab === 'list') s.style.height = Math.round(s.clientWidth * .6) + 'px'; (tab === 'list' ? map : ed.map).fit(s.clientWidth, s.clientHeight, [8, 8, 8, 8]); }
  function draw() { root.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab)); tab === 'list' ? list() : planner(); }
  const ro = new ResizeObserver(() => fit()); ro.observe(root);

  /* ---------- Dialogs ---------- */
  const sheet = (html, fn) => { dlg.innerHTML = `<form method="dialog">${html}</form>`; dlg.showModal(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); }; dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = () => dlg.close()); fn(dlg.firstChild); };
  dlg.addEventListener('close', () => { const s = $('#usay'); if (s) root.append(s); if (!dead && tab === 'list') draw(); });
  const choose = (cur, tier) => '<option value="">No booth yet</option>' + TIERS.map(t => { const l = v.layout.filter(b => b.tier === t && (!v.bookings[b.id] || b.id === cur)); return l.length ? `<optgroup label="${NAME[t]}">${l.map(b => `<option${b.id === cur ? ' selected' : ''}>${b.id}</option>`).join('')}</optgroup>` : ''; }).join('');
  function edit(id) {
    const c = id ? v.companies[id] : { name: '', tier: 'standard', people: [{ name: '', email: '' }] }, cur = id && bookingOf(v, id), k = cur && v.bookings[cur], pe = p => `<div class="pe"><input class="in1" data-n placeholder="Name" aria-label="Name" value="${esc(p.name)}"><input class="in1" data-e type="email" placeholder="Email" aria-label="Email" value="${esc(p.email)}"><button type="button" data-rm aria-label="Remove this person">&times;</button></div>`;
    sheet(`<h2>${id ? esc(c.name) : 'Add company'}</h2><label class="lab">Company name<input class="in1" id="dn" value="${esc(c.name)}"></label><label class="lab">Tier<select class="in1" id="dt">${TIERS.map(t => `<option value="${t}"${t === c.tier ? ' selected' : ''}>${NAME[t]}</option>`).join('')}</select></label>
      <div class="lab">People who can sign in<div id="dp">${c.people.map(pe).join('')}</div><button type="button" class="link" id="dmore" style="justify-self:start">Add a person</button></div>
      ${id ? `<label class="lab">Booth<select class="in1" id="db">${choose(cur)}</select></label><p class="cap">Giving a booth here emails the company, with a copy to the USC inbox.</p>` : ''}
      <div class="row"><button type="button" class="btn main" id="dsave">Save</button><button type="button" class="btn" data-x>Cancel</button></div>
      ${id ? `<div class="row"><button type="button" class="btn" id="dcode">Get a sign-in code</button>${k ? '<button type="button" class="btn" id="dmail">Send confirmation again</button>' : ''}<button type="button" class="btn bad" id="drm">Remove company</button></div><div id="dout"></div>` : ''}`, f => {
      const g = s => f.querySelector(s); g('#dmore').onclick = () => { g('#dp').insertAdjacentHTML('beforeend', pe({ name: '', email: '' })); }; g('#dp').onclick = e => { if (e.target.dataset.rm !== undefined) e.target.parentNode.remove(); };
      g('#dsave').onclick = async () => { const people = [...f.querySelectorAll('.pe')].map(r => ({ name: r.querySelector('[data-n]').value, email: r.querySelector('[data-e]').value })), b = g('#db')?.value || '', to = b !== (cur || ''); g('#dsave').disabled = true;
        // A booth is released before a tier goes down, so the two changes never block each other.
        let ok = !(id && to && !b) || await run('free', { id: cur }); if (ok && id && to && b && cur) ok = await run('assign', { co: id, id: b }); if (ok) ok = await run('company', { id, name: g('#dn').value, tier: g('#dt').value, people }, id ? 'Saved' : 'Company added'); if (ok && id && to && b && !cur) ok = await run('assign', { co: id, id: b }, `${c.name} now has ${b}`);
        if (g('#dsave')) g('#dsave').disabled = false; if (ok) dlg.close(); };
      if (!id) return; g('#dcode').onclick = async () => { const e = c.people[0].email, r = await run('letin', { email: e }); if (r) g('#dout').innerHTML = `<div class="codeout">Read this to ${esc(c.people[0].name || 'them')}. They enter their name, ${esc(e)}, then this code. It works once, for 24 hours.<strong>${r.code}</strong></div>`; };
      if (k) g('#dmail').onclick = () => run('mail', { id: cur }, `Sent to ${k.email}`);
      g('#drm').onclick = async e => { if (confirm2(e.target, 'Click again to remove') && await run('remove', { id }, `${c.name} removed`)) dlg.close(); };
    });
  }
  function give(id) { const l = Object.entries(v.companies).filter(([c]) => !bookingOf(v, c)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'en', { numeric: true })); if (!l.length) return say(`${id} is free. Every company already has a booth`);
    sheet(`<h2>Give ${id} to</h2><label class="lab">Company<select class="in1" id="gc">${l.map(([i, c]) => `<option value="${esc(i)}">${esc(c.name)}, ${NAME[c.tier]}</option>`).join('')}</select></label><p class="cap">They get a confirmation email, with a copy to the USC inbox.</p><div class="row"><button type="button" class="btn main" id="gs">Give booth</button><button type="button" class="btn" data-x>Cancel</button></div>`, f => { f.querySelector('#gs').onclick = async () => { const co = f.querySelector('#gc').value; if (await run('assign', { co, id }, `${v.companies[co].name} now has ${id}`)) dlg.close(); }; }); }
  function times() { sheet(`<h2>Booking times</h2><label class="lab">Opens<input class="in1" type="datetime-local" id="to" value="${local(v.opensAt)}"></label><label class="lab">Closes<input class="in1" type="datetime-local" id="tc" value="${local(v.closesAt)}"></label><p class="cap">Singapore time. Leave the closing time empty to keep booking open until you set one.</p><div class="row"><button type="button" class="btn main" id="ts">Save</button><button type="button" class="btn" data-x>Cancel</button></div>`, f => { f.querySelector('#ts').onclick = async () => { if (await run('times', { opensAt: fromLocal(f.querySelector('#to').value), closesAt: fromLocal(f.querySelector('#tc').value) }, 'Times saved')) dlg.close(); }; }); }
  function download() {
    if (demo) return say('The download works on the live portal. This test site has sample companies only');
    const safe = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; }, l = [['Booth', 'Booth type', 'Company', 'Tier', 'Booked by', 'Email', 'Booked at (SGT)', 'Confirmation email']];
    for (const b of all()) { const k = v.bookings[b.id]; if (k) l.push([b.id, NAME[b.tier], v.companies[k.co]?.name, NAME[v.companies[k.co]?.tier], k.rep, k.email, local(k.at).replace('T', ' '), k.mailed === false ? 'Not delivered' : k.mailed ? 'Sent' : 'Sending']); } for (const [id, c] of Object.entries(v.companies)) if (!bookingOf(v, id)) l.push(['', '', c.name, NAME[c.tier], c.people[0]?.name, c.people[0]?.email, '', '']); for (const b of free()) l.push([b.id, NAME[b.tier], '', '', '', '', '', '']);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + l.map(r => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'ICF 2027 booth bookings.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- Floor plan editor ---------- */
  function planner() {
    ed = { l: v.layout.map(b => ({ ...b })), dirty: false, on: null };
    body.innerHTML = `<div class="sum"><span>Drag a booth to move it. Companies see changes as soon as you save.</span></div><div class="ed"><svg id="uplan" class="faint" role="group" aria-label="Floor plan editor"></svg><div class="side"><div class="duo"><button class="btn main" id="ps" disabled>Save plan</button><button class="btn" id="pu" disabled>Undo all</button></div><button class="btn" id="pa">Add booth</button><div id="pf"></div><button class="btn" id="pi">Trace over a new plan image</button><input type="file" id="pif" accept="image/*" hidden><p class="cap">The image is only a guide on your screen. It is not saved or shown to companies.</p></div></div>`;
    const by = id => ed.l.find(b => b.id === id), touch = () => { ed.dirty = true; $('#ps').disabled = $('#pu').disabled = false; };
    const P = ed.map = makePlan($('#uplan'), { onpick: id => { ed.on = id; paint(); form(); }, grab: { start: b => b && { b, x: b.x, y: b.y }, move: (d, dx, dy) => { d.x += dx; d.y += dy; d.b.x = Math.max(150, Math.min(2020, Math.round(d.x))); d.b.y = Math.max(100, Math.min(1290, Math.round(d.y))); if (ed.on !== d.b.id) { ed.on = d.b.id; paint(); form(); } P.place(d.b); touch(); }, end: () => form() } });
    const paint = () => P.paint(b => ({ s: ed.on === b.id ? 'on' : 'free', tab: true, text: b.id, label: `${b.id}, ${b.tier === 'usc' ? 'registration counter' : NAME[b.tier] + ' booth'}` })), redo = () => { P.set(ed.l); paint(); };
    const form = () => { const b = by(ed.on), F = $('#pf'); if (!b) return F.innerHTML = '<p class="cap">Click a booth to change it.</p>'; const c = companyAt(b.id);
      F.innerHTML = `<div class="side" style="background:var(--cream);border-left:7px solid var(--orange);padding:14px 16px 16px">${c ? `<p>Booked by <b>${esc(c.name)}</b></p>` : ''}<div class="duo"><label class="lab">Number<input class="in1" id="fi" maxlength="6" value="${esc(b.id)}"${c ? ' disabled' : ''}></label><label class="lab">Turn<input class="in1" id="fa" type="number" step="5" value="${b.a}"></label></div><label class="lab">Type<select class="in1" id="ft">${[...TIERS, 'usc'].map(t => `<option value="${t}"${t === b.tier ? ' selected' : ''}${t === 'usc' && c ? ' disabled' : ''}>${t === 'usc' ? 'Registration counter' : NAME[t]}</option>`).join('')}</select></label><label class="lab">Size<select class="in1" id="fw"><option value="86">Single, 1 table</option><option value="172"${b.w > 120 ? ' selected' : ''}>Double, 2 tables</option></select></label><div class="duo"><button class="btn" style="background:#fff" id="ff">Face other way</button><button class="btn bad" style="background:#fff" id="fd"${c ? ' disabled' : ''}>Remove</button></div></div>`;
      const g = s => F.querySelector(s); g('#fi').onchange = e => { const n = e.target.value.trim().toUpperCase(); if (!/^[A-Z][A-Z0-9]*$/.test(n) || by(n) && by(n) !== b) { say(by(n) ? `There is already a ${n}` : 'Use a letter then a number, like T30'); return e.target.value = b.id; } b.id = ed.on = n; touch(); redo(); form(); };
      g('#fa').oninput = e => { b.a = Math.max(-360, Math.min(360, +e.target.value || 0)); P.place(b); touch(); }; g('#ft').onchange = e => { b.tier = e.target.value; touch(); redo(); }; g('#fw').onchange = e => { b.w = +e.target.value; P.place(b); touch(); }; g('#ff').onclick = () => { b.f *= -1; touch(); say('Turned to face the other aisle. You will see it in the 3D view'); }; g('#fd').onclick = () => { ed.l = ed.l.filter(k => k !== b); ed.on = null; touch(); redo(); form(); }; };
    $('#pa').onclick = () => { let n = 1; while (by('T' + n)) n++; const b = { id: 'T' + n, x: 560, y: 740, a: 0, f: 1, tier: 'standard', w: 86, h: 43 }; ed.l.push(b); ed.on = b.id; touch(); redo(); form(); say(`${b.id} is in the foyer. Drag it into place`); };
    $('#ps').onclick = async () => { if (await run('layout', { booths: ed.l }, 'Plan saved')) { ed.dirty = false; const on = ed.on; planner(); ed.on = on; paint2(); } }; const paint2 = () => { root.isConnected && ed.map.paint(b => ({ s: ed.on === b.id ? 'on' : 'free', tab: true, text: b.id, label: b.id })); };
    $('#pu').onclick = () => { planner(); }; $('#pi').onclick = () => $('#pif').click(); $('#pif').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const i = document.createElementNS('http://www.w3.org/2000/svg', 'image'); i.setAttribute('href', r.result); i.setAttribute('width', 2560); i.setAttribute('opacity', .5); P.under.replaceChildren(i); }; r.readAsDataURL(f); };
    $('#uplan').onkeydown = e => { const b = by(ed.on), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!b || !d) return; e.preventDefault(); const k = e.shiftKey ? 10 : 2; b.x += d[0] * k; b.y += d[1] * k; P.place(b); touch(); };
    redo(); fit(); form();
  }
  let busy = false; const beat = setInterval(async () => { if (document.hidden || busy || dead || dlg.open || ed) return; busy = true; try { const l = await call('live'); if (l.rev !== v.rev) { const n = await call('state'); if (n.role === 'usc' && !dlg.open && !ed) { v = n; const s = root.scrollTop, f = document.activeElement?.id; if (f === 'uq') { $('#urows').innerHTML = rows(); paintMap(); body.querySelector('.sum').outerHTML = summary(); $('#utimes').onclick = times; } else { draw(); root.scrollTop = s; } } } } catch (e) { if (e.status === 401) { say(e.message); leave(); } } busy = false; }, 4000);
  draw(); return close;
}
