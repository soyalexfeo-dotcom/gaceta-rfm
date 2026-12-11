'use strict';
const LOGO = '/assets/logo.svg'; // Reemplazar por el escudo oficial (mismo nombre o actualizar esta constante)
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
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };
const fmt = d => new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
const isGuest = () => me.role === 'guest', isEd = () => ['editor', 'admin'].includes(me.role);
const lockNote = () => h('div', { class: 'notice safe' }, 'Modo solo lectura. Las cuentas de invitado no pueden publicar, comentar ni votar. Cierre la sesión y regístrese con su correo electrónico para participar.');

/* ── Renderizado seguro de texto enriquecido ── */
function inline(txt, p) {
  for (const s of txt.split(/(\[Confirmado\]|\[En Investigación\]|\[[^\]]+\]\(https:\/\/[^)\s]+\))/)) {
    if (s === '[Confirmado]') p.append(h('span', { class: 'tag ok' }, 'Confirmado'));
    else if (s === '[En Investigación]') p.append(h('span', { class: 'tag wait' }, 'En investigación'));
    else { const m = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(s); m ? p.append(h('a', { href: m[2], rel: 'noopener noreferrer nofollow', target: '_blank' }, m[1])) : p.append(s); }
  }
  return p;
}
function rich(src) {
  const box = h('div', { class: 'prose' }); let list = null, tbl = null;
  for (const raw of String(src).split('\n')) {
    const l = raw.trimEnd();
    if (l.startsWith('- ')) { if (!list) { list = h('ul'); box.append(list); } list.append(inline(l.slice(2), h('li'))); continue; } list = null;
    if (l.startsWith('|')) { if (!tbl) { tbl = h('table'); box.append(tbl); } if (/^\|[\s\-|:]+\|?$/.test(l)) continue; const row = h('tr'), first = !tbl.rows.length; l.split('|').slice(1, l.endsWith('|') ? -1 : undefined).forEach(c => row.append(h(first ? 'th' : 'td', {}, c.trim()))); tbl.append(row); continue; } tbl = null;
    if (l.startsWith('### ')) box.append(h('h4', {}, l.slice(4)));
    else if (l.startsWith('## ')) box.append(h('h3', {}, l.slice(3)));
    else if (l.startsWith('> ')) box.append(inline(l.slice(2), h('blockquote')));
    else if (l.trim()) box.append(inline(l, h('p')));
  }
  return box;
}
const stCls = s => s.startsWith('Rumor') ? 'r' : s.startsWith('Desmentido') ? 'd' : s.startsWith('Reporte') ? 'a' : '';

/* ── Estructura general ── */
const shell = (...main) => {
  const route = location.hash || '#/';
  const link = (href, t) => h('a', { href, class: route === href || (href !== '#/' && route.startsWith(href)) ? 'on' : '' }, t);
  return [
    h('header', { class: 'top' }, h('div', { class: 'wrap brand' }, h('img', { src: LOGO, alt: 'Escudo de la ' + SCHOOL }), h('div', {}, h('small', {}, 'Gaceta Oficial y Foro Comunitario'), h('h1', {}, SCHOOL)))),
    h('nav', { class: 'bar' }, h('div', { class: 'wrap' }, link('#/', 'Noticias'), link('#/foro', 'Foro'), link('#/asistente', 'Asistente'),
      isEd() ? link('#/redaccion', 'Redacción') : null, me.role === 'admin' ? link('#/panel', 'Contingencia') : null, me.role === 'user' ? link('#/acceso', 'Acceso editorial') : null, link('#/legal', 'Aviso legal'),
      h('span', { class: 'sp' }), h('span', { class: 'who' }, `${me.alias} · ${{ guest: 'Invitado', user: 'Registrado', editor: 'Editor', admin: 'Administrador' }[me.role]}`),
      h('button', { onclick: guard(async () => { await api('/auth/logout', { method: 'POST' }); me = null; route0(); }) }, 'Cerrar sesión'))),
    h('main', {}, h('div', { class: 'wrap' }, ...main)),
    footer()
  ];
};
const footer = () => h('footer', {}, h('div', { class: 'wrap' }, h('img', { src: LOGO, alt: '' }), h('div', {}, `© ${new Date().getFullYear()} ${SCHOOL}. La institución actúa únicamente como intermediario tecnológico; las opiniones del foro corresponden exclusivamente a sus autores registrados. `, h('a', { href: '#/legal' }, 'Términos, Privacidad y Aviso Legal'))));
const mount = (...n) => { $app.replaceChildren(...n.flat()); window.scrollTo(0, 0); };

/* ── Acceso institucional ── */
function gate() {
  let tab = 'in';
  const draw = () => {
    const email = h('input', { type: 'email', autocomplete: 'email', required: true }), pw = h('input', { type: 'password', autocomplete: tab === 'in' ? 'current-password' : 'new-password' });
    const acc = h('input', { type: 'checkbox', style: 'width:auto;margin:3px 8px 0 0' });
    const go = guard(async () => {
      if (tab === 'up' && !acc.checked) throw new Error('Debe aceptar los Términos y Condiciones para continuar.');
      await api(tab === 'in' ? '/auth/login' : '/auth/register', { method: 'POST', body: { email: email.value, password: pw.value, accept: acc.checked } }); await boot();
    });
    mount(h('div', { class: 'gate' }, h('div', { class: 'card' },
      h('img', { class: 'logo', src: LOGO, alt: 'Escudo institucional' }), h('h1', {}, SCHOOL), h('p', { class: 'meta', style: 'text-align:center' }, 'Acceso Institucional · Gaceta Escolar y Foro Comunitario'),
      h('div', { class: 'tabs' }, h('button', { class: tab === 'in' ? 'on' : '', onclick: () => { tab = 'in'; draw(); } }, 'Iniciar sesión'), h('button', { class: tab === 'up' ? 'on' : '', onclick: () => { tab = 'up'; draw(); } }, 'Registrarse')),
      h('label', {}, 'Correo electrónico'), email, h('label', {}, 'Contraseña' + (tab === 'up' ? ' (mínimo 10 caracteres, letras y números)' : '')), pw,
      tab === 'up' ? h('label', { style: 'display:flex;font-weight:400;margin-bottom:12px' }, acc, h('span', {}, 'He leído y acepto los ', h('a', { href: '#/legal', target: '_blank' }, 'Términos y Condiciones, la Política de Privacidad y el Aviso Legal'), ', incluida la exención de responsabilidad de la institución por las opiniones de terceros.')) : null,
      h('button', { class: 'btn', style: 'width:100%', onclick: go }, tab === 'in' ? 'Ingresar' : 'Crear cuenta'),
      h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:18px 0' }),
      h('button', { class: 'btn alt', style: 'width:100%', onclick: guard(async () => { await api('/auth/guest', { method: 'POST' }); await boot(); }) }, 'Acceder como invitado (solo lectura)'),
      h('p', { class: 'meta' }, 'El acceso como invitado no permite publicar, comentar, votar ni utilizar las funciones avanzadas del asistente.'))));
  };
  draw();
}

/* ── Vistas ── */
async function home(sub) {
  const list = await api('/news'), box = h('div', { class: 'grid' }); let cur = sub || '';
  const chips = h('div', { class: 'chips' });
  const draw = () => {
    chips.replaceChildren(h('span', { class: 'chip' + (!cur ? ' on' : ''), onclick: () => { cur = ''; draw(); } }, 'Todas las secciones'), ...Object.keys(meta.tax).map(g => h('span', { class: 'chip' + (cur === g ? ' on' : ''), onclick: () => { cur = g; draw(); } }, g.replace(/ \(.*\)/, ''))));
    const items = list.filter(a => !cur || meta.tax[cur].includes(a.sub));
    box.replaceChildren(...(items.length ? items.map(card) : [h('p', {}, 'No existen publicaciones en esta sección.')]));
  };
  const card = a => h('article', { class: 'card' }, a.image ? h('img', { class: 'cover', src: a.image, alt: a.caption || '' }) : null, h('div', { class: 'kicker' }, a.sub), h('h2', {}, h('a', { href: '#/n/' + a.id, style: 'text-decoration:none;color:inherit' }, a.title)), h('p', {}, a.summary), h('div', { class: 'meta' }, `${a.author} · ${fmt(a.at)} · ${a.minutes} min de lectura`));
  draw(); mount(shell(h('h2', {}, 'Gaceta Oficial y Crónica Escolar'), chips, box));
}
async function article(id) {
  const a = await api('/news/' + id);
  const rx = h('div', { class: 'row' }), draw = () => rx.replaceChildren(...meta.reactions.map(r => h('button', { class: 'btn alt' + (isGuest() ? ' locked' : ''), disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '', style: a.mine.includes(r) ? 'background:var(--navy);color:#fff' : '', onclick: guard(async () => { Object.assign(a, await api(`/news/${id}/react`, { method: 'POST', body: { r, off: a.mine.includes(r) } })); draw(); }) }, `${r} · ${a.reactions[r]}`)));
  draw(); mount(shell(h('a', { href: '#/' }, '← Volver a la portada'), h('article', { class: 'card' }, h('div', { class: 'kicker' }, a.sub), h('h1', { class: 'serif', style: 'font-size:2.1rem' }, a.title), h('p', { class: 'meta' }, `${a.author} · ${fmt(a.at)} · ${a.minutes} min de lectura`), h('p', { style: 'font-size:1.15rem;color:var(--ink2)' }, a.summary),
    a.image ? h('figure', { style: 'margin:0 0 16px' }, h('img', { class: 'cover', src: a.image, alt: a.caption }), h('figcaption', { class: 'meta' }, a.caption)) : null, rich(a.body), h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:20px 0' }), rx, isGuest() ? lockNote() : null)));
}
async function forum() {
  let f = { sub: '', status: '', q: '' }; const out = h('div'), flt = h('div', { class: 'row card' });
  const subs = Object.values(meta.tax).flat();
  const s1 = h('select', { onchange: e => { f.sub = e.target.value; load(); } }, h('option', { value: '' }, 'Todos los subtemas'), ...Object.entries(meta.tax).map(([g, a]) => h('optgroup', { label: g }, ...a.map(x => h('option', { value: x }, x)))));
  const s2 = h('select', { onchange: e => { f.status = e.target.value; load(); } }, h('option', { value: '' }, 'Todos los estados'), ...meta.status.map(x => h('option', { value: x }, x)));
  const q = h('input', { placeholder: 'Buscar en el foro', oninput: e => { f.q = e.target.value; clearTimeout(q.t); q.t = setTimeout(load, 300); } });
  flt.append(s1, s2, q);
  const load = guard(async () => {
    const l = await api('/forum/threads?' + new URLSearchParams(f));
    out.replaceChildren(...(l.length ? l.map(t => h('div', { class: 'card' }, h('div', { class: 'kicker' }, t.sub), h('h3', {}, h('a', { href: '#/foro/' + t.id, style: 'text-decoration:none;color:inherit' }, t.title)), h('div', { class: 'row' }, h('span', { class: 'st ' + stCls(t.status) }, t.status), h('span', { class: 'meta' }, `${t.author} · ${fmt(t.at)} · ${t.replyCount} respuestas · ${t.votes} votos de utilidad`)))) : [h('p', {}, 'No se encontraron hilos con los filtros seleccionados.')]));
  });
  load();
  mount(shell(h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, h('h2', { style: 'margin:0' }, 'Foro Académico y Comunitario'), h('button', { class: 'btn' + (isGuest() ? ' locked' : ''), disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '', onclick: () => { location.hash = '#/foro/nuevo'; } }, 'Nuevo hilo')),
    meta.mode !== 'normal' ? h('div', { class: 'notice' }, meta.mode === 'frozen' ? 'El foro se encuentra suspendido temporalmente por la administración. Solo está disponible la lectura.' : 'El foro opera en moderación previa: las publicaciones se harán visibles una vez aprobadas.') : null, isGuest() ? lockNote() : null, flt, out));
}
function newThread() {
  if (isGuest()) return mount(shell(lockNote()));
  const sub = h('select', {}, ...Object.entries(meta.tax).map(([g, a]) => h('optgroup', { label: g }, ...a.map(x => h('option', { value: x }, x))))), title = h('input', { maxlength: 140 }), body = h('textarea', { maxlength: 4000 }),
    pq = h('input', { placeholder: 'Pregunta de la encuesta (opcional)' }), po = h('textarea', { placeholder: 'Una opción por línea (de 2 a 5)', style: 'min-height:80px' }), ack = h('input', { type: 'checkbox', style: 'width:auto;margin-right:8px' }), warn = h('div');
  const upd = () => warn.replaceChildren(sub.value === meta.rumor ? h('div', { class: 'notice' }, h('b', {}, 'Aviso legal. '), 'Su correo electrónico quedará vinculado a esta publicación en los registros internos de auditoría. Las imputaciones sin sustento pueden generar responsabilidad civil y disciplinaria exclusivamente a cargo del autor.', h('label', { style: 'display:flex;margin-top:8px;font-weight:400' }, ack, 'Entiendo y acepto lo anterior.')) : '');
  sub.onchange = upd; upd();
  mount(shell(h('a', { href: '#/foro' }, '← Volver al foro'), h('div', { class: 'card' }, h('h2', {}, 'Nuevo hilo'), h('label', {}, 'Subtema'), sub, h('label', {}, 'Título'), title, h('label', {}, 'Contenido (redacte de forma objetiva y respetuosa; no incluya datos personales ni enlaces)'), body, h('label', {}, 'Encuesta'), pq, po, warn,
    h('button', { class: 'btn', onclick: guard(async () => { const r = await api('/forum/threads', { method: 'POST', body: { sub: sub.value, title: title.value, body: body.value, ack: ack.checked, poll: pq.value ? { question: pq.value, options: po.value.split('\n') } : null } }); toast(r.pending ? 'Su publicación fue recibida y se encuentra en revisión.' : 'Hilo publicado.'); location.hash = r.pending ? '#/foro' : '#/foro/' + r.id; }) }, 'Publicar'))));
}
async function thread(id) {
  const t = await api('/forum/threads/' + id); let quote = null, parent = null;
  const lk = guest => ({ disabled: isGuest(), title: isGuest() ? 'Modo solo lectura' : '' });
  const reload = () => thread(id);
  const poll = t.poll ? h('div', { class: 'card', style: 'background:var(--bg2)' }, h('h4', {}, t.poll.question), ...t.poll.options.map((o, i) => { const pct = t.poll.total ? Math.round(o.n * 100 / t.poll.total) : 0; return h('div', {}, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', {}, o.text), h('span', { class: 'meta' }, `${o.n} (${pct}%)`)), h('div', { class: 'bar-out' }, h('div', { class: 'bar-in', style: `width:${pct}%` }), ), (t.poll.voted || isGuest()) ? null : h('button', { class: 'btn alt', onclick: guard(async () => { await api(`/forum/threads/${id}/poll`, { method: 'POST', body: { option: i } }); reload(); }) }, 'Votar por esta opción')); }), h('p', { class: 'meta' }, `${t.poll.total} votos registrados`), isGuest() ? lockNote() : null) : null;
  const vote = (rid) => guard(async () => { await api('/forum/vote', { method: 'POST', body: { threadId: id, replyId: rid } }); reload(); });
  const tree = (pid) => t.replies.filter(r => r.parentId === pid).map(r => h('div', { class: 'reply' }, r.quote ? h('div', { class: 'quote' }, '“' + r.quote + '”') : null, h('div', {}, r.body), h('div', { class: 'row meta', style: 'margin-top:6px' }, `${r.author} · ${fmt(r.at)}`, h('button', { class: 'btn alt', ...lk(), onclick: vote(r.id) }, `Útil · ${r.votes}`), h('button', { class: 'btn alt', ...lk(), onclick: () => { parent = r.id; quote = r.body.slice(0, 160); qbox.replaceChildren(h('div', { class: 'quote' }, 'Respondiendo a: “' + quote + '”')); box.focus(); } }, 'Responder con cita')), tree(r.id)));
  const qbox = h('div'), box = h('textarea', { style: 'min-height:90px', maxlength: 2000 });
  mount(shell(h('a', { href: '#/foro' }, '← Volver al foro'), h('div', { class: 'card' }, h('div', { class: 'kicker' }, t.sub), h('h2', {}, t.title), h('div', { class: 'row' }, h('span', { class: 'st ' + stCls(t.status) }, t.status), h('span', { class: 'meta' }, `${t.author} · ${fmt(t.at)}`),
    isEd() ? h('select', { style: 'width:auto', onchange: guard(async e => { await api(`/forum/threads/${id}/status`, { method: 'PATCH', body: { status: e.target.value } }); toast('Estado actualizado.'); reload(); }) }, ...meta.status.map(s => h('option', { value: s, selected: s === t.status }, s))) : null), t.sub === meta.rumor ? h('div', { class: 'notice' }, 'Contenido sujeto a verificación. La institución no avala las afirmaciones de terceros.') : null, h('p', {}, t.body), h('button', { class: 'btn alt', ...lk(), onclick: vote(null) }, `Útil / relevante · ${t.votes}`)),
    poll, h('div', { class: 'card' }, h('h3', {}, `Respuestas (${t.replies.length})`), ...(t.replies.length ? tree(null) : [h('p', { class: 'meta' }, 'Aún no existen respuestas.')]),
      isGuest() ? lockNote() : h('div', { style: 'margin-top:16px' }, qbox, box, h('button', { class: 'btn', onclick: guard(async () => { const r = await api(`/forum/threads/${id}/replies`, { method: 'POST', body: { body: box.value, parentId: parent, quote } }); toast(r.pending ? 'Su comentario se encuentra en revisión.' : 'Comentario publicado.'); reload(); }) }, 'Publicar respuesta'), h('p', { class: 'meta' }, 'Intervalo mínimo de 60 segundos entre comentarios.')))));
}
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
function studio() {
  if (!isEd()) return mount(shell(h('p', {}, 'Acceso restringido.')));
  const sub = h('select', {}, ...Object.entries(meta.tax).map(([g, a]) => h('optgroup', { label: g }, ...a.map(x => h('option', { value: x }, x))))), title = h('input', { maxlength: 160 }), sum = h('input', { maxlength: 400 }), body = h('textarea', { style: 'min-height:260px', placeholder: '## Subtítulo\nPárrafo.\n> Cita destacada\n- Elemento de lista\n| Dato | Valor |\n[Confirmado] [En Investigación] [texto](https://…)' }),
    cap = h('input', { placeholder: 'Pie de foto (obligatorio si se adjunta imagen)', maxlength: 200 }), file = h('input', { type: 'file', accept: 'image/jpeg,image/png' }), filt = h('select', {}, h('option', { value: 'o' }, 'Original'), h('option', { value: 'bn' }, 'Blanco y negro editorial'), h('option', { value: 'ac' }, 'Alto contraste')),
    zoom = h('input', { type: 'range', min: 1, max: 3, step: .05, value: 1 }), px = h('input', { type: 'range', min: 0, max: 1, step: .01, value: .5 }), py = h('input', { type: 'range', min: 0, max: 1, step: .01, value: .5 }), cv = h('canvas', { width: 1280, height: 720, style: 'width:100%;border-radius:3px;display:none' }), prev = h('div', { class: 'card' });
  let img = null;
  const paint = () => {
    if (!img) return; const c = cv.getContext('2d'), z = +zoom.value, sw = Math.min(img.width, img.height * 16 / 9) / z, sh = sw * 9 / 16, sx = (img.width - sw) * px.value, sy = (img.height - sh) * py.value;
    c.drawImage(img, sx, sy, sw, sh, 0, 0, 1280, 720);
    if (filt.value !== 'o') { const d = c.getImageData(0, 0, 1280, 720), p = d.data, k = filt.value === 'ac' ? 1.6 : 1; for (let i = 0; i < p.length; i += 4) { let g = .299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * k + 128)); p[i] = p[i + 1] = p[i + 2] = g; } c.putImageData(d, 0, 0); }
    cv.style.display = 'block'; render();
  };
  const render = () => prev.replaceChildren(h('div', { class: 'kicker' }, sub.value), h('h2', {}, title.value || 'Titular de la nota'), h('p', { class: 'meta' }, 'Redacción Editorial · Vista previa'), h('p', {}, sum.value), img ? h('figure', { style: 'margin:0 0 12px' }, h('div', { class: 'meta' }, '[Imagen con el encuadre y filtro seleccionados]'), h('figcaption', { class: 'meta' }, cap.value)) : null, rich(body.value));
  file.onchange = () => { const f = file.files[0]; if (!f) return; if (!['image/jpeg', 'image/png'].includes(f.type) || f.size > 6e6) { file.value = ''; return toast('Formato no permitido (JPEG o PNG, máximo 6 MB).', true); } const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { img = i; URL.revokeObjectURL(u); paint(); }; i.src = u; };
  [zoom, px, py, filt].forEach(e => e.oninput = paint); [title, sum, body, cap, sub].forEach(e => e.addEventListener('input', render));
  const ins = (a, b = '') => { const s = body.selectionStart, e = body.selectionEnd; body.setRangeText(a + body.value.slice(s, e) + b, s, e, 'end'); body.focus(); render(); };
  const ai = (action, label) => h('button', { class: 'btn sage', onclick: guard(async () => { const src = action === 'titular' || action === 'resumen' ? body.value : (body.value || sum.value); const r = await api('/editor/assist', { method: 'POST', body: { action, text: src } }); if (action === 'titular') title.value = r.text.replace(/^["“]|["”]$/g, ''); else if (action === 'resumen') sum.value = r.text.replace(/\n/g, ' ').slice(0, 400); else body.value = r.text; render(); toast('Sugerencia aplicada. Revise el resultado antes de publicar.'); }) }, label);
  const tb = h('div', { class: 'row', style: 'margin-bottom:6px' }, ...[['Subtítulo', '## '], ['Cita', '> '], ['Lista', '- '], ['Tabla', '| Dato | Valor |\n|---|---|\n| ', ' | |'], ['[Confirmado]', '[Confirmado] '], ['[En Investigación]', '[En Investigación] ']].map(([l, a, b]) => h('button', { class: 'btn alt', onclick: () => ins(a, b) }, l)));
  render();
  mount(shell(h('h2', {}, 'Estudio de Redacción Editorial'), h('div', { class: 'split' }, h('div', { class: 'card' },
    h('label', {}, 'Sección'), sub, h('label', {}, 'Titular'), title, h('label', {}, 'Resumen'), sum, h('label', {}, 'Cuerpo'), tb, body,
    h('div', { class: 'row', style: 'margin:10px 0' }, ai('tono', 'Tono periodístico formal'), ai('titular', 'Titular ejecutivo'), ai('resumen', 'Resumen de 3 puntos'), ai('ortografia', 'Corregir ortografía')),
    h('label', {}, 'Fotografía (JPEG o PNG)'), file, cv, h('label', {}, 'Encuadre: acercamiento / horizontal / vertical'), zoom, px, py, h('label', {}, 'Filtro'), filt, h('label', {}, 'Pie de foto'), cap,
    h('button', { class: 'btn', onclick: guard(async () => { const r = await api('/news', { method: 'POST', body: { sub: sub.value, title: title.value, summary: sum.value, body: body.value, caption: cap.value, image: img ? cv.toDataURL('image/jpeg', .85) : null } }); toast('Nota publicada.'); location.hash = '#/n/' + r.id; }) }, 'Publicar nota')),
    h('div', {}, h('div', { class: 'meta' }, 'VISTA PREVIA EN TIEMPO REAL'), prev))));
}
async function panel() {
  if (me.role !== 'admin') return mount(shell(h('p', {}, 'Acceso restringido.')));
  const s = await api('/admin/state'), mode = (m, l, c) => h('button', { class: 'btn ' + c, disabled: s.mode === m, onclick: guard(async () => { await api('/admin/mode', { method: 'POST', body: { mode: m } }); meta.mode = m; toast('Modo actualizado.'); panel(); }) }, l);
  const mod = (p, a) => guard(async () => { await api('/admin/moderate', { method: 'POST', body: { threadId: p.threadId, replyId: p.replyId, action: a } }); panel(); });
  mount(shell(h('h2', {}, 'Panel de Contingencia'), h('div', { class: 'card' }, h('p', {}, 'Modo actual: ', h('b', {}, { normal: 'Normal', premod: 'Moderación previa', frozen: 'Foro congelado' }[s.mode])), h('div', { class: 'row' }, mode('premod', 'Activar moderación previa', 'danger'), mode('frozen', 'Congelar foro', 'danger'), mode('normal', 'Restablecer modo normal', 'sage'))),
    h('div', { class: 'card' }, h('h3', {}, `Pendientes de aprobación (${s.pending.length})`), ...s.pending.map(p => h('div', { style: 'border-top:1px solid var(--line);padding:10px 0' }, h('div', { class: 'meta' }, `${p.kind} · ${p.alias} · ${p.email}`), h('b', {}, p.title), h('p', {}, p.body), h('div', { class: 'row' }, h('button', { class: 'btn sage', onclick: mod(p, 'approve') }, 'Aprobar'), h('button', { class: 'btn danger', onclick: mod(p, 'reject') }, 'Rechazar'))))),
    h('div', { class: 'card' }, h('h3', {}, 'Registro de auditoría (cadena de hashes, últimos 60 eventos)'), ...s.audit.map(a => h('div', { class: 'mono', style: 'border-top:1px solid var(--line);padding:4px 0' }, `${a.t} · ${a.ev} · ${a.u || '-'} · ${a.ip} · ${a.h.slice(0, 12)}…`)))));
}
function legal() {
  const S = (t, ...p) => [h('h3', {}, t), ...p.map(x => h('p', {}, x))];
  const inApp = !!me;
  const body = h('div', { class: 'card prose', style: 'max-width:800px;margin:0 auto' },
    h('img', { src: LOGO, alt: 'Escudo institucional', style: 'height:80px;display:block;margin:0 auto 10px' }), h('h2', { style: 'text-align:center' }, 'Términos y Condiciones, Política de Privacidad y Aviso Legal'), h('p', { class: 'meta', style: 'text-align:center' }, SCHOOL),
    h('div', { class: 'notice safe' }, h('b', {}, 'Exención de responsabilidad. '), 'La administración de esta plataforma y la ', SCHOOL, ' actúan exclusivamente como intermediarios tecnológicos. No se hacen responsables, no avalan ni suscriben las opiniones, comentarios, publicaciones o rumores expresados por terceros en el foro comunitario. La responsabilidad civil y disciplinaria recae de manera exclusiva en el autor registrado de cada publicación.'),
    ...S('1. Objeto y aceptación', 'La plataforma ofrece información institucional, periodismo escolar y un foro comunitario. El registro o el acceso implican la aceptación íntegra de este documento, la cual se manifiesta mediante casilla de verificación obligatoria.'),
    ...S('2. Modalidades de acceso', 'El usuario registrado puede leer, publicar, comentar, votar y utilizar todas las funciones del asistente. El invitado accede en modo de solo lectura y no puede publicar, comentar ni votar.'),
    ...S('3. Conducta y contenido prohibido', 'Queda prohibido publicar datos personales de terceros (teléfonos, domicilios), enlaces externos no autorizados, amenazas, insultos, imputaciones sin sustento o contenido que vulnere la convivencia escolar. El sistema bloquea automáticamente publicaciones que presenten estas características. La administración podrá retirar contenido y suspender cuentas.'),
    ...S('4. Responsabilidad del autor y trazabilidad', 'Cada publicación queda vinculada a la cuenta de su autor en registros internos de auditoría, a los que solo accede el personal autorizado. El autor responde por el contenido que publica.'),
    ...S('5. Política de privacidad', 'Se recaban únicamente el correo electrónico, un alias generado automáticamente y los registros técnicos necesarios para la seguridad (dirección IP y eventos de acceso). Los datos se utilizan para autenticación, moderación y seguridad, no se comercializan y se tratan conforme a la normativa aplicable en materia de protección de datos personales. Las personas menores de edad deberán contar con el consentimiento de su madre, padre o tutor.'),
    ...S('6. Contenido generado por inteligencia artificial', 'Las respuestas del asistente se elaboran a partir del contenido publicado y pueden contener errores. No constituyen comunicados oficiales de la institución.'),
    ...S('7. Derechos y contacto', 'Las personas usuarias podrán solicitar el acceso, la rectificación o la eliminación de sus datos, así como la retirada de contenido, mediante la Dirección del plantel.'),
    h('p', { class: 'meta' }, 'Texto de carácter general; debe ser revisado y validado por la asesoría jurídica de la institución antes de su publicación.'));
  mount(inApp ? shell(body) : [h('div', { class: 'wrap', style: 'padding:24px 20px' }, h('a', { href: '#/' }, '← Volver al acceso'), body), footer()]);
}

/* ── Enrutador ── */
async function route0() {
  const r = location.hash || '#/';
  try {
    if (r === '#/legal') return legal();
    if (!me) return gate();
    let m;
    if (r === '#/' || r === '') return await home();
    if ((m = /^#\/n\/(\w+)$/.exec(r))) return await article(m[1]);
    if (r === '#/foro') return await forum();
    if (r === '#/foro/nuevo') return newThread();
    if ((m = /^#\/foro\/(\w+)$/.exec(r))) return await thread(m[1]);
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
