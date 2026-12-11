'use strict';
const LOGO = '/assets/logo.png'; // Escudo oficial (versión armonizada). Original: /assets/logo-original.jpg
const SCHOOL = 'Secundaria Estatal Mixta “Ricardo Flores Magón”';
const $app = document.getElementById('app');
let me = null, meta = null;

/* ── Utilidades: todo el contenido se inserta como texto (nunca innerHTML) ── */
const h = (t, a = {}, ...c) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  for (const x of c.flat(9)) if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x)));
  return e;
};
const api = async (p, o = {}) => {
  const r = await fetch('/api' + p, { method: o.method || 'GET', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'RFMagon' }, body: o.body ? JSON.stringify(o.body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Error de comunicación.'), { status: r.status });
  return j;
};
const toast = (m, err) => { const d = h('div', { class: err ? 'err' : '' }, m); document.getElementById('toast').append(d); setTimeout(() => d.remove(), 5500); };
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { if (e.status === 401) { me = null; return gate(); } toast(e.message, true); } };
const fmt = d => new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
const qs = o => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v))).toString();
const isGuest = () => me.role === 'guest', isEd = () => ['editor', 'admin'].includes(me.role);
const roleName = r => ({ guest: 'Invitado', user: 'Registrado', editor: 'Editor', admin: 'Administrador' }[r]);
const lockNote = () => h('div', { class: 'notice safe' }, 'Modo solo lectura. Las cuentas de invitado no pueden publicar, comentar, votar ni reportar. Cierre la sesión y regístrese con su correo electrónico para participar.');
const groupLabel = g => g.replace(/ \(.*\)/, '');
const allSubs = () => Object.values(meta.tax).flat();
const subSelect = () => h('select', {}, ...Object.entries(meta.tax).map(([g, a]) => h('optgroup', { label: g }, ...a.map(x => h('option', { value: x }, x)))));
const copyText = async t => { try { await navigator.clipboard.writeText(t); } catch (e) { const a = h('textarea', { style: 'position:fixed;opacity:0' }); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } };

/* ── Renderizado seguro de texto enriquecido ── */
const TAGS = { '[Confirmado]': ['ok', 'Confirmado'], '[En Investigación]': ['wait', 'En investigación'], '[Sin Confirmar]': ['wait', 'Sin confirmar'], '[Aclaración Oficial]': ['ok', 'Aclaración oficial'] };
function inline(txt, p) {
  for (const s of txt.split(/(\[Confirmado\]|\[En Investigación\]|\[Sin Confirmar\]|\[Aclaración Oficial\]|\[[^\]]+\]\(https:\/\/[^)\s]+\)|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/)) {
    if (TAGS[s]) p.append(h('span', { class: 'tag ' + TAGS[s][0] }, TAGS[s][1]));
    else if (/^\*\*[^*]+\*\*$/.test(s)) p.append(h('strong', {}, s.slice(2, -2)));
    else if (/^\*[^*]+\*$/.test(s)) p.append(h('em', {}, s.slice(1, -1)));
    else { const m = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(s); m ? p.append(h('a', { href: m[2], rel: 'noopener noreferrer nofollow', target: '_blank' }, m[1])) : p.append(s); }
  }
  return p;
}
function rich(src) {
  const box = h('div', { class: 'prose' }); let list = null, tbl = null, kind = '';
  for (const raw of String(src).split('\n')) {
    const l = raw.trimEnd(), ul = l.startsWith('- '), ol = /^\d+\. /.test(l);
    if (ul || ol) { if (!list || kind !== (ul ? 'ul' : 'ol')) { kind = ul ? 'ul' : 'ol'; list = h(kind); box.append(list); } list.append(inline(ul ? l.slice(2) : l.replace(/^\d+\. /, ''), h('li'))); continue; } list = null;
    if (l.startsWith('|')) { if (!tbl) { tbl = h('table'); box.append(tbl); } if (/^\|[\s\-|:]+\|?$/.test(l)) continue; const row = h('tr'), first = !tbl.rows.length; l.split('|').slice(1, l.endsWith('|') ? -1 : undefined).forEach(c => row.append(h(first ? 'th' : 'td', {}, c.trim()))); tbl.append(row); continue; } tbl = null;
    if (l.startsWith('### ')) box.append(h('h4', {}, l.slice(4)));
    else if (l.startsWith('## ')) box.append(h('h3', {}, l.slice(3)));
    else if (l.trim() === '---') box.append(h('hr'));
    else if (l.startsWith('> ')) { const t = l.slice(2), i = t.lastIndexOf(' — '), q = h('blockquote'); inline(i > 0 ? t.slice(0, i) : t, q); if (i > 0) q.append(h('cite', {}, '— ' + t.slice(i + 3))); box.append(q); }
    else if (l.trim()) box.append(inline(l, h('p')));
  }
  return box;
}
const stCls = s => s.startsWith('Rumor') ? 'r' : s.startsWith('Desmentido') ? 'd' : s.startsWith('Reporte') ? 'a' : '';
const resolvedBlock = (status, r) => h('div', { class: 'resolved' + (status.startsWith('Desmentido') ? ' d' : '') }, h('div', { class: 'kicker' }, (status.startsWith('Desmentido') ? 'Desmentido oficial' : 'Reporte atendido') + ' · Resolución'), h('p', {}, r.text), h('div', { class: 'meta' }, `${r.by} · ${fmt(r.at)}`));

/* ── Estructura general ── */
const shell = (...main) => {
  const route = location.hash || '#/';
  const link = (href, t) => h('a', { href, class: route === href || (href !== '#/' && route.startsWith(href)) ? 'on' : '' }, t);
  return [
    h('header', { class: 'top' }, h('div', { class: 'wrap brand' }, h('img', { src: LOGO, alt: 'Escudo de la ' + SCHOOL }), h('div', {}, h('small', {}, 'Gaceta Oficial y Foro Comunitario'), h('h1', {}, SCHOOL)))),
    h('nav', { class: 'bar' }, h('div', { class: 'wrap' }, link('#/', 'Noticias'), link('#/foro', 'Foro'), link('#/asistente', 'Asistente'),
      me.role !== 'guest' ? link('#/reportes', 'Mis reportes') : null, isEd() ? link('#/redaccion', 'Redacción') : null, me.role === 'admin' ? link('#/panel', 'Administración') : null, me.role === 'user' ? link('#/acceso', 'Acceso editorial') : null, link('#/legal', 'Aviso legal'),
      h('span', { class: 'sp' }), h('span', { class: 'who' }, `${me.alias} · ${roleName(me.role)}`),
      h('button', { onclick: guard(async () => { await api('/auth/logout', { method: 'POST' }); me = null; route0(); }) }, 'Cerrar sesión'))),
    h('main', {}, h('div', { class: 'wrap' }, ...main)),
    footer()
  ];
};
const footer = () => h('footer', {}, h('div', { class: 'wrap' }, h('img', { src: LOGO, alt: '' }), h('div', {}, `© ${new Date().getFullYear()} ${SCHOOL}. La institución actúa únicamente como intermediario tecnológico; las opiniones del foro corresponden exclusivamente a sus autores registrados. `, h('a', { href: '#/legal' }, 'Términos, Privacidad y Aviso Legal'))));
const mount = (...n) => { $app.replaceChildren(...n.flat()); window.scrollTo(0, 0); };

/* ── Filtros combinados (tema, subtema, estado, orden y palabra clave) ── */
function filters(f, o, go, reset) {
  const g = h('select', { onchange: e => { f.group = e.target.value; f.sub = ''; fill(); go(); } }, h('option', { value: '' }, 'Todos los temas'), ...Object.keys(meta.tax).map(x => h('option', { value: x, selected: f.group === x }, groupLabel(x))));
  const s = h('select', { onchange: e => { f.sub = e.target.value; go(); } });
  const fill = () => s.replaceChildren(h('option', { value: '' }, 'Todos los subtemas'), ...(f.group ? meta.tax[f.group] : allSubs()).map(x => h('option', { value: x, selected: f.sub === x }, x)));
  fill();
  const q = h('input', { type: 'search', placeholder: 'Buscar por palabra clave', value: f.q || '', oninput: e => { f.q = e.target.value; clearTimeout(q.t); q.t = setTimeout(go, 300); } });
  const st = o.status ? h('select', { onchange: e => { f.status = e.target.value; go(); } }, h('option', { value: '' }, 'Todos los estados'), ...meta.status.map(x => h('option', { value: x, selected: f.status === x }, x))) : null;
  const so = o.sort ? h('select', { onchange: e => { f.sort = e.target.value; go(); } }, h('option', { value: '' }, 'Más recientes'), h('option', { value: 'utiles', selected: f.sort === 'utiles' }, 'Más útiles')) : null;
  return h('div', { class: 'card' }, h('div', { class: 'row' }, g, s, st, so), h('div', { class: 'row', style: 'margin-top:10px' }, q, h('button', { class: 'btn alt sm', onclick: reset }, 'Limpiar filtros')));
}

/* ── Acceso institucional ── */
function gate() {
  let tab = 'in';
  const draw = () => {
    const email = h('input', { type: 'email', autocomplete: 'email', required: true }), pw = h('input', { type: 'password', autocomplete: tab === 'in' ? 'current-password' : 'new-password' });
    const acc = h('input', { type: 'checkbox', style: 'width:auto;margin:3px 8px 0 0' }), grd = h('input', { type: 'checkbox', style: 'width:auto;margin:3px 8px 0 0' });
    const go = guard(async () => {
      if (tab === 'up' && !acc.checked) throw new Error('Debe aceptar los Términos y Condiciones para continuar.');
      if (tab === 'up' && !grd.checked) throw new Error('Debe declarar el consentimiento de su madre, padre o tutor (o su mayoría de edad).');
      await api(tab === 'in' ? '/auth/login' : '/auth/register', { method: 'POST', body: { email: email.value, password: pw.value, accept: acc.checked, guardian: grd.checked } }); await boot();
    });
    mount(h('div', { class: 'gate' }, h('div', { class: 'card' },
      h('img', { class: 'logo', src: LOGO, alt: 'Escudo institucional' }), h('h1', {}, SCHOOL), h('p', { class: 'meta', style: 'text-align:center' }, 'Acceso Institucional · Gaceta Escolar y Foro Comunitario'),
      h('div', { class: 'tabs' }, h('button', { class: tab === 'in' ? 'on' : '', onclick: () => { tab = 'in'; draw(); } }, 'Iniciar sesión'), h('button', { class: tab === 'up' ? 'on' : '', onclick: () => { tab = 'up'; draw(); } }, 'Registrarse')),
      h('label', {}, 'Correo electrónico'), email, h('label', {}, 'Contraseña' + (tab === 'up' ? ' (mínimo 10 caracteres, letras y números)' : '')), pw,
      tab === 'up' ? [h('label', { style: 'display:flex;font-weight:400;margin-bottom:10px' }, acc, h('span', {}, 'He leído y acepto los ', h('a', { href: '#/legal', target: '_blank' }, 'Términos y Condiciones, la Política de Privacidad y el Aviso Legal'), ', incluida la exención de responsabilidad de la institución por las opiniones de terceros.')),
        h('label', { style: 'display:flex;font-weight:400;margin-bottom:12px' }, grd, h('span', {}, 'Declaro que soy mayor de edad o que cuento con el consentimiento expreso de mi madre, padre o tutor para registrarme.'))] : null,
      h('button', { class: 'btn', style: 'width:100%', onclick: go }, tab === 'in' ? 'Ingresar' : 'Crear cuenta'),
      h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:18px 0' }),
      h('button', { class: 'btn alt', style: 'width:100%', onclick: guard(async () => { await api('/auth/guest', { method: 'POST' }); await boot(); }) }, 'Acceder como invitado (solo lectura)'),
      h('p', { class: 'meta' }, 'El acceso como invitado no permite publicar, comentar, votar, reportar ni utilizar las funciones avanzadas del asistente.'))));
  };
  draw();
}

/* ── Noticias ── */
async function home() {
  const f = { group: '', sub: '', q: '' }, box = h('div', { class: 'grid' }), fb = h('div'), res = h('div');
  const card = a => h('article', { class: 'card' }, a.image ? h('img', { class: 'cover', src: a.image, alt: a.caption || '' }) : null, h('div', { class: 'kicker' }, a.sub), h('h2', {}, h('a', { href: '#/n/' + a.id, style: 'text-decoration:none;color:inherit' }, a.title)), h('p', {}, a.summary), h('div', { class: 'meta' }, `${a.author} · ${fmt(a.at)} · ${a.minutes} min de lectura`));
  const load = guard(async () => { const l = await api('/news?' + qs(f)); box.replaceChildren(...(l.length ? l.map(card) : [h('p', {}, 'No existen publicaciones con los criterios seleccionados.')])); });
  const reset = () => { Object.assign(f, { group: '', sub: '', q: '' }); fb.replaceChildren(filters(f, {}, load, reset)); load(); };
  fb.append(filters(f, {}, load, reset)); load();
  const rs = await api('/forum/resolutions').catch(() => []);
  if (rs.length) res.append(h('div', { class: 'card', style: 'border-left:6px solid var(--sage)' }, h('div', { class: 'kicker' }, 'Aclaraciones y resoluciones oficiales'), ...rs.map(r => h('p', { style: 'margin:.5em 0' }, h('span', { class: 'st ' + stCls(r.status) }, r.status), ' ', h('a', { href: '#/foro/' + r.id }, r.title), h('span', { class: 'meta' }, ' · ' + fmt(r.at))))));
  mount(shell(h('h2', {}, 'Gaceta Oficial y Crónica Escolar'), res, fb, box));
}
async function article(id) {
  const a = await api('/news/' + id);
  const rx = h('div', { class: 'row' }), draw = () => rx.replaceChildren(...meta.reactions.map(r => h('button', { class: 'btn alt' + (isGuest() ? ' locked' : ''), disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '', style: a.mine.includes(r) ? 'background:var(--navy);color:#fff' : '', onclick: guard(async () => { Object.assign(a, await api(`/news/${id}/react`, { method: 'POST', body: { r, off: a.mine.includes(r) } })); draw(); }) }, `${r} · ${a.reactions[r]}`)));
  draw();
  const cite = `${a.author}. «${a.title}». Gaceta Oficial, ${SCHOOL}, ${fmt(a.at)}. ${location.origin}/#/n/${id} (consultado el ${fmt(new Date())}).`;
  const focus = on => { document.body.classList.toggle('focus', on); window.scrollTo(0, 0); };
  const copy = guard(async () => { await copyText(cite); toast('Cita formal copiada.'); });
  mount(h('div', { class: 'focusbar' }, h('span', {}, 'Lectura enfocada'), h('span', { class: 'row tight' }, h('button', { class: 'btn alt sm', onclick: copy }, 'Copiar cita'), h('button', { class: 'btn alt sm', onclick: () => focus(false) }, 'Salir'))),
    shell(h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:10px' }, h('a', { href: '#/' }, '← Volver a la portada'), h('span', { class: 'row tight' }, h('button', { class: 'btn alt sm', onclick: () => focus(true) }, 'Lectura enfocada'), h('button', { class: 'btn alt sm', onclick: copy }, 'Copiar cita formal'))),
      h('article', { class: 'card' }, h('div', { class: 'kicker' }, a.sub), h('h1', { class: 'serif', style: 'font-size:2.1rem' }, a.title), h('p', { class: 'meta' }, `${a.author} · ${fmt(a.at)} · ${a.minutes} min de lectura`), h('p', { style: 'font-size:1.15rem;color:var(--ink2)' }, a.summary),
        a.image ? h('figure', { style: 'margin:0 0 16px' }, h('img', { class: 'preview-img', src: a.image, alt: a.caption }), h('figcaption', { class: 'meta' }, a.caption)) : null, rich(a.body), h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:20px 0' }), rx, isGuest() ? lockNote() : null)));
}

/* ── Foro ── */
async function forum() {
  const f = { group: '', sub: '', status: '', sort: '', q: '' }, out = h('div'), fb = h('div');
  const load = guard(async () => {
    const l = await api('/forum/threads?' + qs(f));
    out.replaceChildren(...(l.length ? l.map(t => h('div', { class: 'card' }, h('div', { class: 'kicker' }, t.sub), h('h3', {}, h('a', { href: '#/foro/' + t.id, style: 'text-decoration:none;color:inherit' }, t.title)), h('div', { class: 'row' }, h('span', { class: 'st ' + stCls(t.status) }, t.status), t.resolved ? h('span', { class: 'pill good' }, 'Resolución oficial publicada') : null, h('span', { class: 'meta' }, `${t.author} · ${fmt(t.at)} · ${t.replyCount} respuestas · ${t.votes} votos de utilidad`)))) : [h('p', {}, 'No se encontraron hilos con los filtros seleccionados.')]));
  });
  const reset = () => { Object.assign(f, { group: '', sub: '', status: '', sort: '', q: '' }); fb.replaceChildren(filters(f, { status: true, sort: true }, load, reset)); load(); };
  fb.append(filters(f, { status: true, sort: true }, load, reset)); load();
  mount(shell(h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, h('h2', { style: 'margin:0' }, 'Foro Académico y Comunitario'), h('button', { class: 'btn' + (isGuest() ? ' locked' : ''), disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '', onclick: () => { location.hash = '#/foro/nuevo'; } }, 'Nuevo hilo')),
    meta.mode !== 'normal' ? h('div', { class: 'notice' }, meta.mode === 'frozen' ? 'El foro se encuentra suspendido temporalmente por la administración. Solo está disponible la lectura.' : 'El foro opera en moderación previa: las publicaciones se harán visibles una vez aprobadas.') : null, isGuest() ? lockNote() : null, fb, out));
}
function newThread() {
  if (isGuest()) return mount(shell(lockNote()));
  const sub = subSelect(), title = h('input', { maxlength: 140 }), body = h('textarea', { maxlength: 4000 }),
    pq = h('input', { placeholder: 'Pregunta de la encuesta (opcional)' }), po = h('textarea', { placeholder: 'Una opción por línea (de 2 a 5)', style: 'min-height:80px' }), ack = h('input', { type: 'checkbox', style: 'width:auto;margin-right:8px' }), warn = h('div');
  const upd = () => warn.replaceChildren(sub.value === meta.rumor ? h('div', { class: 'notice' }, h('b', {}, 'Aviso legal. '), 'Su correo electrónico quedará vinculado a esta publicación en los registros internos de auditoría. Las imputaciones sin sustento pueden generar responsabilidad civil y disciplinaria exclusivamente a cargo del autor.', h('label', { style: 'display:flex;margin-top:8px;font-weight:400' }, ack, 'Entiendo y acepto lo anterior.')) : '');
  sub.onchange = upd; upd();
  mount(shell(h('a', { href: '#/foro' }, '← Volver al foro'), h('div', { class: 'card' }, h('h2', {}, 'Nuevo hilo'), h('label', {}, 'Subtema'), sub, h('label', {}, 'Título'), title, h('label', {}, 'Contenido (redacte de forma objetiva y respetuosa; no incluya datos personales ni enlaces)'), body, h('label', {}, 'Encuesta'), pq, po, warn,
    h('button', { class: 'btn', onclick: guard(async () => { const r = await api('/forum/threads', { method: 'POST', body: { sub: sub.value, title: title.value, body: body.value, ack: ack.checked, poll: pq.value ? { question: pq.value, options: po.value.split('\n') } : null } }); toast(r.pending ? 'Su publicación fue recibida y se encuentra en revisión.' : 'Hilo publicado.'); location.hash = r.pending ? '#/foro' : '#/foro/' + r.id; }) }, 'Publicar'))));
}
const reportUI = (tid, rid) => {
  const w = h('div'), btn = () => h('button', { class: 'btn alt sm' + (isGuest() ? ' locked' : ''), disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : 'Reportar publicación', onclick: open }, 'Reportar');
  const open = () => {
    const r = h('select', {}, ...meta.reasons.map(x => h('option', { value: x }, x))), d = h('textarea', { style: 'min-height:60px', maxlength: 300, placeholder: 'Detalle objetivo (opcional). No incluya nombres ni datos personales.' });
    w.replaceChildren(h('div', { class: 'card', style: 'margin-top:8px' }, h('b', {}, 'Reportar publicación'), h('p', { class: 'meta' }, 'Seleccione el motivo normativo. Los reportes se atienden por la administración; los reportes de mala fe pueden sancionarse.'), r, d,
      h('div', { class: 'row' }, h('button', { class: 'btn danger sm', onclick: guard(async () => { await api('/reports', { method: 'POST', body: { threadId: tid, replyId: rid, reason: r.value, detail: d.value } }); toast('Reporte recibido. Puede consultar su seguimiento en “Mis reportes”.'); w.replaceChildren(btn()); }) }, 'Enviar reporte'), h('button', { class: 'btn alt sm', onclick: () => w.replaceChildren(btn()) }, 'Cancelar'))));
  };
  w.append(btn()); return w;
};
async function thread(id) {
  const t = await api('/forum/threads/' + id); let quote = null, parent = null;
  const lk = () => ({ disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '' }), reload = () => thread(id);
  const poll = t.poll ? h('div', { class: 'card', style: 'background:var(--bg2)' }, h('h4', {}, t.poll.question), ...t.poll.options.map((o, i) => { const pct = t.poll.total ? Math.round(o.n * 100 / t.poll.total) : 0; return h('div', {}, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', {}, o.text), h('span', { class: 'meta' }, `${o.n} (${pct}%)`)), h('div', { class: 'bar-out' }, h('div', { class: 'bar-in', style: `width:${pct}%` })), (t.poll.voted || isGuest()) ? null : h('button', { class: 'btn alt', onclick: guard(async () => { await api(`/forum/threads/${id}/poll`, { method: 'POST', body: { option: i } }); reload(); }) }, 'Votar por esta opción')); }), h('p', { class: 'meta' }, `${t.poll.total} votos registrados`), isGuest() ? lockNote() : null) : null;
  const vote = rid => guard(async () => { await api('/forum/vote', { method: 'POST', body: { threadId: id, replyId: rid } }); reload(); });
  const qbox = h('div'), box = h('textarea', { style: 'min-height:90px', maxlength: 2000 });
  const tree = pid => t.replies.filter(r => r.parentId === pid).map(r => h('div', { class: 'reply' }, r.quote ? h('div', { class: 'quote' }, '“' + r.quote + '”') : null, h('div', {}, r.body), h('div', { class: 'row meta', style: 'margin-top:6px' }, `${r.author} · ${fmt(r.at)}`, h('button', { class: 'btn alt sm', ...lk(), onclick: vote(r.id) }, `Útil · ${r.votes}`), h('button', { class: 'btn alt sm', ...lk(), onclick: () => { parent = r.id; quote = r.body.slice(0, 160); qbox.replaceChildren(h('div', { class: 'quote' }, 'Respondiendo a: “' + quote + '”')); box.focus(); } }, 'Responder con cita')), reportUI(id, r.id), tree(r.id)));
  let ctl = null;
  if (isEd()) {
    const sel = h('select', { style: 'width:auto' }, ...meta.status.map(s => h('option', { value: s, selected: s === t.status }, s))), res = h('textarea', { style: 'min-height:80px;display:none', placeholder: 'Resolución o postura oficial (obligatoria para “Desmentido Oficialmente” y “Reporte Atendido”).' });
    const closing = () => ['Desmentido Oficialmente', 'Reporte Atendido'].includes(sel.value);
    sel.onchange = () => { res.style.display = closing() ? 'block' : 'none'; if (closing() && t.resolution) res.value = t.resolution.text; };
    ctl = h('div', { class: 'notice safe' }, h('b', {}, 'Gestión editorial del estado'), h('div', { class: 'row', style: 'margin:8px 0' }, sel, h('button', { class: 'btn sage sm', onclick: guard(async () => { await api(`/forum/threads/${id}/status`, { method: 'PATCH', body: { status: sel.value, resolution: closing() ? res.value : undefined } }); toast('Estado actualizado.'); reload(); }) }, 'Aplicar estado')), res);
  }
  mount(shell(h('a', { href: '#/foro' }, '← Volver al foro'), h('div', { class: 'card' }, h('div', { class: 'kicker' }, t.sub), h('h2', {}, t.title), h('div', { class: 'row' }, h('span', { class: 'st ' + stCls(t.status) }, t.status), h('span', { class: 'meta' }, `${t.author} · ${fmt(t.at)}`)),
    t.resolution ? resolvedBlock(t.status, t.resolution) : null, ctl, t.sub === meta.rumor && !t.resolution ? h('div', { class: 'notice' }, 'Contenido sujeto a verificación. La institución no avala las afirmaciones de terceros.') : null, h('p', {}, t.body),
    h('div', { class: 'row' }, h('button', { class: 'btn alt sm', ...lk(), onclick: vote(null) }, `Útil / relevante · ${t.votes}`), reportUI(id, null))),
    poll, h('div', { class: 'card' }, h('h3', {}, `Respuestas (${t.replies.length})`), ...(t.replies.length ? tree(null) : [h('p', { class: 'meta' }, 'Aún no existen respuestas.')]),
      isGuest() ? lockNote() : h('div', { style: 'margin-top:16px' }, qbox, box, h('button', { class: 'btn', onclick: guard(async () => { const r = await api(`/forum/threads/${id}/replies`, { method: 'POST', body: { body: box.value, parentId: parent, quote } }); toast(r.pending ? 'Su comentario se encuentra en revisión.' : 'Comentario publicado.'); reload(); }) }, 'Publicar respuesta'), h('p', { class: 'meta' }, 'Intervalo mínimo de 60 segundos entre comentarios.')))));
}
async function myReports() {
  if (isGuest()) return mount(shell(lockNote()));
  const l = await api('/reports/mine');
  mount(shell(h('h2', {}, 'Mis reportes'), h('p', { class: 'meta' }, 'Seguimiento de los reportes que usted ha enviado a la administración.'), ...(l.length ? l.map(r => h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { class: 'kicker' }, r.reason), h('span', { class: 'pill ' + (r.status === 'Resuelto' ? 'good' : r.status === 'Recibido' ? 'bad' : '') }, r.status)), h('div', { class: 'quote' }, r.snapshot), h('p', { class: 'meta' }, `Enviado el ${fmt(r.at)}`), r.note ? h('p', {}, h('b', {}, 'Resolución de la administración: '), r.note) : null)) : [h('p', {}, 'No ha enviado reportes.')])));
}

/* ── Asistente, acceso editorial ── */
function assistant() {
  const log = h('div', { class: 'chat' }, h('div', { class: 'msg' }, h('b', {}, 'Asistente'), isGuest() ? 'Modo invitado: solo consultas básicas de lectura sobre el contenido publicado.' : 'Puedo resumir publicaciones, analizar tendencias del foro y redactar reportes formales para la Dirección o los tutores.')), inp = h('textarea', { style: 'min-height:70px', maxlength: 1000, placeholder: 'Escriba su consulta' });
  const send = guard(async () => { const m = inp.value.trim(); if (!m) return; inp.value = ''; log.append(h('div', { class: 'msg' }, h('b', {}, 'Usted'), m)); const w = h('div', { class: 'msg' }, h('b', {}, 'Asistente'), 'Procesando…'); log.append(w); try { const r = await api('/chat', { method: 'POST', body: { message: m } }); w.lastChild.textContent = r.reply; } catch (e) { w.lastChild.textContent = e.message; } log.scrollTop = log.scrollHeight; });
  const quick = isGuest() ? [] : ['Resuma lo que se discute sobre los sanitarios.', 'Redacte un reporte formal para la Dirección sobre las inquietudes de infraestructura.', 'Indique qué rumores han sido aclarados oficialmente.'];
  mount(shell(h('h2', {}, 'Asistente Conversacional'), h('div', { class: 'card' }, log, inp, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: send }, 'Enviar'), ...quick.map(q => h('span', { class: 'chip', onclick: () => { inp.value = q; } }, q))))));
}
function access() {
  const k = h('input', { type: 'password', autocomplete: 'off' });
  mount(shell(h('div', { class: 'card', style: 'max-width:440px' }, h('h2', {}, 'Acceso editorial'), h('p', { class: 'meta' }, 'Reservado al personal con clave institucional.'), h('label', {}, 'Clave institucional'), k, h('button', { class: 'btn', onclick: guard(async () => { await api('/auth/staff', { method: 'POST', body: { key: k.value } }); await boot('#/redaccion'); }) }, 'Validar'))));
}

/* ── Estudio de redacción (recorte, proporción, rotación, filtros, formato ampliado) ── */
function studio() {
  if (!isEd()) return mount(shell(h('p', {}, 'Acceso restringido.')));
  const sub = subSelect(), title = h('input', { maxlength: 160 }), sum = h('input', { maxlength: 400 }), body = h('textarea', { style: 'min-height:280px', maxlength: 20000 }), counter = h('div', { class: 'meta' }),
    cap = h('input', { maxlength: 200, placeholder: 'Pie de foto (obligatorio si se adjunta imagen)' }), file = h('input', { type: 'file', accept: 'image/jpeg,image/png' }),
    filt = h('select', {}, h('option', { value: 'o' }, 'Original'), h('option', { value: 'bn' }, 'Blanco y negro editorial'), h('option', { value: 'ac' }, 'Alto contraste')),
    asp = h('select', {}, ...[['16:9', '16:9 (horizontal)'], ['4:3', '4:3'], ['1:1', '1:1 (cuadrada)'], ['3:4', '3:4 (vertical)']].map(([v, l]) => h('option', { value: v }, l))),
    zoom = h('input', { type: 'range', min: 1, max: 3, step: .05, value: 1 }), px = h('input', { type: 'range', min: 0, max: 1, step: .01, value: .5 }), py = h('input', { type: 'range', min: 0, max: 1, step: .01, value: .5 }),
    cv = h('canvas', { width: 1280, height: 720, style: 'display:none' }), pimg = h('div'), prev = h('div', { class: 'card' });
  let img = null, rot = 0;
  const dims = () => { const [a, b] = asp.value.split(':').map(Number); return a >= b ? [1280, Math.round(1280 * b / a)] : [Math.round(1280 * a / b), 1280]; };
  const source = () => { if (!rot) return img; const c = document.createElement('canvas'), q = rot % 2; c.width = q ? img.height : img.width; c.height = q ? img.width : img.height; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 2); x.drawImage(img, -img.width / 2, -img.height / 2); return c; };
  const paint = () => {
    if (!img) return render(); const [W, H] = dims(); cv.width = W; cv.height = H; const s = source(), c = cv.getContext('2d'), z = +zoom.value, r = W / H;
    const sw = Math.min(s.width, s.height * r) / z, sh = sw / r, sx = (s.width - sw) * px.value, sy = (s.height - sh) * py.value; c.drawImage(s, sx, sy, sw, sh, 0, 0, W, H);
    if (filt.value !== 'o') { const d = c.getImageData(0, 0, W, H), p = d.data, k = filt.value === 'ac' ? 1.6 : 1; for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, (.299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2] - 128) * k + 128)); p[i] = p[i + 1] = p[i + 2] = g; } c.putImageData(d, 0, 0); }
    pimg.replaceChildren(h('img', { class: 'preview-img', src: cv.toDataURL('image/jpeg', .7), alt: '' })); render();
  };
  const words = () => body.value.trim() ? body.value.trim().split(/\s+/).length : 0;
  const render = () => {
    counter.textContent = `${words()} palabras · ${Math.max(1, Math.round(words() / 200))} min de lectura estimados`;
    prev.replaceChildren(h('div', { class: 'kicker' }, sub.value), h('h2', {}, title.value || 'Titular de la nota'), h('p', { class: 'meta' }, 'Redacción Editorial · Vista previa'), h('p', { style: 'color:var(--ink2)' }, sum.value), img ? h('figure', { style: 'margin:0 0 12px' }, pimg.cloneNode(true), h('figcaption', { class: 'meta' }, cap.value)) : null, rich(body.value));
  };
  file.onchange = () => { const f = file.files[0]; if (!f) return; if (!['image/jpeg', 'image/png'].includes(f.type) || f.size > 6e6) { file.value = ''; return toast('Formato no permitido (JPEG o PNG, máximo 6 MB).', true); } const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { img = i; rot = 0; URL.revokeObjectURL(u); paint(); }; i.src = u; };
  [zoom, px, py, filt, asp].forEach(e => e.oninput = paint); [title, sum, body, cap, sub].forEach(e => e.addEventListener('input', render));
  const sel = () => [body.selectionStart, body.selectionEnd], put = (a, b = '') => { const [s, e] = sel(); body.setRangeText(a + (body.value.slice(s, e) || '') + b, s, e, 'end'); body.focus(); render(); };
  const line = p => { const [s] = sel(), i = body.value.lastIndexOf('\n', s - 1) + 1; body.setRangeText(p, i, i, 'end'); body.focus(); render(); };
  const btn = (l, fn, t) => h('button', { class: 'btn alt sm', title: t || l, onclick: fn }, l);
  const tb = h('div', { class: 'row tight', style: 'margin-bottom:6px' },
    btn('Subtítulo', () => line('## ')), btn('Intertítulo', () => line('### ')), btn('Negrita', () => put('**', '**')), btn('Cursiva', () => put('*', '*')),
    btn('Cita', () => line('> ')), btn('Cita con fuente', () => put('> «', '» — Fuente, cargo'), 'Cita textual con atribución'), btn('Lista', () => line('- ')), btn('Lista numerada', () => line('1. ')),
    btn('Tabla', () => put('| Dato | Valor |\n|---|---|\n| ', ' | |')), btn('Separador', () => put('\n---\n')), btn('Enlace', () => put('[', '](https://)'), 'Solo se admiten enlaces https'),
    ...Object.keys(TAGS).map(k => btn(k, () => put(k + ' '))));
  const ai = (action, label) => h('button', { class: 'btn sage sm', onclick: guard(async () => { const src = action === 'titular' || action === 'resumen' ? body.value : (body.value || sum.value); const r = await api('/editor/assist', { method: 'POST', body: { action, text: src } }); if (action === 'titular') title.value = r.text.replace(/^["“]|["”]$/g, ''); else if (action === 'resumen') sum.value = r.text.replace(/\n/g, ' ').slice(0, 400); else body.value = r.text; render(); toast('Sugerencia aplicada. Revise el resultado antes de publicar.'); }) }, label);
  render();
  mount(shell(h('h2', {}, 'Estudio de Redacción Editorial'), h('div', { class: 'split' }, h('div', { class: 'card' },
    h('label', {}, 'Sección'), sub, h('label', {}, 'Titular'), title, h('label', {}, 'Resumen'), sum, h('label', {}, 'Cuerpo'), tb, body, counter,
    h('div', { class: 'row tight', style: 'margin:10px 0' }, ai('tono', 'Tono periodístico formal'), ai('titular', 'Titular ejecutivo'), ai('resumen', 'Resumen de 3 puntos'), ai('ortografia', 'Corregir ortografía')),
    h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:14px 0' }), h('label', {}, 'Fotografía (JPEG o PNG)'), file,
    h('label', {}, 'Proporción del recorte'), asp, h('label', {}, 'Acercamiento · posición horizontal · posición vertical'), zoom, px, py,
    h('div', { class: 'row tight', style: 'margin-bottom:12px' }, btn('Girar 90°', () => { rot = (rot + 1) % 4; paint(); }), btn('Restablecer encuadre', () => { zoom.value = 1; px.value = .5; py.value = .5; rot = 0; paint(); })),
    h('label', {}, 'Filtro'), filt, h('label', {}, 'Pie de foto'), cap, cv,
    h('button', { class: 'btn', onclick: guard(async () => { const r = await api('/news', { method: 'POST', body: { sub: sub.value, title: title.value, summary: sum.value, body: body.value, caption: cap.value, image: img ? cv.toDataURL('image/jpeg', .85) : null } }); toast('Nota publicada.'); location.hash = '#/n/' + r.id; }) }, 'Publicar nota')),
    h('div', {}, h('div', { class: 'meta' }, 'VISTA PREVIA EN TIEMPO REAL'), prev))));
}

/* ── Aviso legal ── */
function legal() {
  const inApp = !!me;
  const body = h('div', { class: 'card prose', style: 'max-width:820px;margin:0 auto' },
    h('img', { src: LOGO, alt: 'Escudo institucional', style: 'height:96px;display:block;margin:0 auto 10px' }), h('h2', { style: 'text-align:center' }, 'Términos y Condiciones, Política de Privacidad y Aviso Legal'), h('p', { class: 'meta', style: 'text-align:center' }, `${SCHOOL} · Versión ${LEGAL_VERSION}`),
    h('div', { class: 'notice safe' }, h('b', {}, 'Exención de responsabilidad. '), SAFE_HARBOR),
    ...LEGAL.flatMap(([t, ps]) => [h('h3', {}, t), ...ps.map(x => h('p', {}, x))]),
    h('div', { class: 'notice' }, 'Nota de validación: este texto es de carácter general. La asesoría jurídica de la institución debe revisarlo y validarlo, incluido el procedimiento de consentimiento de madres, padres o tutores, antes de su publicación en producción.'));
  mount(inApp ? shell(body) : [h('div', { class: 'wrap', style: 'padding:24px 20px' }, h('a', { href: '#/' }, '← Volver al acceso'), body), footer()]);
}

/* ── Enrutador ── */
async function route0() {
  const r = location.hash || '#/'; document.body.classList.remove('focus');
  try {
    if (r === '#/legal') return legal();
    if (!me) return gate();
    let m;
    if (r === '#/' || r === '') return await home();
    if ((m = /^#\/n\/(\w+)$/.exec(r))) return await article(m[1]);
    if (r === '#/foro') return await forum();
    if (r === '#/foro/nuevo') return newThread();
    if ((m = /^#\/foro\/(\w+)$/.exec(r))) return await thread(m[1]);
    if (r === '#/reportes') return await myReports();
    if (r === '#/asistente') return assistant();
    if (r === '#/acceso') return access();
    if (r === '#/redaccion') return studio();
    if (r === '#/panel') return await panel();
    location.hash = '#/';
  } catch (e) { if (e.status === 401) { me = null; return gate(); } toast(e.message, true); }
}
async function boot(to) { me = await api('/me').catch(() => null); if (me) meta = await api('/meta'); if (to) location.hash = to; route0(); }
window.addEventListener('hashchange', route0);
boot();
