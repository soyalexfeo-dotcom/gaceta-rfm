'use strict';
/* Panel administrativo. Usa utilidades globales definidas en app.js (h, api, guard, toast, fmt, shell, mount, me, meta). */
let adminTab = 'contingencia';
const ADM_TABS = [['contingencia', 'Contingencia'], ['moderacion', 'Moderación'], ['reportes', 'Reportes'], ['usuarios', 'Usuarios'], ['auditoria', 'Auditoría']];

async function panel() {
  if (me.role !== 'admin') return mount(shell(h('p', {}, 'Acceso restringido.')));
  const body = h('div');
  const tabs = h('div', { class: 'subtabs' }, ...ADM_TABS.map(([k, l]) => h('button', { class: adminTab === k ? 'on' : '', onclick: () => { adminTab = k; panel(); } }, l)));
  mount(shell(h('h2', {}, 'Panel Administrativo'), tabs, body));
  try { await ({ contingencia: tabContingencia, moderacion: tabModeracion, reportes: tabReportes, usuarios: tabUsuarios, auditoria: tabAuditoria }[adminTab])(body); } catch (e) { toast(e.message, true); }
}

async function tabContingencia(box) {
  const s = await api('/admin/state');
  const mode = (m, l, c) => h('button', { class: 'btn ' + c, disabled: s.mode === m, onclick: guard(async () => { await api('/admin/mode', { method: 'POST', body: { mode: m } }); meta.mode = m; toast('Modo actualizado.'); panel(); }) }, l);
  box.append(h('div', { class: 'card' }, h('h3', {}, 'Botón de contingencia'), h('p', {}, 'Modo actual: ', h('b', {}, { normal: 'Normal', premod: 'Moderación previa', frozen: 'Foro congelado' }[s.mode])),
    h('p', { class: 'meta' }, 'La moderación previa retiene toda publicación hasta su aprobación. El congelamiento suspende cualquier publicación, comentario o voto de encuesta, y conserva la lectura.'),
    h('div', { class: 'row' }, mode('premod', 'Activar moderación previa', 'danger'), mode('frozen', 'Congelar foro', 'danger'), mode('normal', 'Restablecer modo normal', 'sage'))));
}

async function tabModeracion(box) {
  const s = await api('/admin/state');
  const mod = (p, a) => guard(async () => { await api('/admin/moderate', { method: 'POST', body: { threadId: p.threadId, replyId: p.replyId, action: a } }); panel(); });
  box.append(h('div', { class: 'card' }, h('h3', {}, `Pendientes de aprobación (${s.pending.length})`), ...(s.pending.length ? s.pending.map(p => h('div', { style: 'border-top:1px solid var(--line);padding:10px 0' }, h('div', { class: 'meta' }, `${p.kind} · ${p.alias} · ${p.email}`), h('b', {}, p.title), h('p', {}, p.body), h('div', { class: 'row' }, h('button', { class: 'btn sage', onclick: mod(p, 'approve') }, 'Aprobar'), h('button', { class: 'btn danger', onclick: mod(p, 'reject') }, 'Rechazar')))) : [h('p', { class: 'meta' }, 'No existen publicaciones pendientes.')])));
}

async function tabReportes(box) {
  const list = await api('/admin/reports'); let flt = '';
  const out = h('div'), sel = h('select', { style: 'width:auto', onchange: e => { flt = e.target.value; draw(); } }, h('option', { value: '' }, 'Todos los estados'), ...meta.rstatus.map(x => h('option', { value: x }, x)));
  const draw = () => out.replaceChildren(...list.filter(r => !flt || r.status === flt).map(r => {
    const st = h('select', {}, ...meta.rstatus.map(x => h('option', { value: x, selected: x === r.status }, x))), note = h('input', { value: r.note || '', placeholder: 'Nota de resolución (visible para quien reportó)', maxlength: 300 }), rm = h('input', { type: 'checkbox', style: 'width:auto;margin-right:6px' });
    return h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { class: 'kicker' }, r.reason), h('span', { class: 'pill ' + (r.status === 'Resuelto' ? 'good' : r.status === 'Recibido' ? 'bad' : '') }, r.status)),
      h('p', { class: 'meta' }, `${fmt(r.at)} · `, h('a', { href: '#/foro/' + r.threadId }, 'Ver hilo')), h('div', { class: 'quote' }, r.snapshot), r.detail ? h('p', {}, 'Detalle: ' + r.detail) : null,
      h('div', { class: 'row' }, st, note), h('label', { style: 'display:flex;font-weight:400;margin:8px 0' }, rm, 'Retirar la publicación reportada'),
      h('button', { class: 'btn sm', onclick: guard(async () => { await api('/admin/reports/' + r.id, { method: 'POST', body: { status: st.value, note: note.value, removeContent: rm.checked } }); toast('Reporte actualizado.'); panel(); }) }, 'Guardar'));
  }));
  draw(); box.append(h('div', { class: 'row', style: 'margin-bottom:12px' }, h('b', {}, `Reportes (${list.length})`), sel), list.length ? out : h('p', { class: 'meta' }, 'No se han recibido reportes.'));
}

async function tabUsuarios(box) {
  const users = await api('/admin/users'), out = h('div');
  const draw = () => out.replaceChildren(h('div', { class: 'card', style: 'overflow:auto' }, h('table', { class: 'tbl' },
    h('thead', {}, h('tr', {}, ...['Correo', 'Alias', 'Alta', 'Estado', 'Hilos / comentarios', 'Acciones'].map(t => h('th', {}, t)))),
    h('tbody', {}, ...(users.length ? users.flatMap(u => { const x = h('div'); return [h('tr', {}, h('td', {}, u.email), h('td', {}, u.alias), h('td', {}, fmt(u.at)), h('td', {}, h('span', { class: 'pill ' + (u.status === 'suspended' ? 'bad' : 'good') }, u.status === 'suspended' ? 'Suspendida' : 'Activa')), h('td', {}, `${u.threads} / ${u.replies}`),
      h('td', {}, h('div', { class: 'row tight' },
        h('button', { class: 'btn alt sm', onclick: guard(async () => { if (x.childNodes.length) return x.replaceChildren(); const hs = await api(`/admin/users/${u.id}/history`); x.replaceChildren(h('div', { style: 'margin-top:8px' }, ...(hs.length ? hs.map(i => h('div', { class: 'quote' }, `${i.kind} · ${fmt(i.at)}${i.approved ? '' : ' · pendiente'} · ${i.title}: ${i.body.slice(0, 160)}`)) : [h('span', { class: 'meta' }, 'Sin publicaciones.')]))); }) }, 'Historial'),
        h('button', { class: 'btn sm ' + (u.status === 'suspended' ? 'sage' : 'danger'), onclick: guard(async () => { await api(`/admin/users/${u.id}/status`, { method: 'POST', body: { status: u.status === 'suspended' ? 'active' : 'suspended' } }); toast('Estado de la cuenta actualizado.'); panel(); }) }, u.status === 'suspended' ? 'Reactivar' : 'Suspender'),
        h('button', { class: 'btn alt sm', onclick: () => { if (x.dataset.del) { x.dataset.del = ''; return x.replaceChildren(); } x.dataset.del = '1'; const del = purge => guard(async () => { await api(`/admin/users/${u.id}/delete`, { method: 'POST', body: { purge } }); toast('Cuenta eliminada.'); panel(); }); x.replaceChildren(h('div', { class: 'notice', style: 'margin-top:8px' }, 'Esta acción es definitiva. ', h('div', { class: 'row tight', style: 'margin-top:8px' }, h('button', { class: 'btn danger sm', onclick: del(false) }, 'Eliminar cuenta y anonimizar publicaciones'), h('button', { class: 'btn danger sm', onclick: del(true) }, 'Eliminar cuenta y publicaciones'), h('button', { class: 'btn alt sm', onclick: () => { x.dataset.del = ''; x.replaceChildren(); } }, 'Cancelar')))); } }, 'Eliminar')), x))]; }) : [h('tr', {}, h('td', { colspan: 6 }, 'No existen cuentas registradas.'))])))));
  draw(); box.append(h('p', { class: 'meta' }, 'Las cuentas suspendidas pierden su sesión de inmediato y no pueden iniciar una nueva.'), out);
}

async function tabAuditoria(box) {
  const s = await api('/admin/state');
  box.append(h('div', { class: 'card' }, h('h3', {}, 'Registro de auditoría (cadena de hashes; últimos 60 eventos)'), ...s.audit.map(a => h('div', { class: 'mono', style: 'border-top:1px solid var(--line);padding:4px 0' }, `${a.t} · ${a.ev} · ${a.u || '-'} · ${a.ip} · ${a.h.slice(0, 12)}…`))));
}
