// ZauLink · aplicación del docente
// Datos en Supabase (cada docente ve solo lo suyo); correos enviados por /api/enviar.
(() => {
'use strict';

// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const app = $('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fechaLarga = (d = new Date()) => `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
const fechaInput = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d} de ${MESES[m - 1]} de ${y}`; };
const fechaCorta = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)} ${y}`; };
const diaRapido = k => { const d = new Date(); if (k === 'man') d.setDate(d.getDate() + 1); if (k === 'pas') d.setDate(d.getDate() + 2); if (k === 'lun') d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); };
const HRS = []; for (let m = 6 * 60; m <= 19 * 60; m += 15) HRS.push(String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
const HORAS = ['1ra','2da','3ra','4ta','5ta','6ta','7ma','8va'].map(h => h + ' hora clase');
const CAMPOS = { fecha_reunion: 'Fecha de la reunión', hora_reunion: 'Hora de la reunión', asignatura: 'Asignatura / módulo', horas: 'Horas de clase' };
const VARS = ['estudiante','representante','curso','fecha_emision','fecha_reunion','hora_reunion','asignatura','horas','lugar','institucion','firma'];
const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500); };
const correoOk = s => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(String(s || '').trim());
const genClave = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint32Array(10)); r.forEach(n => s += a[n % a.length]); return s; };

// ---------- WhatsApp ----------
const ANDROID = /Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android';
// En Android, un enlace «intent» sin paquete hace que el sistema muestre «Abrir con» si hay dos WhatsApp.
const waIntent = (tel, texto, paquete) => `intent://send?phone=${tel}&text=${encodeURIComponent(texto)}#Intent;scheme=whatsapp;${paquete ? 'package=' + paquete + ';' : ''}S.browser_fallback_url=${encodeURIComponent(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`)};end`;

// ---------- lectura de Excel ----------
const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
const cargarXLSX = () => window.XLSX ? Promise.resolve() : new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = XLSX_URL; sc.onload = ok; sc.onerror = () => mal(new Error('No se pudo cargar el lector de Excel. Revisa tu internet.')); document.head.appendChild(sc); });
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// Reconoce las columnas por su encabezado (en cualquier orden); si no hay encabezados usa Estudiante, Representante, Correo, Teléfono.
function leerNomina(filas) {
  let h = -1, map = null;
  for (let i = 0; i < Math.min(filas.length, 15); i++) {
    const m = {};
    (filas[i] || []).forEach((c, j) => {
      const t = norm(c); if (!t) return;
      if (m.tel == null && (/telefono|telf|whatsapp|movil/.test(t) || /^(numero de )?celular( del representante)?$/.test(t))) m.tel = j;
      else if (m.correo == null && /correo|e-?mail/.test(t)) m.correo = j;
      else if (m.est == null && /estudiante|alumno/.test(t)) m.est = j;
      else if (m.rep == null && /representante|padre|madre|apoderado/.test(t)) m.rep = j;
    });
    if (m.est != null) { h = i; map = m; break; }
  }
  if (!map) map = { est: 0, rep: 1, correo: 2, tel: 3 };
  const out = [];
  for (let i = h + 1; i < filas.length; i++) {
    const f = filas[i] || [], g = k => map[k] == null ? '' : String(f[map[k]] ?? '').trim();
    const nombre = g('est').replace(/\s+/g, ' ').toUpperCase();
    if (nombre.length < 3 || nombre === 'APELLIDO APELLIDO NOMBRE NOMBRE' || /^estudiante$/i.test(nombre)) continue;
    out.push({ nombre, representante: g('rep'), correo: g('correo'), telefono: g('tel') });
  }
  return { estudiantes: out, detectado: h >= 0 };
}

// ---------- estado ----------
let sb = null, sesion = null;
const D = { perfil: null, cursos: [], asignaturas: [], estudiantes: [], tipos: [], coms: [] };
const U = { waMenu: null, tab: 'panel', cursoId: null, estId: null, asig: '', ex: {}, enviados: {}, enviando: null, ver: null, ultimo: null, curEd: null, tipoEd: null, resCurso: null, armado: '', recuperar: false, admin: null };

const curso = id => D.cursos.find(c => c.id === id);
const tipo = id => D.tipos.find(t => t.id === id);
const estDe = cid => D.estudiantes.filter(e => e.curso_id === cid).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const alumno = () => D.estudiantes.find(e => e.id === U.estId && e.curso_id === U.cursoId);
const conteo = (estId, tipoId) => D.coms.filter(c => c.estudiante_id === estId && (!tipoId || c.tipo_id === tipoId)).length;
const licenciaOk = () => { const p = D.perfil; if (!p || !p.activo) return false; return !p.licencia_hasta || p.licencia_hasta >= iso(new Date()); };
const esAdmin = () => D.perfil?.rol === 'admin';

function telefono(raw) {
  if (!raw) return '';
  const cc = String(D.perfil?.pais || '593').replace(/\D/g, '');
  const d = String(raw).split(/[\/;,]/)[0].replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith(cc) && d.length >= cc.length + 8) return d;
  if (d.startsWith('0') && d.length === 10) return cc + d.slice(1);
  if (d.length === 9) return cc + d;
  return d.length >= 9 ? d : '';
}

function errorTxt(e) {
  const m = e?.message || String(e);
  if (/permission denied/i.test(m)) return 'Faltan permisos en la base de datos. Ejecuta el archivo supabase/permisos.sql en Supabase (SQL Editor).';
  if (e?.code === '42501' || /row-level security/i.test(m)) return 'Tu licencia no está activa. Comunícate con el administrador.';
  if (/Failed to execute 'fetch'|Invalid value|ISO-8859/i.test(m)) return 'La configuración de claves en Vercel tiene un error. Revisa SUPABASE_URL y SUPABASE_ANON_KEY.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return m;
}
async function q(promesa) {
  const { data, error } = await promesa;
  if (error) { toast(errorTxt(error)); throw error; }
  return data;
}
async function api(ruta, cuerpo) {
  const { data } = await sb.auth.getSession();
  const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token || '') }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}

// ---------- arranque ----------
async function iniciar() {
  try {
    const cfg = await fetch('/api/config').then(r => r.json());
    if (!cfg.url) throw new Error(cfg.error || 'Configuración incompleta');
    sb = supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  } catch (e) {
    app.innerHTML = `<div class="cargando"><p>No se pudo conectar con el servidor. ${esc(e.message)}</p></div>`;
    return;
  }
  sb.auth.onAuthStateChange((evento, s) => {
    if (evento === 'PASSWORD_RECOVERY') { U.recuperar = true; sesion = s; vLogin(); return; }
    const antes = sesion?.user?.id; sesion = s;
    if (!s) { if (!U.recuperar) vLogin(); return; }
    if (s.user.id !== antes && !U.recuperar) setTimeout(cargarTodo, 0);
  });
}

async function cargarTodo() {
  app.classList.remove('full');
  app.innerHTML = '<div class="cargando">Cargando tus datos…</div>';
  try {
    const uid = sesion.user.id;
    const [perfil, cursos, asignaturas, estudiantes, tipos, coms] = await Promise.all([
      q(sb.from('perfiles').select('*').eq('id', uid).single()),
      q(sb.from('cursos').select('*').order('orden').order('nombre')),
      q(sb.from('asignaturas').select('*').order('orden').order('nombre')),
      q(sb.from('estudiantes').select('*').order('nombre').limit(5000)),
      q(sb.from('tipos_comunicado').select('*').order('orden').order('creado')),
      q(sb.from('comunicados').select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').order('creado', { ascending: false }).limit(5000)),
    ]);
    Object.assign(D, { perfil, cursos, asignaturas, estudiantes, tipos, coms });
    U.cursoId = curso(U.cursoId) ? U.cursoId : cursos[0]?.id || null;
    U.curEd = curso(U.curEd) ? U.curEd : cursos[0]?.id || null;
    U.resCurso = curso(U.resCurso) ? U.resCurso : cursos[0]?.id || null;
    U.tipoEd = tipo(U.tipoEd) ? U.tipoEd : tipos[0]?.id || null;
    if (!D.asignaturas.some(a => a.nombre === U.asig)) U.asig = '';
    if (!cursos.length && U.tab === 'panel') U.tab = 'cursos';
    render();
  } catch (e) {
    app.innerHTML = `<div class="cargando"><div style="text-align:center"><p>${esc(errorTxt(e))}</p><button id="reintentar" class="pri">Reintentar</button> <button id="salir">Cerrar sesión</button></div></div>`;
  }
}

// ---------- inicio de sesión ----------
function vLogin() {
  $('cab').hidden = true;
  app.classList.add('full');
  if (U.recuperar) {
    app.innerHTML = `<div class="login"><div class="lado"><h1>Zau<span style="background:var(--ink);color:var(--mint);padding:0 8px;border-radius:8px">Link</span></h1><p>Crea tu nueva contraseña.</p></div>
    <form id="f-nueva"><h2>Nueva contraseña</h2>
     <label>Nueva contraseña (mínimo 8 caracteres)<input id="n-clave" type="password" autocomplete="new-password" minlength="8" required></label>
     <button class="pri">Guardar y entrar</button></form></div>`;
    return;
  }
  app.innerHTML = `<div class="login">
   <div class="lado"><h1>Zau<span style="background:var(--ink);color:var(--mint);padding:0 8px;border-radius:8px">Link</span></h1>
    <p>Comunicados, convocatorias y notificaciones a los representantes de tus estudiantes, por correo y WhatsApp, con un solo toque.</p></div>
   <form id="f-login"><h2>Iniciar sesión</h2>
    <label>Correo<input id="l-correo" type="email" autocomplete="username" required></label>
    <label>Contraseña<input id="l-clave" type="password" autocomplete="current-password" required></label>
    <button class="pri" id="l-entrar">Entrar</button>
    <button type="button" id="l-olvido" style="border:0">Olvidé mi contraseña</button>
    <p class="sample">¿Aún no tienes cuenta? Solicítala a tu proveedor de ZauLink.</p>
   </form></div>`;
}

// ---------- navegación ----------
const TABS = [['panel', 'Panel'], ['resumen', 'Resumen'], ['cursos', 'Cursos y estudiantes'], ['plantillas', 'Plantillas'], ['perfil', 'Mi perfil']];
function render() {
  $('cab').hidden = false;
  app.classList.remove('full');
  $('quien').textContent = (D.perfil.nombre || D.perfil.email || '') + (esAdmin() ? ' · administrador' : '');
  const tabs = esAdmin() ? [...TABS, ['admin', 'Docentes']] : TABS;
  $('nav').innerHTML = tabs.map(([k, l]) => `<button data-tab="${k}" aria-current="${U.tab === k}">${l}</button>`).join('') + '<button id="salir">Salir</button>';
  ({ panel: vPanel, resumen: vResumen, cursos: vCursos, plantillas: vPlantillas, perfil: vPerfil, admin: vAdmin }[U.tab] || vPanel)();
}
const avisoLicencia = () => licenciaOk() ? '' : `<div class="aviso mal"><span><b>Tu licencia no está activa${D.perfil.licencia_hasta ? ' (venció el ' + esc(fechaCorta(D.perfil.licencia_hasta)) + ')' : ''}.</b> Puedes ver tus datos, pero no enviar ni modificar. Comunícate con tu proveedor de ZauLink para renovarla.</span></div>`;

// ---------- PANEL ----------
const exDe = id => U.ex[id] || (U.ex[id] = { fecha_reunion: '', hora_reunion: '', horas: [] });
function valores(t) {
  const c = curso(U.cursoId), e = alumno(), x = exDe(t.id), p = D.perfil;
  return { estudiante: e?.nombre || '', representante: e?.representante || 'Representante legal', curso: c?.nombre || '', fecha_emision: fechaLarga(),
    fecha_reunion: fechaInput(x.fecha_reunion), hora_reunion: x.hora_reunion, asignatura: U.asig, horas: x.horas.join(', '),
    lugar: p.lugar || p.institucion, institucion: p.institucion, firma: p.firma || p.nombre, docente: p.nombre };
}
const llenar = (txt, v) => txt.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
function faltantes(t) {
  const x = exDe(t.id), f = [];
  (t.campos || []).forEach(k => {
    if (k === 'asignatura') { if (!U.asig) f.push('elige la asignatura arriba'); }
    else { const v = x[k]; if (!v || (Array.isArray(v) && !v.length)) f.push('elige ' + CAMPOS[k].toLowerCase()); }
  });
  return f;
}
function mensaje(t) {
  const e = alumno(), v = valores(t), asunto = llenar(t.asunto, v), cuerpo = llenar(t.cuerpo, v);
  const correo = correoOk(e?.correo) ? e.correo.trim() : '', tel = telefono(e?.telefono);
  return { asunto, cuerpo, correo, tel, h: hash((e?.id || '') + t.id + asunto + cuerpo),
    wa: tel ? (ANDROID ? waIntent(tel, cuerpo) : `https://wa.me/${tel}?text=${encodeURIComponent(cuerpo)}`) : '',
    waNormal: tel && ANDROID ? waIntent(tel, cuerpo, 'com.whatsapp') : '', waBusiness: tel && ANDROID ? waIntent(tel, cuerpo, 'com.whatsapp.w4b') : '' };
}

function fila(t, e) {
  const x = exDe(t.id), f = e ? faltantes(t) : [], M = e ? mensaje(t) : null, ok = e && !f.length && licenciaOk(), n = e ? conteo(e.id, t.id) : 0;
  const campos = (t.campos || []).filter(k => k !== 'asignatura').map(k => {
    if (k === 'fecha_reunion') return `<div class="fld"><label>Fecha<input type="date" data-t="${t.id}" data-k="fecha_reunion" value="${esc(x.fecha_reunion)}" min="${iso(new Date())}"></label><div class="quick">${[['hoy', 'Hoy'], ['man', 'Mañana'], ['pas', 'Pasado mañana'], ['lun', 'Próx. lunes']].map(([k, l]) => `<button data-dia="${k}" data-t="${t.id}" aria-pressed="${x.fecha_reunion === diaRapido(k)}">${l}</button>`).join('')}</div></div>`;
    if (k === 'hora_reunion') return `<div class="fld"><label>Hora<select data-t="${t.id}" data-k="hora_reunion"><option value="">Elige la hora</option>${HRS.map(h => `<option ${h === x.hora_reunion ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>`;
    if (k === 'horas') return `<div class="fld wide"><b>Horas de clase</b><div class="quick">${HORAS.map(h => `<button data-hora="${h}" data-t="${t.id}" aria-pressed="${x.horas.includes(h)}">${h.replace(' hora clase', '')}</button>`).join('')}</div></div>`;
    return '';
  }).join('');
  let nota = '';
  if (!e) nota = 'Elige un estudiante.';
  else if (f.length) nota = 'Falta: ' + f.join(', ') + '.';
  else if (!M.correo && !M.tel) nota = 'Este representante no tiene correo ni teléfono. Agrégalos en «Cursos y estudiantes».';
  else if (!M.correo) nota = 'Sin correo registrado: solo WhatsApp.';
  else if (!M.tel) nota = 'Sin teléfono registrado: solo correo.';
  const enviando = U.enviando === t.id, hecho = U.ultimo === t.id && e;
  return `<article class="acc ${hecho ? 'hecho' : ''}">
   <div class="acc-h"><h3>${esc(t.nombre)}</h3>${n ? `<span class="badge">${n} registrado${n > 1 ? 's' : ''}</span>` : ''}</div>
   ${campos ? `<div class="flds">${campos}</div>` : ''}
   <div class="acciones">
    <button class="pri" data-send="${t.id}" ${ok && M.correo && !enviando ? '' : 'disabled'}>${enviando ? 'Enviando…' : 'Enviar correo'}</button>
    ${ANDROID ? `<button class="btn wa" data-waelegir="${t.id}" ${ok && M.tel ? '' : 'disabled'}>WhatsApp</button>` : `<a class="btn wa" data-wa="${t.id}" href="${esc(ok && M.wa || '#')}" target="_blank" rel="noopener" aria-disabled="${!(ok && M.wa)}">WhatsApp</a>`}
    <button class="sm" data-ver="${t.id}">${U.ver === t.id ? 'Ocultar mensaje' : 'Ver mensaje'}</button>
   </div>
   ${U.waMenu === t.id && ok && M.tel ? `<div class="wamenu" role="dialog" aria-label="Elegir WhatsApp">
    <b>¿Cómo lo envías por WhatsApp?</b>
    <a class="btn wa" data-wa="${t.id}" data-modo="directo" href="${esc(M.wa)}">Abrir el chat del representante</a>
    <p class="sample" style="margin-top:-4px">Va directo al chat con el mensaje escrito. Si tu celular tiene WhatsApp clonado, puede preguntarte cuál usar.</p>
    ${navigator.share ? `<button class="btn wa" data-wacomp="${t.id}">Elegir WhatsApp (incluye el clonado)</button>
    <p class="sample" style="margin-top:-4px">Se abre el menú de tu celular con todos tus WhatsApp. Elige el que quieras y luego busca al representante: ${esc(alumno()?.representante || '')} (+${esc(M.tel)}).</p>` : ''}
    <label class="recordar"><input type="checkbox" id="wa-recordar"> Recordar mi elección en este celular</label>
    <button class="sm" data-wacerrar="1">Cancelar</button>
   </div>` : ''}
   ${hecho ? `<p class="okmsg">✓ ${esc(U.ultimoTxt || 'Listo.')}</p>` : ''}
   ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
   ${U.ver === t.id && e ? `<pre class="prev">${esc(M.asunto + '\n\n' + M.cuerpo)}</pre>` : ''}
  </article>`;
}

function vPanel() {
  const c = curso(U.cursoId), e = alumno();
  const correo = correoOk(e?.correo) ? e.correo.trim() : '', tel = telefono(e?.telefono);
  if (!D.cursos.length) { app.innerHTML = avisoLicencia() + `<div class="panel"><h2>Bienvenido a ZauLink</h2><p>Empieza creando tus cursos y cargando tu nómina en <b>Cursos y estudiantes</b>, y completa tus datos en <b>Mi perfil</b>.</p><button class="pri" data-tab="cursos" style="justify-self:start">Crear mis cursos</button></div>`; return; }
  app.innerHTML = avisoLicencia() + `<section class="reg">
  <div class="pick">
   <h2>Panel</h2>
   <div><b class="lbl">Curso / paralelo</b><div class="cursos">${D.cursos.map(x => `<button data-cursel="${x.id}" aria-pressed="${x.id === U.cursoId}">${esc(x.nombre)}</button>`).join('')}</div></div>
   <label>Estudiante<select id="p-est"><option value="">Elige un estudiante</option>${estDe(U.cursoId).map(x => { const n = conteo(x.id); return `<option value="${x.id}" ${x.id === U.estId ? 'selected' : ''}>${esc(x.nombre)}${n ? ` · ${n} novedad${n > 1 ? 'es' : ''}` : ''}</option>`; }).join('')}</select></label>
   <label>Asignatura / módulo<select id="p-asig"><option value="">${D.asignaturas.length ? 'Elige la asignatura' : 'Agrega asignaturas en «Cursos y estudiantes»'}</option>${D.asignaturas.map(a => `<option ${a.nombre === U.asig ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>
   <div class="contacto">${e ? `<span><b>Representante:</b> ${esc(e.representante || 'sin registrar')}</span><span><b>Correo:</b> ${esc(correo || 'sin registrar')}</span><span><b>WhatsApp:</b> ${esc(tel ? '+' + tel : 'sin registrar')}</span>` : '<span>Elige un estudiante para ver los datos de su representante.</span>'}</div>
   <p class="sample">Toca «Enviar correo» en el comunicado que corresponda; luego, si quieres, «WhatsApp» para enviar el mismo mensaje. Todo queda registrado en el Resumen.</p>
  </div>
  <div class="acts">${D.tipos.filter(t => t.activo !== false).map(t => fila(t, e)).join('') || '<p class="vacio">No tienes tipos de comunicado. Créalos en «Plantillas».</p>'}</div>
  </section>`;
}

async function enviarCorreo(t) {
  const e = alumno(), M = mensaje(t);
  if (U.enviados[M.h]) { toast('Este mismo comunicado ya se envió.'); return; }
  U.enviando = t.id; vPanel();
  try {
    const r = await api('/api/enviar', { estudiante_id: e.id, tipo_id: t.id, asunto: M.asunto, cuerpo: M.cuerpo });
    U.enviados[M.h] = 1;
    if (!r.repetido) D.coms.unshift({ id: 'tmp' + Date.now(), estudiante_id: e.id, curso_id: e.curso_id, tipo_id: t.id, tipo_nombre: t.nombre, canal: 'correo', destino: r.destino, creado: new Date().toISOString() });
    U.ultimo = t.id; U.ultimoTxt = r.repetido ? 'Ya se había enviado hace poco; no se repitió.' : `Correo enviado a ${r.destino}.` + (M.tel ? ' Toca WhatsApp para enviarlo también por ahí.' : '');
    toast(r.repetido ? 'Ya estaba enviado' : `Enviado · ${t.nombre}: ${conteo(e.id, t.id)} en total`);
  } catch (err) {
    toast(errorTxt(err));
  } finally {
    U.enviando = null; vPanel();
  }
}

function recordarWa(modo) { try { if ($('wa-recordar')?.checked) localStorage.setItem('zaulink-wa', modo); } catch {} }
// Menú de compartir del celular: muestra todos los WhatsApp instalados, también el clonado.
async function compartirWa(t) {
  const M = mensaje(t);
  try { await navigator.share({ text: M.cuerpo }); registrarWa(t); }
  catch (e) { if (e?.name !== 'AbortError') toast('Tu celular no permitió compartir. Usa «Abrir el chat del representante».'); vPanel(); }
}
async function registrarWa(t) {
  const e = alumno(), M = mensaje(t);
  if (U.enviados[M.h]) return; // ya contado por correo
  U.enviados[M.h] = 1;
  U.ultimo = t.id; U.ultimoTxt = 'WhatsApp abierto con el mensaje listo.';
  try {
    const fila = await q(sb.from('comunicados').insert({ estudiante_id: e.id, curso_id: e.curso_id, tipo_id: t.id, tipo_nombre: t.nombre, asunto: M.asunto, cuerpo: M.cuerpo, canal: 'whatsapp', destino: '+' + M.tel }).select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').single());
    D.coms.unshift(fila);
    toast(`Registrado · ${t.nombre}: ${conteo(e.id, t.id)} en total`);
  } catch { delete U.enviados[M.h]; }
  setTimeout(vPanel, 0);
}

// ---------- RESUMEN ----------
function vResumen() {
  const c = curso(U.resCurso);
  const ests = c ? estDe(c.id) : [];
  const rows = ests.map(e => { const tot = conteo(e.id); return `<tr><td>${esc(e.nombre)}</td>${D.tipos.map(t => { const n = conteo(e.id, t.id); return `<td class="n ${n >= 2 ? 'hi' : ''}">${n || ''}</td>`; }).join('')}<td class="n"><b>${tot || ''}</b></td></tr>`; }).join('');
  const nomE = id => { const e = D.estudiantes.find(x => x.id === id); return e ? e.nombre + ' · ' + (curso(e.curso_id)?.nombre || '') : '(estudiante eliminado)'; };
  const lista = D.coms.filter(h => !c || h.curso_id === c.id).slice(0, 80);
  const hist = lista.map(h => { const d = new Date(h.creado); return `<li><span>${esc(nomE(h.estudiante_id))}<br><small>${esc(tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado')} · ${h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo'} · ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</small></span><button class="sm" data-delh="${h.id}">Quitar</button></li>`; }).join('');
  const totCurso = D.coms.filter(h => !c || h.curso_id === c.id).length;
  app.innerHTML = avisoLicencia() + `<div class="two">
  <div class="panel side"><h2>Resumen</h2>
   <label>Curso / paralelo<select id="res-curso">${D.cursos.map(x => `<option value="${x.id}" ${x.id === U.resCurso ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
   <p style="margin:0;font-size:40px;font-family:'Space Grotesk';font-weight:700;line-height:1">${totCurso}</p>
   <p style="margin:0">comunicados registrados en este curso. En verde, los casos repetidos (2 o más del mismo tipo).</p></div>
  <div class="panel"><h2>Novedades por estudiante</h2>
   <div class="scroll"><table class="res"><thead><tr><th>Estudiante</th>${D.tipos.map(t => `<th>${esc(t.nombre)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows || `<tr><td colspan="${D.tipos.length + 2}" class="vacio">Sin estudiantes.</td></tr>`}</tbody></table></div>
   <h2 style="margin-top:12px">Historial reciente</h2>
   ${hist ? `<ul class="hist">${hist}</ul>` : '<p class="vacio">Todavía no hay comunicados registrados.</p>'}
  </div></div>`;
}

// ---------- CURSOS Y ESTUDIANTES ----------
// Agrega estudiantes nuevos y actualiza el contacto de los que ya existen en el curso (sin duplicar).
async function importar(lista) {
  const actuales = new Map(estDe(U.curEd).map(e => [norm(e.nombre), e]));
  const nuevos = [], cambios = [], vistos = new Set();
  for (const x of lista) {
    const k = norm(x.nombre); if (vistos.has(k)) continue; vistos.add(k);
    const e = actuales.get(k);
    if (!e) { nuevos.push({ curso_id: U.curEd, ...x }); continue; }
    const c = {}; ['representante', 'correo', 'telefono'].forEach(f => { if (x[f] && x[f] !== e[f]) c[f] = x[f]; });
    if (Object.keys(c).length) cambios.push([e, c]);
  }
  if (nuevos.length) { const r = await q(sb.from('estudiantes').insert(nuevos).select()); D.estudiantes.push(...r); }
  for (const [e, c] of cambios) { await q(sb.from('estudiantes').update(c).eq('id', e.id)); Object.assign(e, c); }
  toast(`${nuevos.length} estudiante${nuevos.length === 1 ? '' : 's'} nuevo${nuevos.length === 1 ? '' : 's'}` + (cambios.length ? ` · ${cambios.length} actualizado${cambios.length === 1 ? '' : 's'}` : '') + (!nuevos.length && !cambios.length ? ' (ya estaban todos)' : ''));
}
function vistaArchivo() {
  const A = U.archivo; if (!A) return '';
  const filas = A.hojas[A.hoja] || [], r = leerNomina(filas), ests = r.estudiantes;
  const cc = ests.filter(e => correoOk(e.correo)).length, ct = ests.filter(e => telefono(e.telefono)).length;
  return `<div class="panel" style="background:var(--card);border:0">
   <b>${esc(A.nombre)}</b>
   ${Object.keys(A.hojas).length > 1 ? `<label>Hoja del archivo<select id="c-hoja">${Object.keys(A.hojas).map(h => `<option ${h === A.hoja ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>` : ''}
   <p style="margin:0">Encontré <b>${ests.length} estudiantes</b> · ${cc} con correo · ${ct} con teléfono.${r.detectado ? '' : ' No encontré encabezados, así que usé el orden Estudiante, Representante, Correo, Teléfono.'}</p>
   ${ests.length ? `<p class="sample">${ests.slice(0, 4).map(e => esc(e.nombre)).join(' · ')}${ests.length > 4 ? ' …' : ''}</p>` : ''}
   <div class="row"><button class="pri" id="c-subir" ${ests.length ? '' : 'disabled'}>Importar a ${esc(curso(U.curEd)?.nombre || 'este curso')}</button><button id="c-cancelar">Cancelar</button></div>
  </div>`;
}
function vCursos() {
  const c = curso(U.curEd), ests = c ? estDe(c.id) : [];
  app.innerHTML = avisoLicencia() + `<div class="two">
  <div class="panel side"><h2>Cursos y paralelos</h2>
   ${D.cursos.map(x => `<button class="item" data-cur="${x.id}" aria-pressed="${x.id === U.curEd}"><span>${esc(x.nombre)}</span><span class="badge">${estDe(x.id).length}</span></button>`).join('')}
   <form id="f-curso" class="row"><label>Nuevo curso<input id="nuevo-curso" placeholder="Ej.: 2do Electrónica C"></label><button class="pri">Agregar</button></form>
   <h2 style="margin-top:12px">Asignaturas / módulos</h2>
   <div class="chipsel">${D.asignaturas.map(a => `<span>${esc(a.nombre)}<button data-delasig="${a.id}" aria-label="Quitar ${esc(a.nombre)}">✕</button></span>`).join('') || '<span class="vacio" style="border:0;padding:0">Aún no hay asignaturas.</span>'}</div>
   <form id="f-asig" class="row"><label>Nueva asignatura<input id="nueva-asig" placeholder="Ej.: Instalaciones eléctricas"></label><button class="pri">Agregar</button></form>
  </div>
  <div class="panel">${c ? `
   <div class="row"><label>Nombre del curso / paralelo<input id="c-nombre" value="${esc(c.nombre)}"></label><button id="c-guardar">Guardar nombre</button><button id="c-borrar">${U.armado === 'curso' ? '¿Seguro? Se borra con su nómina' : 'Eliminar curso'}</button></div>
   <h2>Nómina (${ests.length})</h2>
   <div class="scroll"><table class="stack"><thead><tr><th>Estudiante</th><th>Representante</th><th>Correo</th><th>Teléfono</th><th></th></tr></thead><tbody>
   ${ests.map(e => `<tr data-e="${e.id}"><td><input data-f="nombre" value="${esc(e.nombre)}" aria-label="Estudiante"></td><td><input data-f="representante" value="${esc(e.representante)}" aria-label="Representante"></td><td><input data-f="correo" type="email" value="${esc(e.correo)}" aria-label="Correo"></td><td><input data-f="telefono" value="${esc(e.telefono)}" aria-label="Teléfono"></td><td><button class="sm" data-dele="${e.id}">${U.armado === 'e' + e.id ? '¿Seguro?' : 'Quitar'}</button></td></tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Los cambios en la tabla se guardan solos al salir de cada casilla.</p>
   <button id="c-uno" style="justify-self:start">Agregar un estudiante</button>
   <h2 style="margin-top:12px">Subir archivo de Excel</h2>
   <p style="margin:0">Sube tu nómina en Excel (.xlsx, .xls), LibreOffice (.ods) o .csv. ZauLink reconoce las columnas <b>Estudiante, Representante, Correo y Teléfono</b> aunque estén en otro orden, y no duplica a los que ya están. <a href="/plantilla-nomina-zaulink.xlsx" download>Descargar plantilla de Excel</a></p>
   <input type="file" id="c-archivo" accept=".xlsx,.xls,.ods,.csv">
   ${vistaArchivo()}
   <h2 style="margin-top:12px">O copiar y pegar</h2>
   <p style="margin:0">Copia las columnas en este orden: <b>Estudiante · Representante · Correo · Teléfono</b> y pégalas aquí. Una fila por estudiante.</p>
   <textarea id="c-pegar" rows="6" placeholder="PEREZ LOPEZ ANA&#9;María López&#9;maria@correo.com&#9;0991234567"></textarea>
   <button class="pri" id="c-importar" style="justify-self:start">Agregar a la nómina</button>` : '<h2>Crea tu primer curso</h2><p>Escribe el nombre del curso o paralelo a la izquierda (por ejemplo, «1ro Electrónica A») y toca Agregar.</p>'}
  </div></div>`;
}

// ---------- PLANTILLAS ----------
function vPlantillas() {
  const t = tipo(U.tipoEd);
  app.innerHTML = avisoLicencia() + `<div class="two">
  <div class="panel side"><h2>Tipos de comunicado</h2>
   ${D.tipos.map(x => `<button class="item" data-ted="${x.id}" aria-pressed="${x.id === U.tipoEd}">${esc(x.nombre)}</button>`).join('')}
   <button class="pri" id="t-nuevo">Nuevo tipo</button>
   <button id="t-reset">${U.armado === 'reset' ? '¿Seguro? Se reemplazan todas' : 'Restaurar plantillas originales'}</button>
  </div>
  <div class="panel">${t ? `
   <div class="row"><label>Nombre<input id="t-nombre" value="${esc(t.nombre)}"></label><button id="t-borrar">${U.armado === 'tipo' ? '¿Seguro? Toca otra vez' : 'Eliminar'}</button></div>
   <label>Asunto<input id="t-asunto" value="${esc(t.asunto)}"></label>
   <label>Mensaje<textarea id="t-cuerpo" rows="16">${esc(t.cuerpo)}</textarea></label>
   <div><b style="font-size:14px">Insertar dato en el mensaje (se coloca donde está el cursor)</b><div class="vars">${VARS.map(v => `<button data-var="${v}">{${v}}</button>`).join('')}</div></div>
   <div><b style="font-size:14px">Datos que se piden antes de enviar</b><div class="checks">${Object.entries(CAMPOS).map(([k, l]) => `<label><input type="checkbox" data-campo="${k}" ${t.campos.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
   <button class="pri" id="t-guardar" style="justify-self:start">Guardar cambios</button>` : '<p class="vacio">Crea un tipo de comunicado.</p>'}
  </div></div>`;
}

// ---------- PERFIL ----------
function vPerfil() {
  const p = D.perfil;
  app.innerHTML = avisoLicencia() + `<div class="two">
  <div class="panel side"><h2>Mi perfil</h2>
   <p style="margin:0">Estos datos aparecen en tus comunicados: tu nombre como remitente, tu firma, la institución y el lugar de las reuniones.</p>
   <p style="margin:0"><b>Cuenta:</b> ${esc(p.email || '')}<br><b>Licencia:</b> ${licenciaOk() ? (p.licencia_hasta ? 'vigente hasta el ' + esc(fechaCorta(p.licencia_hasta)) : 'vigente') : 'no activa'}</p>
  </div>
  <form class="panel" id="f-perfil">
   <label>Nombre del docente (así lo verá el representante como remitente)<input id="pf-nombre" value="${esc(p.nombre)}"></label>
   <label>Firma (aparece al final de cada mensaje)<textarea id="pf-firma" rows="3" placeholder="MSc. Nombre Apellido&#10;Docente">${esc(p.firma)}</textarea></label>
   <label>Institución<input id="pf-institucion" value="${esc(p.institucion)}" placeholder="UNIDAD EDUCATIVA …"></label>
   <label>Lugar de las reuniones<input id="pf-lugar" value="${esc(p.lugar)}"></label>
   <label>Correo donde recibes las respuestas de los representantes<input id="pf-correo_respuesta" type="email" value="${esc(p.correo_respuesta)}"></label>
   <label>Código de país para WhatsApp<input id="pf-pais" inputmode="numeric" value="${esc(p.pais)}"></label>
   <button class="pri" style="justify-self:start">Guardar perfil</button>
  </form>
  <div></div>
  ${ANDROID ? `<div class="panel"><h2>WhatsApp en este celular</h2><p style="margin:0">${(() => { let f = ''; try { f = localStorage.getItem('zaulink-wa') || ''; } catch {} return f ? (f === 'compartir' ? 'Se abre siempre el <b>menú para elegir WhatsApp</b> (incluye el clonado).' : 'Se abre siempre <b>directo el chat</b> del representante.') : 'Cada vez te pregunta cómo enviar por WhatsApp.'; })()}</p><button id="wa-olvidar" style="justify-self:start">Volver a preguntar cada vez</button></div>` : ''}
  <form class="panel" id="f-clave">
   <h2>Cambiar contraseña</h2>
   <label>Nueva contraseña (mínimo 8 caracteres)<input id="pf-clave" type="password" autocomplete="new-password" minlength="8"></label>
   <button style="justify-self:start">Cambiar contraseña</button>
  </form></div>`;
}

// ---------- ADMIN ----------
async function vAdmin() {
  if (!esAdmin()) { U.tab = 'panel'; return render(); }
  if (!U.admin) {
    app.innerHTML = '<div class="cargando">Cargando docentes…</div>';
    try { U.admin = (await api('/api/admin', { accion: 'listar' })).docentes; } catch (e) { app.innerHTML = `<div class="panel"><p class="nota">${esc(e.message)}</p></div>`; return; }
    if (U.tab !== 'admin') return;
  }
  const hoy = iso(new Date()), en1 = new Date(); en1.setFullYear(en1.getFullYear() + 1);
  const vig = d => d.activo && (!d.licencia_hasta || d.licencia_hasta >= hoy);
  app.innerHTML = `<div class="two">
  <form class="panel side" id="f-docente"><h2>Nuevo docente</h2>
   <label>Nombre<input id="a-nombre" required></label>
   <label>Correo (será su usuario)<input id="a-email" type="email" required></label>
   <label>Contraseña temporal<input id="a-clave" value="${genClave()}" required minlength="8"></label>
   <label>Licencia hasta<input id="a-hasta" type="date" value="${iso(en1)}"></label>
   <label>Plan<input id="a-plan" value="basico"></label>
   <button class="pri">Crear cuenta</button>
   <p class="sample">Entrégale al docente su correo y la contraseña temporal; podrá cambiarla en «Mi perfil».</p>
  </form>
  <div class="panel"><h2>Docentes (${U.admin.length})</h2>
   <p style="margin:0">${U.admin.filter(vig).length} con licencia vigente · ${U.admin.reduce((s, d) => s + d.comunicados30, 0)} comunicados en los últimos 30 días.</p>
   <div class="scroll"><table class="stack"><thead><tr><th>Docente</th><th>Estado</th><th>Licencia hasta</th><th>Activo</th><th>Estudiantes</th><th>Comunicados 30 días</th><th></th></tr></thead><tbody>
   ${U.admin.map(d => `<tr data-doc="${d.id}"><td><b>${esc(d.nombre || '(sin nombre)')}</b><br><small>${esc(d.email)}${d.rol === 'admin' ? ' · admin' : ''}</small></td>
    <td><span class="estado ${vig(d) ? 'si' : 'no'}">${vig(d) ? 'Vigente' : 'Inactiva'}</span></td>
    <td><input type="date" data-adm="licencia_hasta" value="${esc(d.licencia_hasta || '')}" aria-label="Licencia hasta"></td>
    <td><input type="checkbox" data-adm="activo" ${d.activo ? 'checked' : ''} aria-label="Activo"></td>
    <td class="n">${d.estudiantes}</td><td class="n">${d.comunicados30}</td>
    <td><button class="sm" data-clave="${d.id}">Nueva contraseña</button></td></tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Los cambios de licencia y estado se guardan solos. Deja la fecha vacía para una licencia sin vencimiento.</p>
   ${U.claveNueva ? `<p class="okmsg">Nueva contraseña de ${esc(U.claveNueva.email)}: <span style="font-family:ui-monospace,monospace;user-select:all">${esc(U.claveNueva.clave)}</span></p>` : ''}
  </div></div>`;
}

// ---------- eventos ----------
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  const armados = ['c-borrar', 't-borrar', 't-reset'];
  if (U.armado && !armados.includes(b.id) && !d.dele) U.armado = '';
  if (b.id === 'salir') { await sb?.auth.signOut(); Object.assign(U, { estId: null, ex: {}, enviados: {}, ultimo: null, admin: null, tab: 'panel' }); vLogin(); return; }
  if (b.id === 'reintentar') { cargarTodo(); return; }
  if (d.tab) { U.tab = d.tab; U.claveNueva = null; if (d.tab === 'admin') U.admin = null; render(); scrollTo(0, 0); return; }

  // Panel
  if (d.cursel) { U.cursoId = d.cursel; U.estId = null; U.ultimo = null; vPanel(); return; }
  if (d.send) { enviarCorreo(tipo(d.send)); return; }
  if (d.waelegir) {
    let fijo = ''; try { fijo = localStorage.getItem('zaulink-wa') || ''; } catch {}
    if (fijo === 'compartir' && navigator.share) { compartirWa(tipo(d.waelegir)); return; }
    if (fijo) { const t = tipo(d.waelegir), M = mensaje(t); registrarWa(t); location.href = M.wa; return; }
    U.waMenu = d.waelegir; vPanel(); return;
  }
  if (d.wacerrar) { U.waMenu = null; vPanel(); return; }
  if (d.wacomp) { recordarWa('compartir'); U.waMenu = null; compartirWa(tipo(d.wacomp)); return; }
  if (d.wa && d.modo) { recordarWa(d.modo); U.waMenu = null; }
  if (d.wa) { if (b.getAttribute('aria-disabled') === 'true') { ev.preventDefault(); return; } registrarWa(tipo(d.wa)); return; }
  if (d.ver) { U.ver = U.ver === d.ver ? null : d.ver; vPanel(); return; }
  if (d.dia && d.t) { exDe(d.t).fecha_reunion = diaRapido(d.dia); vPanel(); return; }
  if (d.hora && d.t) { const x = exDe(d.t); x.horas = HORAS.filter(h => h === d.hora ? !x.horas.includes(h) : x.horas.includes(h)); vPanel(); return; }

  // Resumen
  if (d.delh) {
    if (!d.delh.startsWith('tmp')) await q(sb.from('comunicados').delete().eq('id', d.delh));
    D.coms = D.coms.filter(h => h.id !== d.delh); vResumen(); return;
  }

  // Cursos
  if (d.cur) { U.curEd = d.cur; vCursos(); return; }
  if (b.id === 'c-guardar') { const n = $('c-nombre').value.trim(); if (!n) return; await q(sb.from('cursos').update({ nombre: n }).eq('id', U.curEd)); curso(U.curEd).nombre = n; toast('Nombre guardado'); vCursos(); return; }
  if (b.id === 'c-borrar') {
    if (U.armado !== 'curso') { U.armado = 'curso'; vCursos(); return; }
    await q(sb.from('cursos').delete().eq('id', U.curEd));
    D.estudiantes = D.estudiantes.filter(e => e.curso_id !== U.curEd); D.cursos = D.cursos.filter(c => c.id !== U.curEd);
    U.armado = ''; U.curEd = D.cursos[0]?.id || null; if (!curso(U.cursoId)) { U.cursoId = D.cursos[0]?.id || null; U.estId = null; }
    toast('Curso eliminado'); vCursos(); return;
  }
  if (d.dele) {
    if (U.armado !== 'e' + d.dele) { U.armado = 'e' + d.dele; vCursos(); return; }
    await q(sb.from('estudiantes').delete().eq('id', d.dele));
    D.estudiantes = D.estudiantes.filter(e => e.id !== d.dele); if (U.estId === d.dele) U.estId = null; U.armado = ''; vCursos(); return;
  }
  if (b.id === 'c-uno') {
    const e = await q(sb.from('estudiantes').insert({ curso_id: U.curEd, nombre: 'NUEVO ESTUDIANTE' }).select().single());
    D.estudiantes.push(e); vCursos(); const ins = app.querySelector(`tr[data-e="${e.id}"] input`); ins?.focus(); ins?.select(); return;
  }
  if (b.id === 'c-importar') {
    const filas = $('c-pegar').value.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(l.includes('\t') ? '\t' : (l.includes(';') ? ';' : ',')));
    const r = leerNomina(filas);
    if (!r.estudiantes.length) { toast('No encontré filas para importar'); return; }
    b.disabled = true;
    try { await importar(r.estudiantes); vCursos(); } catch { b.disabled = false; }
    return;
  }
  if (b.id === 'c-subir') {
    b.disabled = true;
    try { await importar(leerNomina(U.archivo.hojas[U.archivo.hoja]).estudiantes); U.archivo = null; vCursos(); } catch { b.disabled = false; }
    return;
  }
  if (b.id === 'c-cancelar') { U.archivo = null; vCursos(); return; }
  if (d.delasig) { await q(sb.from('asignaturas').delete().eq('id', d.delasig)); D.asignaturas = D.asignaturas.filter(a => a.id !== d.delasig); vCursos(); return; }

  // Plantillas
  if (d.ted) { U.tipoEd = d.ted; vPlantillas(); return; }
  if (b.id === 't-nuevo') {
    const t = await q(sb.from('tipos_comunicado').insert({ nombre: 'Nuevo comunicado', asunto: 'Comunicado - {estudiante} ({curso})', cuerpo: 'Estimado/a {representante}:\n\nReciba un cordial saludo.\n\n\n\nAtentamente,\n{firma}', campos: [], orden: D.tipos.length + 1 }).select().single());
    D.tipos.push(t); U.tipoEd = t.id; vPlantillas(); $('t-nombre').select(); return;
  }
  if (b.id === 't-guardar') {
    const t = tipo(U.tipoEd);
    const cambios = { nombre: $('t-nombre').value.trim() || 'Sin nombre', asunto: $('t-asunto').value, cuerpo: $('t-cuerpo').value, campos: [...app.querySelectorAll('[data-campo]')].filter(x => x.checked).map(x => x.dataset.campo) };
    await q(sb.from('tipos_comunicado').update(cambios).eq('id', t.id)); Object.assign(t, cambios); toast('Plantilla guardada'); vPlantillas(); return;
  }
  if (b.id === 't-borrar') {
    if (U.armado !== 'tipo') { U.armado = 'tipo'; vPlantillas(); return; }
    await q(sb.from('tipos_comunicado').delete().eq('id', U.tipoEd)); D.tipos = D.tipos.filter(t => t.id !== U.tipoEd); U.armado = ''; U.tipoEd = D.tipos[0]?.id; vPlantillas(); return;
  }
  if (b.id === 't-reset') {
    if (U.armado !== 'reset') { U.armado = 'reset'; vPlantillas(); return; }
    await q(sb.rpc('restaurar_plantillas')); D.tipos = await q(sb.from('tipos_comunicado').select('*').order('orden')); U.armado = ''; U.tipoEd = D.tipos[0]?.id; toast('Plantillas restauradas'); vPlantillas(); return;
  }
  if (d.var) { const ta = $('t-cuerpo'), ins = `{${d.var}}`, s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + ins + ta.value.slice(ta.selectionEnd ?? s); ta.focus(); ta.selectionStart = ta.selectionEnd = s + ins.length; return; }

  if (b.id === 'wa-olvidar') { try { localStorage.removeItem('zaulink-wa'); } catch {} toast('Listo: te preguntará cada vez'); vPerfil(); return; }

  // Admin
  if (d.clave) {
    const doc = U.admin.find(x => x.id === d.clave), clave = genClave();
    try { await api('/api/admin', { accion: 'clave', id: d.clave, password: clave }); U.claveNueva = { email: doc.email, clave }; vAdmin(); } catch (e) { toast(e.message); }
    return;
  }

  // Login
  if (b.id === 'l-olvido') {
    const correo = $('l-correo').value.trim();
    if (!correoOk(correo)) { toast('Escribe primero tu correo'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: location.origin });
    toast(error ? errorTxt(error) : 'Te enviamos un correo para crear una nueva contraseña.');
  }
});

document.addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target, btn = f.querySelector('button:not([type=button])');
  if (btn) btn.disabled = true;
  try {
    if (f.id === 'f-login') {
      const { error } = await sb.auth.signInWithPassword({ email: $('l-correo').value.trim(), password: $('l-clave').value });
      if (error) toast(/Invalid login/i.test(error.message) ? 'Correo o contraseña incorrectos' : /Email not confirmed/i.test(error.message) ? 'Ese usuario no está confirmado. En Supabase márcalo como confirmado.' : 'No se pudo iniciar sesión: ' + errorTxt(error));
    }
    if (f.id === 'f-nueva') {
      const { error } = await sb.auth.updateUser({ password: $('n-clave').value });
      if (error) toast(errorTxt(error)); else { U.recuperar = false; toast('Contraseña actualizada'); cargarTodo(); }
    }
    if (f.id === 'f-curso') {
      const n = $('nuevo-curso').value.trim(); if (!n) return;
      const c = await q(sb.from('cursos').insert({ nombre: n, orden: D.cursos.length + 1 }).select().single());
      D.cursos.push(c); U.curEd = c.id; if (!U.cursoId) U.cursoId = c.id; if (!U.resCurso) U.resCurso = c.id; vCursos();
    }
    if (f.id === 'f-asig') {
      const n = $('nueva-asig').value.trim(); if (!n) return;
      const a = await q(sb.from('asignaturas').insert({ nombre: n, orden: D.asignaturas.length + 1 }).select().single());
      D.asignaturas.push(a); vCursos(); $('nueva-asig').focus();
    }
    if (f.id === 'f-perfil') {
      const cambios = {}; ['nombre', 'firma', 'institucion', 'lugar', 'correo_respuesta', 'pais'].forEach(k => cambios[k] = $('pf-' + k).value.trim());
      await q(sb.from('perfiles').update(cambios).eq('id', D.perfil.id)); Object.assign(D.perfil, cambios); toast('Perfil guardado'); render();
    }
    if (f.id === 'f-clave') {
      const c = $('pf-clave').value; if (c.length < 8) { toast('Mínimo 8 caracteres'); return; }
      const { error } = await sb.auth.updateUser({ password: c }); toast(error ? errorTxt(error) : 'Contraseña cambiada'); $('pf-clave').value = '';
    }
    if (f.id === 'f-docente') {
      await api('/api/admin', { accion: 'crear', nombre: $('a-nombre').value.trim(), email: $('a-email').value.trim(), password: $('a-clave').value, licencia_hasta: $('a-hasta').value, plan: $('a-plan').value.trim() });
      U.claveNueva = { email: $('a-email').value.trim(), clave: $('a-clave').value }; U.admin = null; toast('Docente creado'); await vAdmin();
    }
  } catch (e) { if (e?.message && !e.code) toast(errorTxt(e)); }
  finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
});

document.addEventListener('change', async ev => {
  const el = ev.target, id = el.id;
  if (id === 'p-est') { U.estId = el.value || null; U.ultimo = null; U.ver = null; vPanel(); return; }
  if (id === 'p-asig') { U.asig = el.value; vPanel(); return; }
  if (el.dataset.k && el.dataset.t) { exDe(el.dataset.t)[el.dataset.k] = el.value; vPanel(); return; }
  if (id === 'res-curso') { U.resCurso = el.value; vResumen(); return; }
  if (id === 'c-hoja') { U.archivo.hoja = el.value; vCursos(); return; }
  if (id === 'c-archivo' && el.files[0]) {
    const f = el.files[0];
    try {
      await cargarXLSX();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const hojas = {}; wb.SheetNames.forEach(n => hojas[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }));
      const nc = norm(curso(U.curEd)?.nombre || '');
      const hoja = wb.SheetNames.find(n => nc && norm(n).includes(nc)) || wb.SheetNames.find(n => { const r = leerNomina(hojas[n]); return r.detectado && r.estudiantes.length; }) || wb.SheetNames.find(n => leerNomina(hojas[n]).estudiantes.length) || wb.SheetNames[0];
      U.archivo = { nombre: f.name, hojas, hoja }; vCursos();
    } catch (e) { toast(e.message || 'No pude leer ese archivo'); }
    return;
  }
  if (el.dataset.f) {
    const eid = el.closest('tr').dataset.e, campo = el.dataset.f, val = el.value.trim();
    const e = D.estudiantes.find(x => x.id === eid); if (!e || e[campo] === val) return;
    try { await q(sb.from('estudiantes').update({ [campo]: val }).eq('id', eid)); e[campo] = val; el.style.borderColor = '#1fbf6b'; setTimeout(() => el.style.borderColor = '', 900); } catch { el.value = e[campo]; }
    return;
  }
  if (el.dataset.adm) {
    const did = el.closest('tr').dataset.doc, campo = el.dataset.adm, val = el.type === 'checkbox' ? el.checked : (el.value || null);
    try { await api('/api/admin', { accion: 'actualizar', id: did, [campo]: val }); Object.assign(U.admin.find(x => x.id === did), { [campo]: val }); toast('Guardado'); vAdmin(); } catch (e) { toast(e.message); }
  }
});

document.addEventListener('click', ev => { const el = ev.target; if (el.matches?.('input[type=date]')) { try { el.showPicker(); } catch {} } });

iniciar();
})();
