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
const VARS = ['estudiante','representante','curso','fecha_emision','fecha_reunion','hora_reunion','asignatura','horas','lugar','institucion','firma','promedio','trimestre','umbral','notas'];
// Datos que se piden al enviar: se detectan solos según los datos usados en el asunto o el mensaje
// Datos que se piden al enviar: los marcados en la plantilla más los que el mensaje usa
const usados = t => Object.keys(CAMPOS).filter(k => ((t.asunto || '') + (t.cuerpo || '')).includes('{' + k + '}'));
const camposDe = t => Object.keys(CAMPOS).filter(k => (t.campos || []).includes(k) || usados(t).includes(k));
const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500); };
const correoOk = s => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(String(s || '').trim());
const genClave = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint32Array(10)); r.forEach(n => s += a[n % a.length]); return s; };

// ---------- WhatsApp ----------
// Dentro de la app de Android, los enlaces wa.me los abre el sistema y aparece «Abrir con» (WhatsApp normal o clonado).
const EN_APP = /ZauLinkApp/i.test(navigator.userAgent);
// App instalada desde Google Play: no se muestran enlaces para comprar fuera de la tienda (política de pagos de Google).
const EN_PLAY = /ZauLinkPlay/i.test(navigator.userAgent);
// Versión vigente de Términos y Privacidad (cambiarla obliga a todos a aceptar de nuevo)
const TERMINOS_VERSION = '2026-12-29';
const ES_ANDROID = /Android/i.test(navigator.userAgent), ES_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
// Tarjeta para instalar la app de Android (solo en la web; nunca dentro de la app ni en iPhone)
function tarjetaAndroid(corta) {
  if (EN_APP || ES_IOS) return '';
  const enlace = '<a class="btn pri" href="/descargas/ZauLink.apk" download="ZauLink.apk">Descargar app para Android</a>';
  // En la computadora: botón (para pasar el archivo al celular) y un código QR para descargarla directo con el celular
  const boton = ES_ANDROID ? enlace : `<div class="apk-pc"><img src="/formatos/qr-apk.png" alt="Código QR para descargar la app" width="112" height="112">
    <div><p class="sample" style="margin:0 0 8px">Escanea el código con la cámara de tu celular Android para descargarla directo, o descárgala aquí y pásala a tu celular.</p>${enlace}</div></div>`;
  return `<div class="app-android">
   <b>App de ZauLink para Android (opcional)</b>
   ${corta ? '' : '<p>ZauLink funciona aquí mismo en la web, en cualquier celular o computadora. Si usas Android, la app además te permite:</p>'}
   <ul>
    <li>Elegir con qué WhatsApp enviar, si tienes dos en tu celular.</li>
    <li>Imprimir y guardar informes en PDF directamente.</li>
    <li>Guardar las plantillas de Excel en tu carpeta de Descargas.</li>
    <li>Entrar a ZauLink con un toque desde tu pantalla de inicio.</li>
   </ul>
   ${boton}
   <details><summary>¿Es segura? ¿Cómo se instala?</summary>
    <p>Es la app oficial de ZauLink, firmada por ZauLink y descargada directamente de zaulink.com. Solo usa internet: no accede a tus contactos, fotos, cámara ni ubicación.</p>
    <p>Como todavía no viene de Google Play, Android te mostrará un aviso. Es normal en apps descargadas desde una página web.</p>
    <ol>
     <li>Toca «Descargar app para Android».</li>
     <li>Abre el archivo <b>ZauLink.apk</b> desde la notificación o desde Descargas.</li>
     <li>Si Android lo pide, toca «Configuración» y permite instalar apps desde tu navegador.</li>
     <li>Toca «Instalar» y luego «Abrir». Entra con tu mismo correo y contraseña.</li>
    </ol>
   </details>
  </div>`;
}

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
let CONTACTO = null, LIMITES = null, GMAIL_CONFIG = false, BETA = false;
let sb = null, sesion = null;
const D = { word: null, perfil: null, cursos: [], asignaturas: [], estudiantes: [], tipos: [], coms: [], actividades: [], alertas: [], notas: {}, mej: {}, sup: {}, ntri: {}, citas: [] };
const BIENVENIDA = /[?&]bienvenida=1/.test(location.search);
if (BIENVENIDA) history.replaceState(null, '', location.pathname + location.hash);
const U = { plTab: 'comunicados', fmt: null, fmtCambios: false, fmtFoco: 'intro', nCurso: null, nAsig: null, nTri: 1, infEst: null, infVolver: null, infObs: {}, tab: 'hoy', cursoId: null, estId: null, asig: '', ex: {}, enviados: {}, enviando: null, ver: null, ultimo: null, curEd: null, tipoEd: null, resCurso: null, armado: '', recuperar: false, admin: null };

const curso = id => D.cursos.find(c => c.id === id);
const tipo = id => D.tipos.find(t => t.id === id);
const estDe = cid => D.estudiantes.filter(e => e.curso_id === cid).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const alumno = () => D.estudiantes.find(e => e.id === U.estId && e.curso_id === U.cursoId);
const conteo = (estId, tipoId) => D.coms.filter(c => c.estudiante_id === estId && (!tipoId || c.tipo_id === tipoId)).length;
const licenciaOk = () => { const p = D.perfil; if (!p || !p.activo) return false; return !p.licencia_hasta || p.licencia_hasta >= iso(new Date()); };
const esPro = () => D.perfil?.rol === 'admin' || D.perfil?.plan === 'pro';
const modulo = m => esPro(); // todas las funciones extra dependen del plan
const NOMBRE_PLAN = { basico: 'Básico', pro: 'Pro' };
const gmailActivo = () => !!(U.correo?.conectado && U.correo?.activo);
const limiteCorreos = () => gmailActivo() ? (LIMITES?.gmail || 150) : esPro() ? (LIMITES?.pro || 150) : (LIMITES?.basico || 50);
const correosHoy = () => { const h = iso(new Date()); return D.coms.filter(c => c.canal === 'correo' && iso(new Date(c.creado)) === h).length; };
const CANDADO = '<svg class="candado-ico" viewBox="0 0 24 24" aria-label="bloqueado"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"/></svg>';
const esAdmin = () => D.perfil?.rol === 'admin';
// Plantillas propias por plan (las del sistema no cuentan): Básico 5, Pro 50, administrador sin límite
const limiteTipos = () => esAdmin() ? Infinity : esPro() ? 50 : 5;
const tiposPropios = () => D.tipos.filter(t => !t.clave).length;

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
  if (/schema cache/i.test(m)) { const col = m.match(/'(\w+)' column/)?.[1] || ''; return `Falta actualizar la base de datos${col ? ' (columna «' + col + '»)' : ''}. Ejecuta en Supabase el archivo SQL más reciente de la carpeta supabase.`; }
  if (/formato_informe/i.test(m)) return 'Falta activar el formato del informe: ejecuta supabase/03_formato_informe.sql en Supabase (SQL Editor).';
  if (/permission denied/i.test(m)) return 'Faltan permisos en la base de datos. Ejecuta el archivo supabase/permisos.sql en Supabase (SQL Editor).';
  if (e?.code === '42501' || /row-level security/i.test(m)) return licenciaOk() ? 'La base de datos no permitió guardar (permiso RLS). Toma una captura de este mensaje y envíala al administrador de ZauLink.' : 'Tu licencia no está activa. Comunícate con el administrador.';
  if (/Failed to execute 'fetch'|Invalid value|ISO-8859/i.test(m)) return 'La configuración de claves en Vercel tiene un error. Revisa SUPABASE_URL y SUPABASE_ANON_KEY.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return m;
}
async function q(promesa) {
  const { data, error } = await promesa;
  if (error) { toast(errorTxt(error)); throw error; }
  return data;
}
// Pase de sesión vigente: si vence en menos de 2 minutos (o ya venció), se renueva antes de usarlo
async function tokenVigente(forzar) {
  let { data } = await sb.auth.getSession();
  const vence = (data.session?.expires_at || 0) * 1000;
  if (forzar || !data.session || vence - Date.now() < 120000) {
    const r = await sb.auth.refreshSession();
    if (r.data?.session) data = { session: r.data.session };
  }
  return data.session?.access_token || '';
}
async function api(ruta, cuerpo) {
  const llamar = async forzar => fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await tokenVigente(forzar) }, body: JSON.stringify(cuerpo) });
  let r = await llamar(false);
  if (r.status === 401) r = await llamar(true); // reintento con un pase recién renovado
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Tu sesión se cerró. Sal y vuelve a iniciar sesión.');
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}

// ---------- actualización automática ----------
// Si se publica una versión nueva, la página se recarga sola (también dentro de la app de Android).
const VERSION = 100;
async function revisarVersion() {
  try {
    const r = await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' });
    const v = (await r.json()).v;
    if (v && v !== VERSION && !document.querySelector('input:focus,textarea:focus')) location.reload();
  } catch {}
}
// Al volver a la app (o a la pestaña) después de un rato, se traen los datos nuevos:
// por ejemplo, la nómina subida desde la computadora aparece en el celular sin cerrar sesión.
let ocultoDesde = 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ocultoDesde = Date.now(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { revisarVersion(); if (sb && sesion) { tokenVigente(false).catch(() => {}); if (D.perfil && ocultoDesde && Date.now() - ocultoDesde > 20000) { tokenVigente(false).then(() => cargarTodo(true)).catch(() => {}); } else refrescarPerfil(); if (U.correo?.disponible) cargarCorreo().then(() => { if (U.tab === 'perfil' && !document.querySelector('input:focus,textarea:focus')) vPerfil(); }); } } });
setInterval(revisarVersion, 10 * 60 * 1000);

// Si el administrador cambia el plan o la licencia, se aplica al volver a la app
// Estado del Gmail conectado (se consulta al servidor; nunca se ve el permiso guardado)
async function cargarCorreo() {
  if (!GMAIL_CONFIG) { U.correo = null; return; }
  try { U.correo = await api('/api/gmail', { accion: 'estado' }); } catch { U.correo = U.correo || null; }
}
async function refrescarPerfil() {
  if (!D.perfil) return;
  const { data } = await sb.from('perfiles').select('*').eq('id', D.perfil.id).single();
  if (!data) return;
  const cambio = ['plan', 'activo', 'licencia_hasta', 'rol'].some(k => data[k] !== D.perfil[k]);
  D.perfil = data;
  if (cambio && !document.querySelector('input:focus,textarea:focus')) { render(); toast('Tu plan o tu licencia se actualizaron'); }
}

// ---------- arranque ----------
async function iniciar() {
  try {
    const cfg = await fetch('/api/config').then(r => r.json());
    if (!cfg.url) throw new Error(cfg.error || 'Configuración incompleta');
    sb = supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
    CONTACTO = cfg.contacto || null; LIMITES = cfg.limites || null; GMAIL_CONFIG = !!cfg.gmail; BETA = !!cfg.beta;
    document.querySelectorAll('#cab .marca').forEach(m => { if (BETA && !m.querySelector('.beta')) m.insertAdjacentHTML('beforeend', '<span class="beta">Beta</span>'); });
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

// silencioso = actualización al volver a la app: no muestra «Cargando…» y no interrumpe lo que se está escribiendo
let recargando = false;
async function cargarTodo(silencioso) {
  if (silencioso && recargando) return;
  recargando = true;
  if (!silencioso) { app.classList.remove('full'); app.innerHTML = '<div class="cargando">Cargando tus datos…</div>'; }
  try {
    const uid = sesion.user.id;
    const [perfil, cursos, asignaturas, estudiantes, tipos, coms, actividades, alertas, word, citas] = await Promise.all([
      q(sb.from('perfiles').select('*').eq('id', uid).single()),
      q(sb.from('cursos').select('*').order('orden').order('nombre')),
      q(sb.from('asignaturas').select('*').order('orden').order('nombre')),
      todo(() => sb.from('estudiantes').select('*').order('nombre')),
      q(sb.from('tipos_comunicado').select('*').order('orden').order('creado')),
      todo(() => sb.from('comunicados').select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').order('creado', { ascending: false })),
      todo(() => sb.from('actividades').select('*').order('creado')).catch(() => []),
      todo(() => sb.from('alertas').select('*').order('creado', { ascending: false })).catch(() => []),
      Promise.resolve(null),   // (el Word institucional general se retiró; ahora hay formatos personalizados por institución)
      todo(() => sb.from('citas').select('*').order('fecha', { ascending: false })).catch(() => null),
    ]);
    Object.assign(D, { perfil, cursos, asignaturas, estudiantes, tipos, coms, actividades, alertas, word, notas: {}, mej: {}, sup: {}, ntri: {}, citas: citas || [] });
    D.citasOk = !!citas;
    await cargarConvs();
    await cargarInst().catch(() => {});
    await cargarAsis(true);
    if (esAdmin() && !silencioso) cargarPagosAdmin().then(() => { if (pagosPendAdmin() && U.tab === 'hoy' && !document.querySelector('input:focus,textarea:focus')) render(); });
    if (silencioso) {
      U.cursoId = curso(U.cursoId) ? U.cursoId : cursos[0]?.id || null;
      U.curEd = curso(U.curEd) ? U.curEd : cursos[0]?.id || null;
      U.resCurso = curso(U.resCurso) ? U.resCurso : cursos[0]?.id || null;
      if (U.estId && !estudiante(U.estId)) U.estId = null;
      const seguro = ['panel', 'cursos', 'resumen', 'notas', 'atencion'].includes(U.tab) || (U.tab === 'plantillas' && U.plTab === 'cpp' && U.cppSub === 'conv');
      if (seguro && !document.querySelector('input:focus,textarea:focus,select:focus') && !U.enviando) render();
      return;
    }
    if (GMAIL_CONFIG) cargarCorreo().then(() => { if (['perfil', 'panel'].includes(U.tab) && !document.querySelector('input:focus,textarea:focus')) render(); });
    const qs = new URLSearchParams(location.search);
    if (qs.get('correo')) {
      const est = qs.get('correo'), m = qs.get('m') || '';
      toast(est === 'ok' ? `Gmail conectado: ${m}. Tus correos saldrán desde ahí.` : est === 'cancelado' ? 'No se conectó Gmail: ' + m : m || 'No se pudo conectar Gmail');
      U.tab = 'perfil'; history.replaceState(null, '', location.pathname);
    }
    U.cursoId = curso(U.cursoId) ? U.cursoId : cursos[0]?.id || null;
    U.curEd = curso(U.curEd) ? U.curEd : cursos[0]?.id || null;
    U.resCurso = curso(U.resCurso) ? U.resCurso : cursos[0]?.id || null;
    U.tipoEd = tipo(U.tipoEd) ? U.tipoEd : tipos[0]?.id || null;
    if (!D.asignaturas.some(a => a.nombre === U.asig)) U.asig = '';
    if (!cursos.length && ['panel', 'hoy'].includes(U.tab)) U.tab = 'cursos';
    render();
  } catch (e) {
    if (silencioso) return;
    app.innerHTML = `<div class="cargando"><div style="text-align:center"><p>${esc(errorTxt(e))}</p><button id="reintentar" class="pri">Reintentar</button> <button id="salir">Cerrar sesión</button></div></div>`;
  } finally { recargando = false; }
}

// ---------- inicio de sesión ----------
function vLogin() {
  $('cab').hidden = true;
  app.classList.add('full');
  if (U.recuperar) {
    app.innerHTML = `<div class="login"><div class="lado"><h1>Zau<span style="background:var(--ink);color:var(--mint);padding:0 8px;border-radius:8px">Link</span>${BETA ? '<sup class="beta-grande">Beta</sup>' : ''}</h1><p>Crea tu nueva contraseña.</p></div>
    <form id="f-nueva"><h2>Nueva contraseña</h2>
     <label>Nueva contraseña (mínimo 8 caracteres)<input id="n-clave" type="password" autocomplete="new-password" minlength="8" required></label>
     <button class="pri">Guardar y entrar</button></form></div>`;
    return;
  }
  const logo = `<h1>Zau<span style="background:var(--ink);color:var(--mint);padding:0 8px;border-radius:8px">Link</span>${BETA ? '<sup class="beta-grande">Beta</sup>' : ''}</h1>`;
  if (U.registro) {
    app.innerHTML = `<div class="login"><div class="lado">${logo}<p>Crea tu cuenta y prueba ZauLink gratis. No necesitas tarjeta.</p></div>
    ${U.registro === 'listo' ? `<div class="reg-ok" role="status"><h2>Revisa tu correo</h2>
      <p>Te enviamos un mensaje a <b>${esc(U.regCorreo || '')}</b> con el botón <b>«Activar mi cuenta»</b>. Ábrelo desde este mismo celular o computadora y entrarás directo a ZauLink.</p>
      <p class="sample">¿No llega? Revisa la carpeta de Spam o Promociones. Puede tardar un par de minutos.</p>
      <button type="button" class="pri" data-reg="login">Ya activé mi cuenta: iniciar sesión</button>
      <button type="button" data-reg="otra" style="border:0">Me equivoqué de correo</button></div>`
    : `<form id="f-registro"><h2>Crear cuenta gratis</h2>
      <label>Nombres y apellidos<input id="r-nombre" autocomplete="name" maxlength="120" required placeholder="Ej.: Lic. María Pérez"></label>
      <label>Correo<input id="r-correo" type="email" autocomplete="email" required></label>
      <label>Institución educativa (opcional)<input id="r-inst" autocomplete="organization" maxlength="160"></label>
      <label>Contraseña (mínimo 8 caracteres)<input id="r-clave" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="reg-trampa" aria-hidden="true">Sitio web<input id="r-web" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" id="r-acepto" required> He leído y acepto los <a href="/terminos" target="_blank" rel="noopener">Términos y condiciones</a> y la <a href="/privacidad" target="_blank" rel="noopener">Política de privacidad</a>.</label>
      <button class="pri">Crear mi cuenta</button>
      <button type="button" data-reg="login" style="border:0">Ya tengo cuenta: iniciar sesión</button></form>`}</div>`;
    return;
  }
  app.innerHTML = `<div class="login">
   <div class="lado"><h1>Zau<span style="background:var(--ink);color:var(--mint);padding:0 8px;border-radius:8px">Link</span>${BETA ? '<sup class="beta-grande">Beta</sup>' : ''}</h1>
    <p>Comunicados, convocatorias y notificaciones a los representantes de tus estudiantes, por correo y WhatsApp, con un solo toque.</p></div>
   <form id="f-login"><h2>Iniciar sesión</h2>
    <label>Correo<input id="l-correo" type="email" autocomplete="username" required></label>
    <label>Contraseña<input id="l-clave" type="password" autocomplete="current-password" required></label>
    <button class="pri" id="l-entrar">Entrar</button>
    <button type="button" id="l-olvido" style="border:0">Olvidé mi contraseña</button>
    <p class="sample" style="margin:0;text-align:center">¿Necesitas ayuda? <a href="mailto:soporte@zaulink.com">soporte@zaulink.com</a> · <a href="/privacidad">Privacidad</a></p>
    <div class="reg-cta"><span>¿Aún no tienes cuenta?</span><button type="button" data-reg="nuevo">Crear cuenta gratis</button></div>
    <p class="sample legal-pie"><a href="/terminos" target="_blank" rel="noopener">Términos y condiciones</a> · <a href="/privacidad" target="_blank" rel="noopener">Política de privacidad</a></p>
    ${tarjetaAndroid(false)}
   </form></div>`;
}

// Registro propio con prueba gratis (api/registro + SQL 22)
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-reg]'); if (!b) return;
  const k = b.dataset.reg;
  U.registro = k === 'nuevo' || k === 'otra' ? 'form' : null;
  vLogin(); (k === 'login' ? $('l-correo') : $('r-nombre'))?.focus();
  if (k === 'login' && U.regCorreo) $('l-correo').value = U.regCorreo;
});
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-registro') return; ev.preventDefault(); ev.stopImmediatePropagation();
  const btn = ev.target.querySelector('button.pri'), v = id => $(id).value.trim();
  const datos = { nombre: v('r-nombre'), email: v('r-correo').toLowerCase(), institucion: v('r-inst'), password: $('r-clave').value, web: v('r-web'), acepto: $('r-acepto').checked, autoriza: $('r-acepto').checked, version: TERMINOS_VERSION };
  if (!datos.acepto) { toast('Debes aceptar los Términos y condiciones y la Política de privacidad'); return; }
  if (datos.nombre.length < 5) { toast('Escribe tus nombres y apellidos'); return; }
  if (!correoOk(datos.email)) { toast('Revisa el correo'); return; }
  if (datos.password.length < 8) { toast('La contraseña debe tener al menos 8 caracteres'); return; }
  btn.disabled = true; btn.textContent = 'Creando tu cuenta…';
  try {
    const r = await fetch('/api/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'No se pudo crear la cuenta');
    U.registro = 'listo'; U.regCorreo = datos.email; vLogin();
  } catch (e) { toast(e.message); btn.disabled = false; btn.textContent = 'Crear mi cuenta'; }
}, true);

// ---------- navegación ----------
const TABS = [['hoy', 'Hoy'], ['panel', 'Comunicados'], ['notas', 'Calificaciones'], ['asistencia', 'Asistencia'], ['atencion', 'Atención a padres'], ['cursos', 'Cursos y estudiantes'], ['plantillas', 'Plantillas'], ['resumen', 'Resumen']];
// Íconos de línea (mismo trazo, color del texto)
const ICO = {
  hoy: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z"/>',
  panel: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
  notas: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  asistencia: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m7.5 9 1.5 1.5L11.5 8M7.5 15l1.5 1.5 2.5-2.5M14 9.5h3M14 15.5h3"/>',
  atencion: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cursos: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 5.5a3 3 0 0 1 0 5.8M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
  plantillas: '<path d="M6 3h9l4 4v14H6V3Z"/><path d="M14 3v5h5"/>',
  resumen: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  inst: '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/>',
  admin: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/><path d="M19 3v4M17 5h4"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  salir: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  mas: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  alerta: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  mas1: '<path d="M12 5v14M5 12h14"/>',
  bajar: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',
  impr: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
  flecha: '<path d="M4 12h12M12 6l6 6-6 6"/>',
};
const ico = (k, t = 20) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;
const TAB_DE = { informe: 'notas', reporte: 'resumen', pago: 'perfil' };
document.addEventListener('click', ev => { if (U.prevPago && ev.target.closest('[data-tab]')) U.prevPago = false; }, true);
const NAV_MOV = [['hoy', 'Hoy'], ['panel', 'Avisos'], ['notas', 'Notas'], ['asistencia', 'Lista'], ['atencion', 'Padres']];
function render() {
  $('cab').hidden = false;
  app.classList.remove('full');
  $('quien').textContent = (D.perfil.nombre || D.perfil.email || '') + (esAdmin() ? ' · administrador' : '');
  const tabs = [...TABS.slice(0, 7), ...(D.inst ? [['inst', 'Institución']] : []), TABS[7], ...(esAdmin() ? [['admin', 'Docentes']] : [])];
  const act = TAB_DE[U.tab] || U.tab, nCitas = citasPorMarcar().length;
  const extra = k => `${k === 'notas' && !modulo('calificaciones') ? ' ' + CANDADO : ''}${k === 'atencion' && nCitas ? `<span class="badge">${nCitas}</span>` : ''}${k === 'admin' && pagosPendAdmin() ? `<span class="badge">${pagosPendAdmin()}</span>` : ''}`;
  const boton = ([k, l]) => `<button data-tab="${k}" aria-current="${act === k}">${ico(k)}<span class="nl">${l}</span>${extra(k)}</button>`;
  $('nav').innerHTML = tabs.map(boton).join('') + `<div class="nav-pie">${boton(['perfil', 'Mi perfil'])}<button id="salir">${ico('salir')}<span class="nl">Salir</span></button></div>`;
  // Celular: barra fija abajo con lo más usado y «Más» para el resto
  const enMas = [...tabs.filter(([k]) => !NAV_MOV.some(([m]) => m === k)), ['perfil', 'Mi perfil']];
  const nm = $('navmov');
  if (nm) nm.innerHTML = NAV_MOV.map(([k, l]) => `<button data-tab="${k}" aria-current="${act === k}"><span class="ico">${ico(k, 22)}${k === 'atencion' && nCitas ? `<span class="badge">${nCitas}</span>` : ''}</span>${l}</button>`).join('')
    + `<button id="mas-abrir" aria-current="${enMas.some(([k]) => k === act)}" aria-expanded="${!!U.mas}"><span class="ico">${ico('mas', 22)}</span>Más</button>`;
  const ms = $('mas');
  if (ms) { ms.hidden = !U.mas; ms.innerHTML = `<div class="mas-fondo" data-mascerrar="1"></div><div class="mas-hoja" role="dialog" aria-label="Más secciones">${enMas.map(([k, l]) => `<button data-tab="${k}" aria-current="${act === k}">${ico(k)}<span>${l}</span>${extra(k)}</button>`).join('')}<button id="salir">${ico('salir')}<span>Salir</span></button></div>`; }
  const ini = (D.perfil.nombre || D.perfil.email || '?').replace(/^(lic|msc|mgs?|ing|dra?|prof)\.?\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
  if ($('btn-perfil')) $('btn-perfil').textContent = ini;
  U.mas = false; if ($('mas')) $('mas').hidden = true;
  if (faltaAceptar()) { vAceptar(); return; }
  ({ hoy: vHoy, panel: vPanel, notas: vNotas, informe: vInforme, reporte: vReporte, resumen: vResumen, atencion: vAtencion, cursos: vCursos, plantillas: vPlantillas, perfil: vPerfil, admin: vAdmin, inst: vInst, pago: vPago, asistencia: vAsistencia }[U.tab] || vPanel)();
  programarGuia();
}

// ---------- TÉRMINOS Y PRIVACIDAD (SQL 24): cada docente acepta la versión vigente una vez ----------
const faltaAceptar = () => !esAdmin() && D.perfil && 'terminos_version' in D.perfil && D.perfil.terminos_version !== TERMINOS_VERSION;
function vAceptar() {
  const nuevo = !D.perfil.terminos_version;
  app.innerHTML = `<div class="panel acepta"><h2>${nuevo ? 'Antes de continuar' : 'Actualizamos nuestros términos'}</h2>
   <p style="margin:0">Para ${nuevo ? 'seguir usando' : 'continuar en'} ZauLink, lee y acepta nuestros <a href="/terminos" target="_blank" rel="noopener">Términos y condiciones</a> y la <a href="/privacidad" target="_blank" rel="noopener">Política de privacidad</a>.</p>
   <form id="f-acepta">
    <label class="check"><input type="checkbox" id="ac-term" required> He leído y acepto los Términos y condiciones y la Política de privacidad.</label>
    <button class="pri">Aceptar y continuar</button>
   </form></div>`;
}
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-acepta') return; ev.preventDefault(); ev.stopImmediatePropagation();
  const btn = ev.target.querySelector('button.pri'); btn.disabled = true;
  try {
    const en = await q(sb.rpc('aceptar_terminos', { version: TERMINOS_VERSION, autorizacion: $('ac-term').checked }));
    Object.assign(D.perfil, { terminos_version: TERMINOS_VERSION, terminos_aceptados_en: en, declara_autorizacion: true });
    toast('Gracias. ¡Listo!'); render();
  } catch (e) { toast(errorTxt(e)); btn.disabled = false; }
}, true);

// ---------- ASISTENCIA (SQL 25): pasar lista, aviso automático al representante y respaldo ----------
// Solo se guardan las novedades; quien no tiene registro estuvo «Presente».
const ESTADOS_AS = [['P', 'Presente', 'P'], ['F', 'Falta', 'F'], ['J', 'Falta justificada', 'FJ'], ['AB', 'Abandono de clase', 'AB']];
// 'A' (atraso) ya no se usa; se mantiene solo para leer registros antiguos
const EST_AS = Object.fromEntries([...ESTADOS_AS, ['A', 'Atraso', 'A']].map(([k, n, s]) => [k, { n, s }]));
const AVISA_AS = ['F', 'AB'];   // novedades que se avisan al representante
async function cargarAsis(forzar) {
  if (D.asisOk !== undefined && !forzar) return;
  try {
    const [ses, reg] = await Promise.all([todo(() => sb.from('asistencia_sesiones').select('*').order('fecha', { ascending: false })), todo(() => sb.from('asistencia').select('*'))]);
    D.asSes = ses; D.asis = reg; D.asisOk = true;
  } catch { D.asSes = []; D.asis = []; D.asisOk = false; }
}
const sesionAs = (c, a, f, h) => D.asSes.find(s => s.curso_id === c && s.asignatura_id === a && s.fecha === f && (s.hora || null) === (h || null));
const regsSesion = id => D.asis.filter(r => r.sesion_id === id);
// Horas de inasistencia de un registro: falta y justificada cuentan todas las horas de la lista; abandono, 1
const horasFalta = (r, s) => r.estado === 'F' || r.estado === 'J' ? (s?.horas || 1) : r.estado === 'AB' ? 1 : 0;
function resumenAsis(estId, filtroSes) {
  const ses = Object.fromEntries(D.asSes.map(s => [s.id, s]));
  const o = { F: 0, J: 0, A: 0, AB: 0, horasFalta: 0 };
  for (const r of D.asis) { if (r.estudiante_id !== estId) continue; const s = ses[r.sesion_id]; if (filtroSes && !filtroSes(s)) continue; o[r.estado]++; o.horasFalta += horasFalta(r, s); }
  return o;
}
const textoAsis = o => [o.F && `${o.F} falta${o.F > 1 ? 's' : ''}`, o.J && `${o.J} justificada${o.J > 1 ? 's' : ''}`, o.A && `${o.A} atraso${o.A > 1 ? 's' : ''}`, o.AB && `${o.AB} abandono${o.AB > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
function mensajeAsis(e, r, s) {
  const a = asignatura(s.asignatura_id)?.nombre || '', v = valoresDe(e), [y, m, d] = s.fecha.split('-').map(Number);
  const cuando = `el ${fechaLarga(new Date(y, m - 1, d))}`, hora = s.hora ? ` (${s.hora}.ª hora${s.horas > 1 ? ` y ${s.horas - 1} siguiente${s.horas > 2 ? 's' : ''}` : ''})` : s.horas > 1 ? ` (${s.horas} horas de clase)` : '';
  const frase = { F: 'no asistió a clases', A: 'llegó atrasado/a a clases', AB: 'abandonó la clase sin autorización' }[r.estado];
  const tipo = { F: 'inasistencia', A: 'atraso', AB: 'abandono de clase' }[r.estado];
  const pedido = r.estado === 'A' ? 'Le pedimos su apoyo para que su representado/a llegue puntualmente a clases.' : 'Si la inasistencia tiene una justificación, le pedimos comunicarse con el docente o con la institución.';
  const asunto = `Aviso de ${tipo} - ${e.nombre} (${v.curso})`;
  const cuerpo = `Estimado/a ${v.representante}:\n\nLe informamos que su representado/a ${e.nombre}, de ${v.curso}, ${frase} ${cuando} en la asignatura de ${a}${hora}.\n\n${pedido}\n\nAtentamente,\n${v.firma}`;
  const tel = telefono(e.telefono);
  return { asunto, cuerpo, tipo: 'Aviso de ' + tipo, correo: correoOk(e.correo) ? e.correo.trim() : '', wa: tel ? `https://wa.me/${tel}?text=${encodeURIComponent(cuerpo)}` : '' };
}
const avisoAuto = () => esPro() && D.perfil.asis_aviso_auto !== false;
function estadoAsDesdeBD() {
  const g = U.as, s = sesionAs(g.curso, g.asig, g.fecha, g.hora);
  g.sesionId = s?.id || null; g.horas = s?.horas || g.horas || 1; g.marcas = {}; g.notas = {};
  if (s) for (const r of regsSesion(s.id)) { g.marcas[r.estudiante_id] = r.estado; if (r.nota) g.notas[r.estudiante_id] = r.nota; }
  g.cambios = false;
}
async function vAsistencia() {
  if (D.asisOk === undefined) { app.innerHTML = '<div class="cargando">Cargando asistencia…</div>'; await cargarAsis(); if (U.tab !== 'asistencia') return; }
  if (!D.asisOk) { app.innerHTML = `<div class="panel"><h2>Asistencia</h2><p style="margin:0">Para activar el registro de asistencia, el administrador debe ejecutar <b>supabase/25_asistencia.sql</b> en Supabase (una sola vez).</p></div>`; return; }
  if (!D.cursos.length || !D.asignaturas.length) { app.innerHTML = `<div class="panel"><h2>Asistencia</h2><p>Primero crea tu curso, tus asignaturas y tu nómina.</p><button class="pri" data-tab="cursos">Ir a Cursos y estudiantes</button></div>`; return; }
  if (!U.as) { U.as = { curso: curso(U.cursoId) ? U.cursoId : D.cursos[0].id, asig: D.asignaturas[0].id, fecha: hoyISO(), hora: null, horas: 1 }; estadoAsDesdeBD(); }
  const g = U.as, ests = estDe(g.curso), cnt = { P: 0, F: 0, J: 0, A: 0, AB: 0 };
  ests.forEach(e => cnt[g.marcas[e.id] || 'P']++);
  const s = g.sesionId ? D.asSes.find(x => x.id === g.sesionId) : null;
  const opt = (arr, val) => arr.map(([v, t]) => `<option value="${v}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const horasOpt = [['', '—'], ...Array.from({ length: 10 }, (_, i) => [i + 1, `${i + 1}.ª hora`])];
  // Historial (curso + asignatura): totales por estudiante y últimas listas
  const delGrupo = x => x && x.curso_id === g.curso && x.asignatura_id === g.asig;
  const sesG = D.asSes.filter(delGrupo), horasTot = sesG.reduce((t, x) => t + (x.horas || 1), 0);
  const filas = ests.map(e => { const o = resumenAsis(e.id, delGrupo); return { e, o, pct: horasTot ? Math.max(0, 100 - o.horasFalta * 100 / horasTot) : 100 }; });
  app.innerHTML = `${avisoLicencia()}${panelAvisosAs()}<div class="two asis">
  <div class="panel">
   <h2>Tomar asistencia</h2>
   <div class="as-sel">
    <label>Curso<select id="as-curso">${opt(D.cursos.map(c => [c.id, c.nombre]), g.curso)}</select></label>
    <label>Asignatura<select id="as-asig">${opt(D.asignaturas.map(a => [a.id, a.nombre]), g.asig)}</select></label>
    <label>Fecha<input type="date" id="as-fecha" value="${g.fecha}" max="${hoyISO()}"></label>
    <label>Hora de clase<select id="as-hora">${opt(horasOpt, g.hora)}</select></label>
    <label>Esta lista cubre<select id="as-horas">${opt([[1, '1 hora'], [2, '2 horas seguidas'], [3, '3 horas seguidas'], [4, '4 horas seguidas']], g.horas)}</select></label>
   </div>
   ${s ? `<p class="aviso" style="margin:0"><span>Ya pasaste esta lista (${esc(fechaCorta(s.fecha))}${s.hora ? ', ' + s.hora + '.ª hora' : ''}). Lo que cambies se actualiza; solo se avisa a los representantes de las novedades nuevas.</span></p>` : ''}
   ${ests.length ? `<div class="as-cuenta">${ESTADOS_AS.map(([k, n]) => `<span class="as-${k}"><b>${cnt[k]}</b> ${n}</span>`).join('')}<button type="button" class="sm" data-astodos="1" style="margin-left:auto">Todos presentes</button></div>
   <p class="sample" style="margin:0">Todos empiezan como <b>Presente</b>: solo toca a quien faltó o abandonó la clase.</p>
   <ul class="as-lista">${ests.map((e, i) => { const m = g.marcas[e.id] || 'P'; return `<li class="as-fila m-${m}" data-asest="${e.id}"><span class="as-n"><small>${i + 1}</small> ${nombreG(e)}</span>
     <span class="as-bot" role="group" aria-label="Asistencia de ${esc(e.nombre)}">${ESTADOS_AS.map(([k, n, sg]) => `<button type="button" data-asm="${k}" aria-pressed="${m === k}" title="${n}" class="b-${k}">${sg}</button>`).join('')}</span>
     ${m === 'J' ? `<input class="as-nota" data-asnota="${e.id}" maxlength="200" placeholder="Motivo de la justificación (opcional, sin datos médicos)" value="${esc(g.notas[e.id] || '')}">` : ''}</li>`; }).join('')}</ul>
   <div class="as-guardar">
    ${esPro() ? `<label class="check"><input type="checkbox" id="as-auto" ${avisoAuto() ? 'checked' : ''}> Avisar automáticamente por correo a los representantes (faltas y abandonos de clase)</label>` : `<p class="sample" style="margin:0">Podrás avisar por WhatsApp al guardar. El aviso automático por correo es del <button class="enlace" data-verpro="1">Plan Pro</button>.</p>`}
    <button class="pri" id="as-guardar">${s ? 'Guardar cambios' : 'Guardar asistencia'}</button>
   </div>` : '<p>Este curso aún no tiene estudiantes. Agrégalos en «Cursos y estudiantes».</p>'}
  </div>
  <div class="panel side">
   <h2>Respaldo</h2>
   <p class="sample" style="margin:0">${esc(curso(g.curso)?.nombre || '')} · ${esc(asignatura(g.asig)?.nombre || '')}: ${sesG.length} lista${sesG.length === 1 ? '' : 's'} (${horasTot} hora${horasTot === 1 ? '' : 's'} de clase).</p>
   ${sesG.length ? `<div class="scroll"><table class="as-tabla"><thead><tr><th>Estudiante</th><th title="Horas de inasistencia">Inasist.</th><th>%</th></tr></thead><tbody>${filas.map(({ e, o, pct }) => `<tr class="${pct < 90 ? 'bajo' : ''}"><td><button class="enlace" data-asver="${e.id}">${esc(e.nombre)}</button>${textoAsis(o) ? `<br><small>${esc(textoAsis(o))}</small>` : ''}</td><td class="n">${o.horasFalta}</td><td class="n">${Math.round(pct)}%</td></tr>`).join('')}</tbody></table></div>
   <p class="sample" style="margin:0">En rojo, menos del 90 % de asistencia en esta asignatura.</p>
   ${esPro() ? '<button class="sm" data-asxls="1">Descargar registro en Excel</button>' : ''}
   <details><summary>Listas guardadas (${sesG.length})</summary><ul class="as-ses">${sesG.slice(0, 40).map(x => { const n = regsSesion(x.id); return `<li><button class="enlace" data-asabrir="${x.id}">${esc(fechaCorta(x.fecha))}${x.hora ? ' · ' + x.hora + '.ª h' : ''}${x.horas > 1 ? ` (${x.horas} h)` : ''}</button> <small>${n.length ? n.length + ' novedad' + (n.length > 1 ? 'es' : '') : 'todos presentes'}</small></li>`; }).join('')}</ul></details>` : '<p style="margin:0">Aún no hay listas guardadas.</p>'}
   ${U.asVer ? detalleAsEst(U.asVer) : ''}
  </div></div>`;
}
function detalleAsEst(id) {
  const e = estudiante(id); if (!e) return '';
  const ses = Object.fromEntries(D.asSes.map(s => [s.id, s]));
  const regs = D.asis.filter(r => r.estudiante_id === id).map(r => ({ r, s: ses[r.sesion_id] })).filter(x => x.s).sort((a, b) => b.s.fecha.localeCompare(a.s.fecha));
  return `<div class="as-det"><h3>${esc(e.nombre)} ${chipG(e)}</h3><p class="sample" style="margin:0">Todas sus asignaturas: ${esc(textoAsis(resumenAsis(id)) || 'sin novedades')}</p>
   <ul class="hist">${regs.map(({ r, s }) => `<li><span><b>${esc(EST_AS[r.estado].n)}</b> · ${esc(asignatura(s.asignatura_id)?.nombre || '')}<br><small>${esc(fechaCorta(s.fecha))}${s.hora ? ' · ' + s.hora + '.ª hora' : ''}${r.nota ? ' · ' + esc(r.nota) : ''}${r.avisado_correo ? ' · avisado por correo' : ''}${r.avisado_wa ? ' · avisado por WhatsApp' : ''}</small></span></li>`).join('') || '<li>Sin novedades.</li>'}</ul>
   <button class="sm" data-asver="">Cerrar</button></div>`;
}
// Avisos de la lista recién guardada: estado del correo automático y botón de WhatsApp
function panelAvisosAs() {
  const L = U.asAvisos; if (!L || !L.length) return '';
  return `<div class="panel as-avisos"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Avisos a representantes</h2><button class="sm" data-ascerrar="1">Cerrar</button></div>
   <ul class="hist">${L.map(x => { const e = estudiante(x.estId), r = D.asis.find(y => y.id === x.regId); if (!e || !r) return '';
     const M = mensajeAsis(e, r, D.asSes.find(s => s.id === r.sesion_id));
     const corr = r.avisado_correo ? `<span class="pg-est aprobado">✓ Correo enviado</span>` : x.estado === 'enviando' ? '<span class="pg-est pendiente">Enviando correo…</span>' : x.error ? `<span class="pg-est rechazado">${esc(x.error)}</span>` : !M.correo ? '<span class="pg-est rechazado">Sin correo</span>' : '';
     return `<li><span><b>${esc(e.nombre)}</b> · ${esc(EST_AS[r.estado].n)}<br>${corr}</span>${M.wa ? `<a class="btn wa sm" href="${M.wa}" target="_blank" rel="noopener" data-aswa="${r.id}">${r.avisado_wa ? '✓ ' : ''}WhatsApp</a>` : '<small>Sin teléfono</small>'}${!r.avisado_correo && M.correo && x.estado !== 'enviando' ? `<button class="sm" data-ascorreo="${r.id}">Enviar correo</button>` : ''}</li>`; }).join('')}</ul></div>`;
}
async function enviarAvisoAs(regId, item) {
  const r = D.asis.find(y => y.id === regId), e = estudiante(r?.estudiante_id); if (!r || !e) return false;
  const M = mensajeAsis(e, r, D.asSes.find(s => s.id === r.sesion_id)); if (!M.correo) return false;
  item.estado = 'enviando'; item.error = ''; if (U.tab === 'asistencia') vAsistencia();
  try {
    const res = await api('/api/enviar', { estudiante_id: e.id, tipo_nombre: M.tipo, asunto: M.asunto, cuerpo: M.cuerpo });
    if (!res.repetido) D.coms.unshift({ id: res.id || 'tmp' + Date.now(), estudiante_id: e.id, curso_id: e.curso_id, tipo_id: null, tipo_nombre: M.tipo, canal: 'correo', destino: res.destino, creado: new Date().toISOString() });
    const ahora = new Date().toISOString();
    await q(sb.from('asistencia').update({ avisado_correo: ahora }).eq('id', r.id)); r.avisado_correo = ahora; item.estado = 'ok'; return true;
  } catch (err) { item.estado = 'error'; item.error = /límite/i.test(err.message) ? 'Límite de correos de hoy' : 'No se envió'; if (/límite/i.test(err.message)) toast(err.message); return /límite/i.test(err.message) ? 'limite' : false; }
  finally { if (U.tab === 'asistencia') vAsistencia(); }
}
async function guardarAsis() {
  const g = U.as, ests = estDe(g.curso), btn = $('as-guardar'); if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
  try {
    let s = g.sesionId ? D.asSes.find(x => x.id === g.sesionId) : null;
    if (s) { if (s.horas !== g.horas) { s = await q(sb.from('asistencia_sesiones').update({ horas: g.horas }).eq('id', s.id).select().single()); D.asSes = D.asSes.map(x => x.id === s.id ? s : x); } }
    else { s = await q(sb.from('asistencia_sesiones').insert({ curso_id: g.curso, asignatura_id: g.asig, fecha: g.fecha, hora: g.hora || null, horas: g.horas }).select().single()); D.asSes.unshift(s); g.sesionId = s.id; }
    const viejos = Object.fromEntries(regsSesion(s.id).map(r => [r.estudiante_id, r]));
    const nuevos = [], borrar = [], cambiar = [];
    for (const e of ests) {
      const m = g.marcas[e.id] || 'P', v = viejos[e.id], nota = m === 'J' ? (g.notas[e.id] || '').trim().slice(0, 200) : '';
      if (m === 'P') { if (v) borrar.push(v.id); }
      else if (!v) nuevos.push({ sesion_id: s.id, estudiante_id: e.id, estado: m, nota });
      else if (v.estado !== m || v.nota !== nota) cambiar.push({ id: v.id, estado: m, nota, avisado_correo: AVISA_AS.includes(v.estado) && AVISA_AS.includes(m) ? v.avisado_correo : null });
    }
    if (borrar.length) { await q(sb.from('asistencia').delete().in('id', borrar)); D.asis = D.asis.filter(r => !borrar.includes(r.id)); }
    for (const c of cambiar) { const r = await q(sb.from('asistencia').update({ estado: c.estado, nota: c.nota, avisado_correo: c.avisado_correo }).eq('id', c.id).select().single()); D.asis = D.asis.map(x => x.id === r.id ? r : x); }
    if (nuevos.length) { const rs = await q(sb.from('asistencia').insert(nuevos).select()); D.asis.push(...rs); }
    const auto = $('as-auto') ? $('as-auto').checked : avisoAuto();
    if ($('as-auto') && auto !== (D.perfil.asis_aviso_auto !== false)) { D.perfil.asis_aviso_auto = auto; sb.from('perfiles').update({ asis_aviso_auto: auto }).eq('id', D.perfil.id).then(() => {}); }
    const pend = regsSesion(s.id).filter(r => AVISA_AS.includes(r.estado));
    U.asAvisos = pend.map(r => ({ regId: r.id, estId: r.estudiante_id, estado: '' }));
    g.cambios = false;
    toast(`Asistencia guardada${pend.length ? '' : ': todos presentes'}`);
    vAsistencia(); scrollTo(0, 0);
    if (auto && esPro()) for (const it of U.asAvisos) { const r = D.asis.find(y => y.id === it.regId); if (r && !r.avisado_correo) { const ok = await enviarAvisoAs(it.regId, it); if (ok === 'limite') break; } }
  } catch (e) { toast(errorTxt(e)); if (btn) { btn.disabled = false; btn.textContent = 'Guardar asistencia'; } }
}
async function excelAsis() {
  const g = U.as; await cargarXLSX();
  const ses = D.asSes.filter(x => x.curso_id === g.curso && x.asignatura_id === g.asig).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || 0) - (b.hora || 0));
  const horasTot = ses.reduce((t, x) => t + (x.horas || 1), 0);
  const cab = ['N.º', 'Estudiante', ...ses.map(x => `${x.fecha.slice(8, 10)}/${x.fecha.slice(5, 7)}${x.hora ? ' ' + x.hora + 'h' : ''}${x.horas > 1 ? ' (' + x.horas + ')' : ''}`), 'Faltas', 'Justificadas', 'Abandonos', 'Horas de inasistencia', '% asistencia'];
  const filas = estDe(g.curso).map((e, i) => {
    const marcas = ses.map(x => { const r = D.asis.find(y => y.sesion_id === x.id && y.estudiante_id === e.id); return r ? EST_AS[r.estado].s : 'P'; });
    const o = resumenAsis(e.id, x => x && x.curso_id === g.curso && x.asignatura_id === g.asig);
    return [i + 1, e.nombre, ...marcas, o.F, o.J, o.AB, o.horasFalta, horasTot ? Math.round(1000 - o.horasFalta * 1000 / horasTot) / 10 : 100];
  });
  const ws = XLSX.utils.aoa_to_sheet([[`Registro de asistencia · ${curso(g.curso)?.nombre || ''} · ${asignatura(g.asig)?.nombre || ''} · ${D.perfil.nombre || ''}`], ['P = presente · F = falta · FJ = falta justificada · AB = abandono de clase'], cab, ...filas]);
  ws['!cols'] = [{ wch: 5 }, { wch: 36 }, ...ses.map(() => ({ wch: 8 })), { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Asistencia');
  await guardarExcel(limpiaNombreArchivo(`Asistencia ${curso(g.curso)?.nombre || ''} ${asignatura(g.asig)?.nombre || ''}`) + '.xlsx', wb);
}
document.addEventListener('change', ev => {
  const t = ev.target; if (!U.as || !t.id?.startsWith('as-') || t.id === 'as-auto') return;
  const g = U.as, k = t.id.slice(3);
  if (k === 'horas') { g.horas = Number(t.value) || 1; g.cambios = true; return vAsistencia(); }
  if (g.cambios && !confirm('Tienes cambios sin guardar en esta lista. ¿Cambiar de todas formas?')) { vAsistencia(); return; }
  if (k === 'curso') g.curso = t.value; else if (k === 'asig') g.asig = t.value; else if (k === 'fecha') g.fecha = t.value || hoyISO(); else if (k === 'hora') g.hora = t.value ? Number(t.value) : null;
  U.asAvisos = null; estadoAsDesdeBD(); vAsistencia();
});
document.addEventListener('input', ev => { const t = ev.target.closest?.('[data-asnota]'); if (t && U.as) { U.as.notas[t.dataset.asnota] = t.value; U.as.cambios = true; } });
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-asm],[data-astodos],#as-guardar,[data-asver],[data-asabrir],[data-ascerrar],[data-aswa],[data-ascorreo],[data-asxls]'); if (!b || !U.as || U.tab !== 'asistencia') return;
  const d = b.dataset, g = U.as;
  if (d.asm) { const id = b.closest('[data-asest]').dataset.asest; g.marcas[id] = d.asm === 'P' ? undefined : d.asm; if (d.asm === 'P') delete g.marcas[id]; g.cambios = true; return vAsistencia(); }
  if (d.astodos) { g.marcas = {}; g.notas = {}; g.cambios = true; return vAsistencia(); }
  if (b.id === 'as-guardar') return guardarAsis();
  if (d.asver != null) { U.asVer = d.asver || null; vAsistencia(); if (U.asVer) document.querySelector('.as-det')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (d.asabrir) { const s = D.asSes.find(x => x.id === d.asabrir); if (!s) return; if (g.cambios && !confirm('Tienes cambios sin guardar. ¿Abrir otra lista?')) return; Object.assign(g, { curso: s.curso_id, asig: s.asignatura_id, fecha: s.fecha, hora: s.hora || null }); U.asAvisos = null; estadoAsDesdeBD(); vAsistencia(); scrollTo(0, 0); return; }
  if (d.ascerrar) { U.asAvisos = null; return vAsistencia(); }
  if (d.ascorreo) { const it = U.asAvisos?.find(x => x.regId === d.ascorreo); if (it) await enviarAvisoAs(d.ascorreo, it); return; }
  if (d.asxls) { b.disabled = true; try { await excelAsis(); } catch (e) { toast(errorTxt(e)); } b.disabled = false; return; }
  if (d.aswa) {   // el enlace abre WhatsApp; aquí queda la evidencia
    const r = D.asis.find(y => y.id === d.aswa), e = estudiante(r?.estudiante_id); if (!r || !e) return;
    const M = mensajeAsis(e, r, D.asSes.find(s => s.id === r.sesion_id)), ahora = new Date().toISOString();
    try {
      const c = await q(sb.from('comunicados').insert({ estudiante_id: e.id, curso_id: e.curso_id, tipo_nombre: M.tipo, asunto: M.asunto, cuerpo: M.cuerpo, canal: 'whatsapp', destino: telefono(e.telefono) }).select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').single());
      D.coms.unshift(c); await q(sb.from('asistencia').update({ avisado_wa: ahora }).eq('id', r.id)); r.avisado_wa = ahora;
      setTimeout(() => { if (U.tab === 'asistencia') vAsistencia(); }, 300);
    } catch (err) { toast(errorTxt(err)); }
  }
});
// Estudiantes con 3 o más faltas o abandonos en los últimos 14 días (para «Hoy»)
function riesgoAsis() {
  if (!D.asisOk) return [];
  const lim = iso(new Date(Date.now() - 14 * 864e5)), ses = Object.fromEntries(D.asSes.filter(s => s.fecha >= lim).map(s => [s.id, s])), c = {};
  for (const r of D.asis) if (ses[r.sesion_id] && (r.estado === 'F' || r.estado === 'AB')) c[r.estudiante_id] = (c[r.estudiante_id] || 0) + 1;
  return Object.entries(c).filter(([, n]) => n >= 3).map(([id, n]) => ({ e: estudiante(id), n })).filter(x => x.e).sort((a, b) => b.n - a.n);
}

// ---------- HOY: lo primero que ve el docente al entrar ----------
function riesgoHoy() {
  if (!modulo('calificaciones')) return null;
  const faltan = D.cursos.filter(c => !D.notas[c.id]);
  if (faltan.length) {
    if (!U.hoyCargando) { U.hoyCargando = true; Promise.all(faltan.map(c => cargarNotas(c.id).catch(() => {}))).then(() => { U.hoyCargando = false; if (U.tab === 'hoy') vHoy(); }); }
    return undefined;
  }
  const ests = new Set(), cursos = new Set();
  for (const c of D.cursos) {
    const tmax = Math.max(0, ...D.actividades.filter(x => x.curso_id === c.id).map(x => x.trimestre || 0));
    if (!tmax) continue;
    for (const x of enRiesgo(c.id, tmax)) { ests.add(x.e.id); cursos.add(c.id); }
  }
  return { n: ests.size, cursos: cursos.size };
}
// Bienvenida para quien se registró solo: los primeros pasos, mientras no tenga cursos
function bienvenida() {
  if (!D.perfil.en_prueba || U.sinBienvenida || lsGet('bienvenida_ok')) return '';
  const dl = diasLicencia(), tieneCursos = D.cursos.length > 0, tieneEst = D.estudiantes.length > 0, envio = D.coms.length > 0;
  if (tieneCursos && tieneEst && envio && !BIENVENIDA) return '';
  const paso = (ok, t, attr) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${attr && !ok ? `<button class="enlace" ${attr}>${t}</button>` : t}</li>`;
  return `<div class="bienv"><div><b>¡Bienvenido/a a ZauLink!</b> Tienes ${dl != null && dl >= 0 ? `<b>${dl} día${dl === 1 ? '' : 's'}</b>` : 'unos días'} gratis del Plan ${esc(NOMBRE_PLAN[D.perfil.plan] || 'Pro')} para probar todo.</div>
   <ol>${paso(tieneCursos, 'Crea tu curso y tus asignaturas', 'data-tab="cursos"')}${paso(tieneEst, 'Agrega tu nómina (puedes pegarla desde Excel)', 'data-tab="cursos"')}${paso(envio, 'Envía tu primer comunicado o convocatoria', 'data-tab="panel"')}</ol>
   <div class="row" style="gap:8px">${puedePagar() ? '<button class="sm" data-irpago="">Ver planes y precios</button>' : ''}<button class="sm" data-bienv-cerrar="1" style="border:0">Ocultar</button></div></div>`;
}
document.addEventListener('click', ev => { if (ev.target.closest('[data-bienv-cerrar]')) { U.sinBienvenida = true; lsSet('bienvenida_ok', '1'); ev.target.closest('.bienv')?.remove(); } });

function vHoy() {
  const h = new Date(), hoy = hoyISO(), nombre = (D.perfil.nombre || '').replace(/^(lic|msc|mgs?|ing|dra?|prof)\.?\s+/i, '').split(/\s+/)[0];
  const saludo = h.getHours() < 12 ? 'Buenos días' : h.getHours() < 19 ? 'Buenas tardes' : 'Buenas noches';
  const citas = D.citasOk ? D.citas.filter(c => c.fecha === hoy && estudiante(c.estudiante_id)).sort(ordenCita) : [];
  const porMarcar = citasPorMarcar().filter(c => c.fecha < hoy);
  const sinConf = (D.convs || []).filter(v => 'recibido_en' in v && v.token && !v.recibido_en && (!v.fecha_reunion || v.fecha_reunion >= hoy));
  const porImprimir = convPendientes();
  const mes = iso(h).slice(0, 7), comsMes = D.coms.filter(c => String(c.creado).slice(0, 7) === mes);
  const riesgo = riesgoHoy();
  const sinEntregar = D.inst ? [...new Map(D.cursos.filter(c => c.inst_curso_id && !D.misEntregas[c.inst_curso_id]).map(c => [c.inst_curso_id, icurso(c.inst_curso_id)?.nombre || c.nombre])).values()] : [];
  const dl = diasLicencia();
  const pend = [
    ...(() => { const ra = riesgoAsis(); return ra.length ? [['naranja', `${ra.length} estudiante${ra.length > 1 ? 's' : ''} con 3 o más faltas en las últimas 2 semanas${ra.length <= 3 ? ': ' + ra.map(x => x.e.nombre.split(' ').slice(0, 2).join(' ')).join(', ') : ''}`, 'asistencia']] : []; })(),
    esAdmin() && pagosPendAdmin() && ['naranja', `Revisar ${pagosPendAdmin()} pago${pagosPendAdmin() > 1 ? 's' : ''} de docentes`, 'admin'],
    puedePagar() && licenciaOk() && dl != null && dl <= 15 && ['rojo', D.perfil.en_prueba ? `Tu prueba gratis termina ${dl <= 0 ? 'hoy' : `en ${dl} día${dl === 1 ? '' : 's'}`}: elige tu plan para seguir usando ZauLink` : `Tu licencia vence ${dl <= 0 ? 'hoy' : `en ${dl} día${dl === 1 ? '' : 's'}`}: renuévala para no perder el acceso`, 'pago'],
    ...sinEntregar.map(n => ['rojo', `Entregar tus notas al tutor de <b>${esc(n)}</b>`, 'notas']),
    porMarcar.length && ['naranja', `Marcar la asistencia de ${porMarcar.length} cita${porMarcar.length > 1 ? 's' : ''} pasada${porMarcar.length > 1 ? 's' : ''}`, 'atencion'],
    riesgo?.n && ['rojo', `Revisar ${riesgo.n} estudiante${riesgo.n > 1 ? 's' : ''} con promedio bajo ${f2(umbral())}`, 'notas'],
    porImprimir.length && ['verde', `Imprimir ${porImprimir.length} convocatoria${porImprimir.length > 1 ? 's' : ''} nueva${porImprimir.length > 1 ? 's' : ''}`, 'convir'],
    !D.cursos.length && ['naranja', 'Crea tu primer curso y agrega a tus estudiantes', 'cursos'],
  ].filter(Boolean);
  const recep = c => { const v = convDeCita(c); return v?.recibido_en ? '<span class="hoy-ok">✓ Recibió</span>' : v?.token && 'recibido_en' in v ? '<span class="hoy-sin">No la ha abierto</span>' : ''; };
  const tarjeta = (cls, tit, num, sub, tab) => `<button class="hoy-t ${cls}" data-${tab === 'convir' ? 'convir' : 'tab'}="${tab === 'convir' ? '1' : tab}"><span class="hoy-tt">${tit}</span><span class="hoy-n">${num}</span><span class="hoy-s">${sub}</span></button>`;
  const accesos = [
    ['mas1', 'Nuevo comunicado', 'Correo y WhatsApp', 'data-tab="panel"'],
    modulo('calificaciones') && ['notas', 'Calificaciones', 'Insumos, Excel y SIEE', 'data-tab="notas"'],
    porImprimir.length && ['impr', 'Imprimir convocatorias', `${porImprimir.length} por imprimir`, 'data-convir="1"'],
    D.inst && verConsolidado() && ['inst', 'Consolidado del tutor', 'Plan Institucional', 'data-tab="inst"'],
    ['atencion', 'Atención a padres', 'Citas y registro', 'data-tab="atencion"'],
  ].filter(Boolean).slice(0, 4);
  app.innerHTML = avisoLicencia() + `<div class="hoy">
  <div class="hoy-cab"><div><span class="hoy-fecha">${DIAS[h.getDay()]} ${h.getDate()} de ${MESES[h.getMonth()]}</span><h1>${nombre ? `${saludo}, ${esc(nombre)}` : 'Hoy'}</h1></div>
   <button class="pri hoy-nuevo" data-tab="panel">${ico('mas1', 18)}Nuevo comunicado</button></div>
  ${bienvenida()}
  <div class="hoy-tarjetas">
   ${tarjeta('negra', 'Te visitan hoy', citas.length, citas.length ? citas.map(c => esc(c.hora || '')).filter(Boolean).join(' · ') || 'hoy' : 'Sin citas para hoy', 'atencion')}
   ${riesgo === null ? '' : tarjeta(riesgo?.n ? 'riesgo' : '', 'Estudiantes en riesgo', riesgo === undefined ? '…' : riesgo.n, riesgo === undefined ? 'Calculando…' : riesgo.n ? `en ${riesgo.cursos} curso${riesgo.cursos > 1 ? 's' : ''}` : 'Ninguno bajo ' + f2(umbral()), 'notas')}
   ${(D.convs || []).some(v => 'recibido_en' in v) ? tarjeta('', 'Convocatorias sin recibir', sinConf.length, sinConf.length ? 'el representante aún no la abre' : 'Todas recibidas', 'atencion') : ''}
   ${tarjeta('', 'Comunicados este mes', comsMes.length, `${comsMes.filter(c => c.canal === 'whatsapp').length} por WhatsApp · ${comsMes.filter(c => c.canal === 'correo').length} por correo`, 'resumen')}
  </div>
  <div class="hoy-medio">
   <section class="panel"><h2>Citas de hoy</h2>
    ${citas.length ? citas.map(c => { const e = estudiante(c.estudiante_id); return `<div class="hoy-cita"><b>${esc(c.hora || '—')}</b><div><span class="hoy-quien">Representante de ${esc(e?.nombre || '')}</span><small>${esc(curso(e?.curso_id)?.nombre || '')}${c.motivo ? ' · ' + esc(c.motivo) : ''}</small></div>${recep(c)}</div>`; }).join('') : '<p class="sample" style="margin:0">Hoy no tienes citas con representantes.</p>'}
    <button class="sm" data-tab="atencion" style="justify-self:start">Ir a Atención a padres</button>
   </section>
   <section class="panel"><h2>Pendientes</h2>
    ${pend.length ? pend.map(([c, t, tab]) => `<button class="hoy-pend" ${tab === 'convir' ? 'data-convir="1"' : tab === 'pago' ? 'data-irpago=""' : `data-tab="${tab}"`}><span class="punto ${c}"></span><span>${t}</span></button>`).join('') : '<p class="sample" style="margin:0">✓ Todo al día.</p>'}
   </section>
  </div>
  <section class="hoy-accesos"><h2>Accesos rápidos</h2><div>${accesos.map(([i, t, s2, attr]) => `<button class="hoy-acc" ${attr}><span class="hoy-ai">${ico(i)}</span><span><b>${t}</b><small>${s2}</small></span></button>`).join('')}</div></section>
  </div>`;
}

// ---------- GUÍAS DE USO (aparecen la primera vez en cada pestaña; «?» las repite) ----------
const q1 = s => document.querySelector(s);
const GUIAS = {
  panel: { titulo: 'Comunicados', pasos: [
    { sel: () => q1('.pick .cursos'), t: 'Elige el curso', d: 'Toca el curso o paralelo con el que vas a trabajar.' },
    { sel: () => q1('#p-est'), t: 'Elige al estudiante', d: 'Al elegirlo, debajo ves los datos del representante: su correo y su WhatsApp.' },
    { sel: () => q1('#p-asig'), t: 'Tu asignatura', d: 'Elige la asignatura: se incluye en el mensaje que recibe el representante.' },
    { sel: () => q1('.acts > *'), t: 'Elige el comunicado', d: 'Cada tarjeta es un tipo de comunicado. Si pide fecha y hora (las convocatorias), llénalas: así la cita queda en «Atención a padres».' },
    { sel: () => q1('[data-send]'), t: 'Envía', d: '«Enviar correo» se lo manda al representante. Luego puedes tocar «WhatsApp» para enviar el mismo mensaje. Todo queda guardado en el Resumen.' },
  ] },
  notas: { titulo: 'Calificaciones', pasos: [
    { sel: () => q1('.notas .side .cursos'), t: 'Curso, asignatura y trimestre', d: 'Elige el curso, la asignatura y el trimestre. La nota del trimestre es 70 % formativa y 30 % sumativa, como pide el instructivo 2026.' },
    { sel: () => q1('#f-act'), t: 'Agrega un insumo', d: 'Elige la sección (primer parcial, segundo parcial o sumativas del período), escribe el nombre y toca «Agregar columna».' },
    { sel: () => q1('.cuadro') || q1('.notas .vacio'), t: 'Escribe las notas', d: 'Escribe cada nota y pasa a la siguiente con Enter. Se guarda sola y los promedios se calculan truncados, sin redondeo.' },
    { sel: () => q1('[data-addref]') || q1('.tnotas .grp'), t: 'Refuerzo y mejoras', d: '«+ Refuerzo pedagógico» agrega la columna de refuerzo del parcial (hasta 7,00). El botón + junto a la nota del examen registra la mejora.' },
    { sel: () => q1('[data-pegar]'), t: '¿Tus notas están en Excel?', d: 'Pega aquí la nota trimestral desde tu Excel: ZauLink reconoce a cada estudiante por su nombre.' },
    { sel: () => q1('[data-siee="tri"]'), t: 'Súbelas al SIEE', d: 'Copia las notas del trimestre y pégalas en el SIEE con el botón «ZauLink SIEE» de tu navegador: guarda y acepta por ti.' },
    { sel: () => q1('[data-ntri="A"]'), t: 'Año y supletorio', d: 'Aquí ves el promedio final de cada estudiante y registras el supletorio.' },
  ] },
  atencion: { titulo: 'Atención a padres', pasos: [
    { sel: () => q1('#app .panel h2'), t: 'Tus citas con representantes', d: 'Cada convocatoria con fecha y hora que envías desde Comunicados crea una cita aquí, sola.' },
    { sel: () => q1('.cita .acciones button') || q1('.cita') || q1('#app .panel:last-child'), t: 'Marca la asistencia', d: '«✓ Asistió» te deja anotar los acuerdos. «✗ No asistió» la marca. «Reprogramar» te lleva a enviar una nueva convocatoria.' },
    { sel: () => q1('.alerta-roja') || q1('#app .panel .sample'), t: '2 inasistencias seguidas', d: 'El estudiante se marca en rojo y corresponde el informe individualizado. Si el representante asiste, el conteo vuelve a cero.' },
    { sel: () => q1('[data-atnuevo="1"]'), t: 'Atención sin convocatoria', d: 'Si el representante llega por su cuenta, regístralo aquí para que todo quede en un solo registro.' },
    { sel: () => q1('[data-atdoc="registro"]'), t: 'Registro en PDF', d: 'Descarga tu registro de atención a representantes, listo para imprimir.' },
  ] },
  cursos: { titulo: 'Cursos y estudiantes', pasos: [
    { sel: () => q1('#f-curso'), t: 'Crea tus cursos', d: 'Escribe el curso o paralelo (por ejemplo, «1ro Electrónica A») y toca Agregar.' },
    { sel: () => q1('#f-asig'), t: 'Tus asignaturas', d: 'Agrega las asignaturas que dictas. Aparecen al enviar comunicados y en Calificaciones.' },
    { sel: () => q1('#f-est'), t: 'Agrega estudiantes', d: 'Uno por uno: nombre, representante, correo y WhatsApp.' },
    { sel: () => q1('#c-archivo'), t: 'O sube tu nómina en Excel', d: 'ZauLink reconoce las columnas aunque estén en otro orden y no duplica a los que ya están.' },
  ] },
  plantillas: { titulo: 'Plantillas', solo: () => !U.plTab || U.plTab === 'tipos', pasos: [
    { sel: () => q1('.side [data-ted]'), t: 'Tus tipos de comunicado', d: 'Toca uno para ver y editar su mensaje.' },
    { sel: () => q1('#t-cuerpo'), t: 'Edita el mensaje', d: 'Cambia el texto como quieras. Los datos entre llaves, como {estudiante}, se llenan solos al enviar.' },
    { sel: () => q1('.vars'), t: 'Inserta datos', d: 'Toca un dato para colocarlo donde está el cursor.' },
    { sel: () => q1('#t-nuevo'), t: 'Crea tus propias plantillas', d: 'Crea nuevos tipos de comunicado: 5 en el plan Básico y sin límite en el Pro.' },
  ] },
};
const guiasVistas = () => new Set([...(Array.isArray(D.perfil?.guias) ? D.perfil.guias : []), ...(() => { try { return JSON.parse(localStorage.getItem('zl-guias') || '[]'); } catch { return []; } })()]);
async function marcarGuia(tab) {
  const v = guiasVistas(); if (v.has(tab)) return; v.add(tab); const arr = [...v];
  try { localStorage.setItem('zl-guias', JSON.stringify(arr)); } catch {}
  if (D.perfil && 'guias' in D.perfil) { D.perfil.guias = arr; try { await q(sb.from('perfiles').update({ guias: arr }).eq('id', D.perfil.id)); } catch {} }
}
function programarGuia() {
  const g = GUIAS[U.tab], ayuda = $('guia-ayuda');
  const hay = g && (!g.solo || g.solo());
  if (ayuda) ayuda.hidden = !hay;
  if (!hay || U.guia || guiasVistas().has(U.tab)) return;
  if (U.tab === 'panel' && !D.cursos.length) return;
  clearTimeout(U.guiaT); U.guiaT = setTimeout(() => { if (!U.guia && GUIAS[U.tab] === g) iniciarGuia(U.tab); }, 600);
}
function iniciarGuia(tab) {
  const g = GUIAS[tab]; if (!g) return;
  const pasos = g.pasos.filter(p => p.sel());
  if (!pasos.length) return;
  U.guia = { tab, pasos, i: 0 }; pintarGuia();
}
function cerrarGuia() { const tab = U.guia?.tab; U.guia = null; $('guia')?.remove(); window.removeEventListener('resize', pintarGuia); if (tab) marcarGuia(tab); }
function pintarGuia() {
  const G = U.guia; if (!G) return;
  try { dibujarGuia(G); } catch (e) { console.error('Guía', e); dibujarGuia(G, true); }
}
function dibujarGuia(G, sinLuz) {
  const paso = G.pasos[G.i], el = sinLuz ? null : paso.sel();
  if (!el && !sinLuz) { if (G.i < G.pasos.length - 1) { G.i++; return pintarGuia(); } return cerrarGuia(); }
  // Algunas versiones de WebView (app de Android) no aceptan todas las opciones de scrollIntoView
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  if (el) try { el.scrollIntoView({ block: 'center' }); } catch { try { el.scrollIntoView(); } catch {} }
  const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0, height: 0 }, pad = 8, movil = innerWidth < 640;
  let caja = $('guia');
  if (!caja) { caja = document.createElement('div'); caja.id = 'guia'; document.body.appendChild(caja); window.addEventListener('resize', pintarGuia); }
  const hx = Math.max(4, r.left - pad), hy = Math.max(4, r.top - pad), hw = Math.min(innerWidth - 8, r.width + pad * 2), hh = Math.min(innerHeight - 8, r.height + pad * 2);
  const abajo = hy + hh + 230 < innerHeight;
  const posNube = movil ? 'left:12px;right:12px;bottom:12px' : `left:${Math.min(Math.max(12, hx), innerWidth - 392)}px;${abajo ? `top:${hy + hh + 14}px` : `bottom:${innerHeight - hy + 14}px`}`;
  caja.innerHTML = `${el ? `<div class="guia-luz" style="left:${hx}px;top:${hy}px;width:${hw}px;height:${hh}px"></div>` : '<div class="guia-fondo"></div>'}
   <div class="guia-nube${movil ? ' movil' : abajo ? ' abajo' : ' arriba'}" role="dialog" aria-modal="true" aria-labelledby="guia-t" style="${posNube}">
    <small>${esc(GUIAS[G.tab].titulo)} · ${G.i + 1} de ${G.pasos.length}</small>
    <b id="guia-t">${esc(paso.t)}</b>
    <p>${esc(paso.d)}</p>
    <div class="guia-bot"><button data-guia="saltar">Saltar guía</button><span></span>${G.i ? '<button data-guia="atras">Anterior</button>' : ''}<button class="pri" data-guia="sig">${G.i < G.pasos.length - 1 ? 'Siguiente' : 'Entendido'}</button></div>
   </div>`;
  try { caja.querySelector('[data-guia="sig"]').focus({ preventScroll: true }); } catch {}
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-guia], #guia-ayuda'); if (!b) return;
  ev.stopPropagation(); ev.preventDefault();
  if (b.id === 'guia-ayuda') { if (U.guia) cerrarGuia(); iniciarGuia(U.tab); return; }
  const a = b.dataset.guia, G = U.guia; if (!G) return;
  if (a === 'saltar') cerrarGuia();
  else if (a === 'atras') { G.i = Math.max(0, G.i - 1); pintarGuia(); }
  else if (G.i < G.pasos.length - 1) { G.i++; pintarGuia(); } else cerrarGuia();
}, true);
document.addEventListener('keydown', ev => { if (U.guia && ev.key === 'Escape') { ev.preventDefault(); cerrarGuia(); } }, true);
const avisoLicencia = () => licenciaOk() ? '' : D.perfil.en_prueba && D.perfil.activo && puedePagar() ? `<div class="aviso mal"><span><b>Tu prueba gratis terminó.</b> Tus datos siguen guardados. Elige tu plan para seguir enviando comunicados y registrando notas.</span><button class="pri sm" data-irpago="">Elegir mi plan</button></div>` : `<div class="aviso mal"><span><b>Tu licencia no está activa${D.perfil.licencia_hasta ? ' (venció el ' + esc(fechaCorta(D.perfil.licencia_hasta)) + ')' : ''}.</b> Puedes ver tus datos, pero no enviar ni modificar. ${puedePagar() ? '' : 'Comunícate con tu proveedor de ZauLink para renovarla.'}</span>${puedePagar() ? '<button class="pri sm" data-irpago="">Renovar ahora</button>' : ''}</div>`;

// ---------- ATENCIÓN A PADRES (citas con representantes) ----------
const ESTADO_CITA = { pendiente: 'Pendiente', asistio: 'Asistió', no_asistio: 'No asistió', reprogramada: 'Reprogramada' };
const hoyISO = () => iso(new Date());
const citasPorMarcar = () => (D.citas || []).filter(c => c.estado === 'pendiente' && c.fecha <= hoyISO() && estudiante(c.estudiante_id));
const ordenCita = (a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''));
// Inasistencias SEGUIDAS al final del historial del estudiante: si el representante asiste, el conteo vuelve a cero
function faltasSeguidas(estId) {
  const run = [];
  for (const c of D.citas.filter(c => c.estudiante_id === estId).sort(ordenCita)) {
    if (c.estado === 'asistio') run.length = 0; else if (c.estado === 'no_asistio') run.push(c);
  }
  return run;
}
const fechaCita = c => `${diaReunion(c.fecha)}${c.hora ? ', ' + c.hora : ''}`;
async function agregarCita(t, e) {
  if (!D.citasOk || !esConvocatoria(t)) return;
  const x = exDe(t.id); if (!x.fecha_reunion || !x.hora_reunion) return;
  if (D.citas.some(c => c.estudiante_id === e.id && c.fecha === x.fecha_reunion && c.hora === x.hora_reunion && c.estado !== 'reprogramada')) return;
  try {
    const fila = await q(sb.from('citas').insert({ estudiante_id: e.id, motivo: t.nombre, asignatura: U.asig || '', fecha: x.fecha_reunion, hora: x.hora_reunion, estado: 'pendiente', origen: 'convocatoria' }).select().single());
    D.citas.unshift(fila);
    if (U.reprog && U.reprog.est === e.id) {
      await q(sb.from('citas').update({ estado: 'reprogramada' }).eq('id', U.reprog.id));
      const v = D.citas.find(c => c.id === U.reprog.id); if (v) v.estado = 'reprogramada';
      U.reprog = null;
    }
  } catch {}
}
async function marcarCita(id, estado, acuerdos) {
  const c = D.citas.find(x => x.id === id); if (!c) return;
  const cambios = { estado }; if (acuerdos != null) cambios.acuerdos = acuerdos;
  try { await q(sb.from('citas').update(cambios).eq('id', id)); Object.assign(c, cambios); }
  catch (err) { toast(errorTxt(err)); return; }
  const e = estudiante(c.estudiante_id);
  if (estado === 'no_asistio' && faltasSeguidas(c.estudiante_id).length >= 2) toast(`⚠ ${e?.nombre || 'El representante'}: 2 inasistencias seguidas. Corresponde el informe individualizado.`);
  else toast(estado === 'asistio' ? '✓ Atención registrada' : estado === 'no_asistio' ? 'Marcado: no asistió' : 'Cita actualizada');
}
function filaCita(c, conAcciones = true) {
  const e = estudiante(c.estudiante_id); if (!e) return '';
  const rojo = faltasSeguidas(e.id).length >= 2;
  return `<div class="cita ${c.estado}${rojo ? ' roja' : ''}">
   <div class="cita-q"><b>${esc(c.hora || '—')}</b><span>${esc(fechaCorta(c.fecha))}</span></div>
   <div class="cita-d"><b>${esc(e.nombre)}</b> · ${esc(curso(e.curso_id)?.nombre || '')}<br><small>Representante: ${esc(e.representante || 'sin registrar')} · ${esc(c.motivo || 'Atención')}${c.asignatura ? ' · ' + esc(c.asignatura) : ''}</small>
    ${c.origen === 'convocatoria' && recepcionHTML(convDeCita(c)) ? `<br>${recepcionHTML(convDeCita(c))}` : ''}
    ${c.acuerdos ? `<br><small><b>Acuerdos:</b> ${esc(c.acuerdos)}</small>` : ''}
    ${U.citaAc === c.id ? `<div class="grid1" style="margin-top:8px"><label>Acuerdos u observaciones (opcional)<textarea id="cita-acuerdos" rows="3" placeholder="Ej.: Se comprometió a revisar las tareas cada día.">${esc(c.acuerdos || '')}</textarea></label><div class="row"><button class="pri sm" data-citaok="${c.id}">Guardar: asistió</button><button class="sm" data-citacancel="1">Cancelar</button></div></div>` : ''}</div>
   <div class="acciones">${c.estado === 'pendiente' && conAcciones && U.citaAc !== c.id ? `<button class="sm pri" data-cita="${c.id}|asistio">✓ Asistió</button><button class="sm" data-cita="${c.id}|no_asistio">✗ No asistió</button>${c.origen === 'convocatoria' ? `<button class="sm" data-reprog="${c.id}">Reprogramar</button>` : ''}`
     : c.estado !== 'pendiente' ? `<span class="estado ${c.estado === 'asistio' ? 'si' : c.estado === 'no_asistio' ? 'no' : ''}">${ESTADO_CITA[c.estado]}</span>` : ''}</div>
  </div>`;
}
// Aviso en Comunicados: quién viene hoy y qué citas pasadas faltan por marcar
function bannerCitas() {
  if (!D.citasOk) return '';
  const hoy = D.citas.filter(c => c.fecha === hoyISO() && estudiante(c.estudiante_id)).sort(ordenCita);
  const atras = citasPorMarcar().filter(c => c.fecha < hoyISO()).sort(ordenCita);
  if (!hoy.length && !atras.length) return '';
  return `<div class="panel citas-hoy">
   ${hoy.length ? `<h2>Hoy te visitan ${hoy.length} representante${hoy.length > 1 ? 's' : ''}</h2>${hoy.map(c => filaCita(c)).join('')}` : ''}
   ${atras.length ? `<h3 style="margin:6px 0 0">Pendientes de marcar (${atras.length})</h3><p class="sample" style="margin:0">Citas de días anteriores: marca si el representante asistió.</p>${atras.slice(0, 4).map(c => filaCita(c)).join('')}${atras.length > 4 ? `<button class="sm" data-tab="atencion">Ver las ${atras.length} en Atención a padres</button>` : ''}` : ''}
  </div>`;
}
// Trae como citas las convocatorias enviadas antes de existir «Atención a padres»:
// de la tabla de convocatorias (fecha y hora exactas) y del texto de los comunicados de tipo convocatoria.
function convocatoriasAntiguas() {
  const ya = new Set(D.citas.map(c => c.comunicado_id).filter(Boolean));
  // Solo lo enviado antes de la primera cita creada automáticamente (lo posterior ya tiene su cita)
  const inicio = D.citas.filter(c => c.origen === 'convocatoria' && !c.comunicado_id).map(c => String(c.creado)).sort()[0] || '9999';
  return D.coms.filter(h => h.estudiante_id && estudiante(h.estudiante_id) && !ya.has(h.id) && !String(h.id).startsWith('tmp') && String(h.creado) < inicio && esConvocatoria(tipo(h.tipo_id)));
}
function fechaDeTexto(txt) {
  const t = norm(txt), meses = MESES.map(m => norm(m));
  const m = t.match(new RegExp(`(?:${DIAS.map(norm).join('|')}),?\\s+(\\d{1,2})\\s+de\\s+(${meses.join('|')})(?:\\s+(?:de|del)\\s+(\\d{4}))?`));
  if (!m) return null;
  const h = t.slice(m.index).match(/\b([01]?\d|2[0-3])[:h.](\d{2})\b/);
  return { d: Number(m[1]), mes: meses.indexOf(m[2]) + 1, anio: m[3] ? Number(m[3]) : null, hora: h ? `${h[1].padStart(2, '0')}:${h[2]}` : '' };
}
async function importarConvocatorias() {
  const lista = convocatoriasAntiguas();
  await cargarTextos(lista.map(h => h.id));
  const claves = new Set(D.citas.map(c => [c.estudiante_id, c.fecha, c.hora].join('|')));
  const filas = []; let sinFecha = 0;
  for (const h of lista.sort((a, b) => String(a.creado).localeCompare(String(b.creado)))) {
    const conv = (D.convs || []).find(c => c.estudiante_id === h.estudiante_id && c.tipo_id === h.tipo_id && String(c.creado || '').slice(0, 10) === String(h.creado).slice(0, 10));
    let fecha = conv?.fecha_reunion, hora = conv?.hora_reunion || '';
    if (!fecha) {
      const f = fechaDeTexto(U.textos?.[h.id]?.cuerpo || '');
      if (!f) { sinFecha++; continue; }
      const env = new Date(h.creado); let anio = f.anio || env.getFullYear();
      if (!f.anio && f.mes < env.getMonth() + 1) anio++;   // reunión en enero enviada en diciembre
      fecha = `${anio}-${String(f.mes).padStart(2, '0')}-${String(f.d).padStart(2, '0')}`; hora = f.hora;
    }
    const k = [h.estudiante_id, fecha, hora].join('|');
    if (claves.has(k)) continue; claves.add(k);
    filas.push({ estudiante_id: h.estudiante_id, comunicado_id: h.id, motivo: h.tipo_nombre || tipo(h.tipo_id)?.nombre || 'Convocatoria', fecha, hora, estado: 'pendiente', origen: 'convocatoria' });
  }
  for (let i = 0; i < filas.length; i += 100) { const r = await q(sb.from('citas').insert(filas.slice(i, i + 100)).select()); D.citas.push(...r); }
  U.importadas = true;
  toast(filas.length ? `✓ Se trajeron ${filas.length} convocatorias. Marca si el representante asistió.${sinFecha ? ` (${sinFecha} sin fecha reconocible)` : ''}` : 'No había convocatorias anteriores nuevas por traer.');
}
function vAtencion() {
  if (U.atDoc) return vAtencionDoc();
  if (!D.citasOk) { app.innerHTML = avisoLicencia() + `<div class="panel"><h2>Atención a padres</h2><p>Para usar esta sección, ejecuta <b>supabase/15_atencion_padres.sql</b> en Supabase (una sola vez) y vuelve a entrar.</p></div>`; return; }
  const f = U.atF || (U.atF = { curso: '', est: '', estado: '' });
  const ests = D.estudiantes.filter(e => !f.curso || e.curso_id === f.curso);
  const lista = D.citas.filter(c => estudiante(c.estudiante_id) && (!f.curso || estudiante(c.estudiante_id).curso_id === f.curso) && (!f.est || c.estudiante_id === f.est) && (!f.estado || c.estado === f.estado))
    .sort((a, b) => ordenCita(b, a));
  const rojos = [...new Set(D.citas.map(c => c.estudiante_id))].map(id => ({ e: estudiante(id), run: faltasSeguidas(id) })).filter(x => x.e && x.run.length >= 2 && (!f.curso || x.e.curso_id === f.curso));
  const porMarcar = citasPorMarcar().length;
  const nuevo = U.atNuevo ? `<form id="f-atencion" class="panel grid1">
    <h3 style="margin:0">Registrar atención sin convocatoria</h3>
    <div class="campos4"><label>Curso<select id="at-curso">${D.cursos.map(c => `<option value="${c.id}" ${c.id === (U.atCur || D.cursos[0]?.id) ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
     <label>Estudiante<select id="at-est" required><option value="">Elige</option>${estDe(U.atCur || D.cursos[0]?.id).map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label>
     <label>Fecha<input type="date" id="at-fecha" value="${hoyISO()}" required></label><label>Hora<input type="time" id="at-hora"></label></div>
    <label>Motivo<input id="at-motivo" placeholder="Ej.: El representante se acercó a consultar las notas" required></label>
    <label>Acuerdos u observaciones<textarea id="at-acuerdos" rows="3"></textarea></label>
    <div class="row"><button class="pri">Guardar atención</button><button type="button" data-atnuevo="0">Cancelar</button></div>
   </form>` : '';
  app.innerHTML = avisoLicencia() + `<div class="panel">
   <h2>Atención a padres</h2>
   <p class="sample" style="margin:0">Cada convocatoria con fecha y hora que envías se registra aquí. Marca si el representante asistió y anota los acuerdos. Con <b>2 inasistencias seguidas</b> el estudiante se marca en rojo y corresponde el informe individualizado; si el representante asiste, el conteo vuelve a cero.</p>
   <div class="row">
    <button class="pri" data-atnuevo="1">Registrar atención sin convocatoria</button>
    <button data-atdoc="registro">Descargar registro (PDF)${esPro() ? '' : ' ' + CANDADO}</button>
    ${!U.importadas && convocatoriasAntiguas().length ? `<button data-atimportar="1">Traer convocatorias enviadas antes</button>` : ''}
   </div>
   <div class="campos4">
    <label>Curso<select id="atf-curso"><option value="">Todos</option>${D.cursos.map(c => `<option value="${c.id}" ${c.id === f.curso ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
    <label>Estudiante<select id="atf-est"><option value="">Todos</option>${ests.map(e => `<option value="${e.id}" ${e.id === f.est ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>
    <label>Estado<select id="atf-estado"><option value="">Todos</option>${Object.entries(ESTADO_CITA).map(([k, l]) => `<option value="${k}" ${k === f.estado ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   </div>
   ${porMarcar ? `<p style="margin:0"><b>${porMarcar}</b> cita${porMarcar > 1 ? 's' : ''} de hoy o días anteriores por marcar.</p>` : ''}
  </div>
  ${nuevo}
  ${rojos.length ? `<div class="panel alerta-roja"><h2>Corresponde informe individualizado</h2>${rojos.map(({ e, run }) => `<div class="rfila"><div><b>${esc(e.nombre)}</b> · ${esc(curso(e.curso_id)?.nombre || '')}<br><small>${run.length} inasistencias seguidas del representante: ${run.map(fechaCita).map(esc).join(' · ')}</small></div>
    <div class="acciones"><button class="sm pri" data-atdoc="informe|${e.id}">Hacer informe individualizado${esPro() ? '' : ' ' + CANDADO}</button>${verCPP() ? `<button class="sm" data-atinst="${e.id}">Con el formato de mi institución</button>` : ''}</div></div>`).join('')}</div>` : ''}
  <div class="panel">
   <h2>Citas (${lista.length})</h2>
   ${lista.length ? lista.map(c => filaCita(c)).join('') : '<p class="vacio">Aún no hay citas. Se crean solas cuando envías una convocatoria con fecha y hora desde «Comunicados», o puedes registrar una atención aquí.</p>'}
  </div>`;
}
// Documentos para imprimir o guardar en PDF: registro de atención e informe por inasistencias
function vAtencionDoc() {
  const p = D.perfil, F = formato(), [tipoDoc, estId] = U.atDoc.split('|');
  const cab = `<header class="inf-cab">${F.logo ? `<img class="inf-logo" src="${esc(F.logo)}" alt="">` : ''}<div><b>${esc(p.institucion || '')}</b><br><small>${esc(p.lugar || '')}</small></div></header>`;
  let cuerpo = '';
  if (tipoDoc === 'registro') {
    const f = U.atF || {};
    const lista = D.citas.filter(c => estudiante(c.estudiante_id) && (!f.curso || estudiante(c.estudiante_id).curso_id === f.curso) && (!f.est || c.estudiante_id === f.est) && (!f.estado || c.estado === f.estado)).sort(ordenCita);
    cuerpo = `<h1>Registro de atención a representantes</h1>
     <p>Docente: <b>${esc(p.nombre || '')}</b>${f.curso ? ` · Curso: <b>${esc(curso(f.curso)?.nombre || '')}</b>` : ''} · Emitido el ${esc(fechaLarga())}</p>
     <table class="reg-at"><thead><tr><th>Fecha</th><th>Estudiante</th><th>Representante</th><th>Motivo</th><th>Asistencia</th><th>Acuerdos u observaciones</th></tr></thead><tbody>
     ${lista.map(c => { const e = estudiante(c.estudiante_id); return `<tr><td>${esc(fechaCorta(c.fecha))}${c.hora ? '<br>' + esc(c.hora) : ''}</td><td>${esc(e.nombre)}<br><small>${esc(curso(e.curso_id)?.nombre || '')}</small></td><td>${esc(e.representante || '')}</td><td>${esc(c.motivo || '')}${c.origen === 'manual' ? '<br><small>(sin convocatoria)</small>' : recepcionTxt(convDeCita(c)) ? `<br><small>${esc(recepcionTxt(convDeCita(c)))}</small>` : ''}</td><td>${ESTADO_CITA[c.estado]}</td><td>${esc(c.acuerdos || '')}</td></tr>`; }).join('') || '<tr><td colspan="6">Sin registros.</td></tr>'}
     </tbody></table>`;
  } else {
    const e = estudiante(estId), run = faltasSeguidas(estId), todas = D.citas.filter(c => c.estudiante_id === estId).sort(ordenCita);
    cuerpo = `<h1>Informe individualizado por inasistencia del representante</h1>
     <p>Estudiante: <b>${esc(e?.nombre || '')}</b> · Curso: <b>${esc(curso(e?.curso_id)?.nombre || '')}</b><br>Representante: <b>${esc(e?.representante || '')}</b> · Docente: <b>${esc(p.nombre || '')}</b><br>Fecha: ${esc(fechaLarga())}</p>
     <p>Se informa que el/la representante legal del estudiante no asistió a ${run.length} convocatorias seguidas realizadas por el/la docente, a pesar de haber sido notificado/a por los canales institucionales (correo electrónico o WhatsApp)${(() => { const n = run.filter(c => convDeCita(c)?.recibido_en).length; return n ? `, y de haber confirmado la recepción de ${n === run.length && n > 1 ? 'todas ellas' : n === 1 && run.length === 1 ? 'la convocatoria' : n + ' de ellas'} mediante el enlace enviado` : ''; })()}, conforme al Art. 13, lit. c de la LOEI, que establece el deber de los representantes de «atender los llamados y requerimientos de los profesores y autoridades de los planteles».</p>
     <table class="reg-at"><thead><tr><th>Fecha y hora de la convocatoria</th><th>Motivo</th><th>Recepción de la convocatoria</th><th>Asistencia</th></tr></thead><tbody>
     ${todas.map(c => `<tr><td>${esc(fechaCita(c))}</td><td>${esc(c.motivo || '')}${c.asignatura ? ' · ' + esc(c.asignatura) : ''}</td><td>${esc(recepcionTxt(convDeCita(c)).replace(/^✓ /, '') || '—')}</td><td>${ESTADO_CITA[c.estado]}</td></tr>`).join('')}
     </tbody></table>
     <p><b>Acciones sugeridas:</b> comunicar el caso al docente tutor y al Departamento de Consejería Estudiantil (DECE) para el seguimiento correspondiente, y registrar una nueva convocatoria con la intervención de la autoridad institucional.</p>
     <textarea id="at-obs" rows="4" placeholder="Observaciones adicionales (se imprimen si las escribes)"></textarea>`;
  }
  app.innerHTML = `<div class="row noprint" style="margin-bottom:12px"><button data-atvolver="1">← Volver</button><button class="pri" data-atimprimir="1">Imprimir o guardar en PDF</button></div>
   <article class="informe">${cab}${cuerpo}
    <div class="inf-firmas" style="margin-top:56px"><div><div style="border-top:1px solid #000;width:240px;margin-top:40px"></div><b>${esc(p.nombre || '')}</b><br><small>Docente</small></div></div>
   </article>`;
}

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
  camposDe(t).forEach(k => {
    if (k === 'asignatura') { if (!U.asig) f.push('elige la asignatura arriba'); }
    else { const v = x[k]; if (!v || (Array.isArray(v) && !v.length)) f.push('elige ' + CAMPOS[k].toLowerCase()); }
  });
  return f;
}
function mensaje(t) {
  const e = alumno(), v = valores(t), asunto = llenar(t.asunto, v), cuerpo = llenar(t.cuerpo, v);
  const correo = correoOk(e?.correo) ? e.correo.trim() : '', tel = telefono(e?.telefono);
  let waTxt = cuerpo;
  if (usaEnlaceConv(t, e)) { const tk = tokenConv(t, e); waTxt += `\n\n📄 Vea la citación y confirme que la recibió aquí: ${enlaceConv(tk)}\n(Enlace válido hasta el ${fechaInput(tk.vence).replace(/^\S+ /, '')})`; }
  return { asunto, cuerpo, correo, tel, h: hash((e?.id || '') + t.id + asunto + cuerpo),
    wa: tel ? `https://wa.me/${tel}?text=${encodeURIComponent(waTxt)}` : '', waTxt };
}

// Comunicados en acordeón: se abre uno a la vez y queda abierto aunque cambie el estudiante
const accAb = (id, forzar) => (U.accAbierto === id || forzar) ? 'open' : '';
document.addEventListener('toggle', ev => {
  const d = ev.target; if (!d.dataset?.acc) return;
  if (d.open) { U.accAbierto = d.dataset.acc; document.querySelectorAll('details[data-acc][open]').forEach(o => { if (o !== d) o.open = false; }); }
  else if (U.accAbierto === d.dataset.acc) U.accAbierto = null;
}, true);
function fila(t, e) {
  const x = exDe(t.id), f = e ? faltantes(t) : [], M = e ? mensaje(t) : null, ok = e && !f.length && licenciaOk(), n = e ? conteo(e.id, t.id) : 0;
  const campos = camposDe(t).filter(k => k !== 'asignatura').map(k => {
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
  return `<details class="acc ${hecho ? 'hecho' : ''}" data-acc="${t.id}" ${accAb(t.id, hecho || enviando)}>
   <summary class="acc-h"><h3>${esc(t.nombre)}</h3>${n ? `<span class="badge">${n} registrado${n > 1 ? 's' : ''}</span>` : ''}</summary><div class="acc-b">
   ${campos ? `<div class="flds">${campos}</div>` : ''}
   <div class="acciones">
    <button class="pri" data-send="${t.id}" ${ok && M.correo && !enviando ? '' : 'disabled'}>${enviando ? 'Enviando…' : 'Enviar correo'}</button>
    <a class="btn wa" data-wa="${t.id}" href="${esc(ok && M.wa || '#')}" target="_blank" rel="noopener" aria-disabled="${!(ok && M.wa)}">WhatsApp</a>
    <button class="sm" data-ver="${t.id}">${U.ver === t.id ? 'Ocultar mensaje' : 'Ver mensaje'}</button>
    ${e && verCPP() && esConvocatoria(t) ? (convPendientes().some(c => c.estudiante_id === e.id && c.tipo_id === t.id && c.fecha_reunion === x.fecha_reunion && c.hora_reunion === x.hora_reunion)
      ? '<span class="sample">🖨 En la lista para imprimir</span>' : `<button class="sm" data-convadd="${t.id}" ${ok ? '' : 'disabled'}>Agregar a impresión</button>`) : ''}
   </div>
   ${hecho ? `<p class="okmsg">✓ ${esc(U.ultimoTxt || 'Listo.')}</p>` : ''}
   ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
   ${U.ver === t.id && e ? `<pre class="prev">${esc(M.asunto + '\n\n' + M.cuerpo)}</pre>${M.waTxt !== M.cuerpo ? `<p class="sample">Por WhatsApp se agrega al final el enlace de descarga de la citación (válido ${DIAS_ENLACE} días).</p>` : ''}` : ''}
  </div></details>`;
}

// Tarjeta del aviso de bajo rendimiento en Comunicados (usa las notas del estudiante)
function filaAlertaNotas(e) {
  const tp = D.tipos.find(x => x.clave === 'alerta_notas'); if (!tp) return '';
  if (!modulo('calificaciones')) return `<article class="acc acc-pro"><div class="acc-h"><h3>${esc(tp.nombre)} ${CANDADO}</h3></div><p class="sample" style="margin:0">Envía al representante el promedio y las notas del estudiante cuando está bajo la nota mínima.</p><div class="acciones"><button class="sm" data-verpro="1">Disponible en el Plan Pro</button></div></article>`;
  if (e && !D.notas[e.curso_id]) { cargarNotas(e.curso_id).then(() => U.tab === 'panel' && vPanel()).catch(() => {}); return `<article class="acc"><h3>${esc(tp.nombre)}</h3><p class="sample">Cargando notas…</p></article>`; }
  const t = U.alTri || U.nTri || 1, aId = D.asignaturas.find(x => x.nombre === U.asig)?.id;
  const M = e && aId ? mensajeAlerta(e, aId, t) : null, r = M?.r;
  let nota = '';
  if (!e) nota = 'Elige un estudiante.';
  else if (!aId) nota = 'Falta: elige la asignatura arriba.';
  else if (!r) nota = `No tiene notas en ${asignatura(aId)?.nombre || 'esta asignatura'} en el ${t}.º trimestre.`;
  else if (!M.correo && !M.tel) nota = 'Este representante no tiene correo ni teléfono.';
  const ok = e && aId && r && licenciaOk(), al = e && aId ? alertaDe(e.id, aId, t) : null;
  return `<details class="acc ${U.ultimo === 'alerta' && e ? 'hecho' : ''}" data-acc="alerta" ${accAb('alerta', (U.ultimo === 'alerta' && e) || U.enviando === 'alerta')}>
   <summary class="acc-h"><h3>${esc(tp.nombre)}</h3>${al ? `<span class="badge">ya enviado</span>` : ''}</summary><div class="acc-b">
   <div class="flds"><div class="fld wide"><b>Trimestre</b><div class="quick">${[1, 2, 3].map(n => `<button data-altri="${n}" aria-pressed="${n === t}">${n}.º</button>`).join('')}</div></div></div>
   ${r ? `<p style="margin:0">Promedio: <b class="${r.p < umbral() ? 'bajo' : ''}">${f2(r.p)}</b> de 10 (${r.n} nota${r.n > 1 ? 's' : ''})${r.p >= umbral() ? ' · <span class="sample">No está bajo la nota mínima, pero puedes enviarlo igual.</span>' : ''}</p>` : ''}
   <div class="acciones">
    <button class="pri" data-alsend="${e?.id || ''}|${aId || ''}|${t}" ${ok && M.correo && U.enviando !== 'alerta' ? '' : 'disabled'}>${U.enviando === 'alerta' ? 'Enviando…' : 'Enviar correo'}</button>
    <a class="btn wa" data-alertawa="${e?.id || ''}|${aId || ''}|${t}" href="${esc(ok && M.wa || '#')}" target="_blank" rel="noopener" aria-disabled="${!(ok && M.wa)}">WhatsApp</a>
    <button class="sm" data-ver="alerta">${U.ver === 'alerta' ? 'Ocultar mensaje' : 'Ver mensaje'}</button>
   </div>
   ${U.ultimo === 'alerta' && e ? `<p class="okmsg">✓ ${esc(U.ultimoTxt || 'Listo.')}</p>` : ''}
   ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
   ${U.ver === 'alerta' && M && r ? `<pre class="prev">${esc(M.asunto + '\n\n' + M.cuerpo)}</pre>` : ''}
  </div></details>`;
}

function vPanel() {
  const c = curso(U.cursoId), e = alumno();
  const correo = correoOk(e?.correo) ? e.correo.trim() : '', tel = telefono(e?.telefono);
  if (!D.cursos.length) { app.innerHTML = avisoLicencia() + `<div class="panel"><h2>Bienvenido a ZauLink</h2><p>Empieza creando tus cursos y cargando tu nómina en <b>Cursos y estudiantes</b>, y completa tus datos en <b>Mi perfil</b>.</p><button class="pri" data-tab="cursos" style="justify-self:start">Crear mis cursos</button></div>`; return; }
  app.innerHTML = avisoLicencia() + bannerCitas() + `<section class="reg">
  <div class="pick">
   <h2>Comunicados</h2>
   <div><b class="lbl">Curso / paralelo</b><div class="cursos">${D.cursos.map(x => `<button data-cursel="${x.id}" aria-pressed="${x.id === U.cursoId}">${esc(x.nombre)}</button>`).join('')}</div></div>
   <label>Estudiante<select id="p-est"><option value="">Elige un estudiante</option>${estDe(U.cursoId).map(x => { const n = conteo(x.id); return `<option value="${x.id}" ${x.id === U.estId ? 'selected' : ''}>${esc(x.nombre)}${grupoDe(x) ? ` (${esc(grupoDe(x).s)})` : ''}${n ? ` · ${n} novedad${n > 1 ? 'es' : ''}` : ''}</option>`; }).join('')}</select></label>
   <label>Asignatura / módulo<select id="p-asig"><option value="">${D.asignaturas.length ? 'Elige la asignatura' : 'Agrega asignaturas en «Cursos y estudiantes»'}</option>${D.asignaturas.map(a => `<option ${a.nombre === U.asig ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>
   <div class="contacto">${e ? `${grupoDe(e) ? `<span>${chipG(e, true)}</span>` : ''}${D.asisOk && textoAsis(resumenAsis(e.id)) ? `<span><b>Asistencia:</b> ${esc(textoAsis(resumenAsis(e.id)))}</span>` : ''}<span><b>Representante:</b> ${esc(e.representante || 'sin registrar')}</span><span><b>Correo:</b> ${esc(correo || 'sin registrar')}</span><span><b>WhatsApp:</b> ${esc(tel ? '+' + tel : 'sin registrar')}</span>` : '<span>Elige un estudiante para ver los datos de su representante.</span>'}</div>
   ${verCPP() && convPendientes().length ? `<button class="conv-aviso" data-convir="1">🖨 ${convPendientes().length} convocatoria${convPendientes().length === 1 ? '' : 's'} por imprimir · Ver e imprimir</button>` : ''}
   <p class="sample">${gmailActivo() ? `Se envían desde tu Gmail (${esc(U.correo.email)}) · ` : ''}<b>Correos de hoy: ${correosHoy()} de ${limiteCorreos()}</b>${esPro() || gmailActivo() ? '' : ' (plan Básico)'} · WhatsApp sin límite.</p>
   <p class="sample">Toca «Enviar correo» en el comunicado que corresponda; luego, si quieres, «WhatsApp» para enviar el mismo mensaje. Todo queda registrado en el Resumen.</p>
  </div>
  <div class="acts">${(D.tipos.filter(t => t.activo !== false && t.clave !== 'alerta_notas').map(t => fila(t, e)).join('') || '<p class="vacio">No tienes tipos de comunicado. Créalos en «Plantillas».</p>') + filaAlertaNotas(e)}</div>
  </section>`;
}

async function enviarCorreo(t) {
  const e = alumno(), M = mensaje(t);
  if (U.enviados[M.h]) { toast('Este mismo comunicado ya se envió.'); return; }
  U.enviando = t.id; vPanel();
  try {
    const r = await api('/api/enviar', { estudiante_id: e.id, tipo_id: t.id, asunto: M.asunto, cuerpo: M.cuerpo, conv_token: usaEnlaceConv(t, e) ? tokenConv(t, e).token : undefined });
    U.enviados[M.h] = 1;
    if (!r.repetido) D.coms.unshift({ id: r.id || 'tmp' + Date.now(), estudiante_id: e.id, curso_id: e.curso_id, tipo_id: t.id, tipo_nombre: t.nombre, canal: 'correo', destino: r.destino, creado: new Date().toISOString() });
    if (!r.repetido) { await agregarConv(t, e, true); await agregarCita(t, e); }
    U.ultimo = t.id; U.ultimoTxt = r.repetido ? 'Ya se había enviado hace poco; no se repitió.' : `Correo enviado a ${r.destino}${r.via === 'gmail' ? ' desde tu Gmail' : ''}.` + (M.tel ? ' Toca WhatsApp para enviarlo también por ahí.' : '');
    if (r.aviso) { toast(r.aviso); cargarCorreo(); }
    toast(r.repetido ? 'Ya estaba enviado' : `Enviado · ${t.nombre}: ${conteo(e.id, t.id)} en total`);
  } catch (err) {
    toast(errorTxt(err));
  } finally {
    U.enviando = null; vPanel();
  }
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
    await agregarConv(t, e, true); await agregarCita(t, e);
  } catch { delete U.enviados[M.h]; }
  setTimeout(vPanel, 0);
}

// ---------- RESUMEN ----------
// Texto completo de los comunicados (se trae de la base solo cuando se pide: respaldo de lo enviado)
async function cargarTextos(ids) {
  U.textos = U.textos || {};
  const faltan = [...new Set(ids)].filter(id => id && !String(id).startsWith('tmp') && !U.textos[id]);
  for (let i = 0; i < faltan.length; i += 100) {
    const r = await q(sb.from('comunicados').select('id,asunto,cuerpo,destino').in('id', faltan.slice(i, i + 100)));
    r.forEach(x => U.textos[x.id] = x);
  }
}
const medioTxt = h => h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo';
function mensajeCompleto(h) {
  if (String(h.id).startsWith('tmp')) return '<div class="msg-full"><p class="sample">Recarga la página para ver este mensaje.</p></div>';
  const x = U.textos?.[h.id];
  if (!x) return '<div class="msg-full"><p class="sample">Cargando…</p></div>';
  return `<div class="msg-full"><div class="sample">${esc(medioTxt(h))} · para ${esc(x.destino || '—')}</div>${x.asunto ? `<b>${esc(x.asunto)}</b>` : ''}<pre>${esc(x.cuerpo || '(sin texto)')}</pre></div>`;
}
// Resumen por estudiante: buscador, filtro y acordeón con el detalle de cada uno
function resPorEstudiante(ests) {
  const con = ests.filter(e => conteo(e.id)), filtro = U.resFiltro ?? (con.length ? 'con' : 'todos');
  let lista = U.resEst ? ests.filter(e => e.id === U.resEst) : filtro === 'con' ? con : ests;
  if (U.resOrden === 'mas') lista = lista.slice().sort((a, b) => conteo(b.id) - conteo(a.id) || a.nombre.localeCompare(b.nombre, 'es'));
  const nomT = h => tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado';
  const fecha = h => { const d = new Date(h.creado); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
  const item = e => {
    const coms = D.coms.filter(h => h.estudiante_id === e.id), tot = coms.length;
    const porT = {}; coms.forEach(h => { porT[nomT(h)] = (porT[nomT(h)] || 0) + 1; });
    const chips = Object.entries(porT).sort((a, b) => b[1] - a[1]);
    const abierto = U.resAb === e.id || U.resEst === e.id;
    return `<details class="acc res-est" data-resacc="${e.id}" ${abierto ? 'open' : ''}>
     <summary class="acc-h"><span class="res-n"><b>${esc(e.nombre)} ${chipG(e)}</b>${chips.length ? `<small>${chips.slice(0, 2).map(([t, n]) => `${n} ${esc(t)}`).join(' · ')}${chips.length > 2 ? ' · …' : ''}</small>` : '<small>Sin novedades</small>'}</span>${tot ? `<span class="badge ${chips.some(([, n]) => n >= 2) ? 'rep' : 'neutro'}">${tot}</span>` : ''}</summary>
     <div class="acc-b">
      ${D.asisOk && textoAsis(resumenAsis(e.id)) ? `<p class="sample" style="margin:0"><b>Asistencia:</b> ${esc(textoAsis(resumenAsis(e.id)))}</p>` : ''}
      ${chips.length ? `<div class="rep-chips">${chips.map(([t, n]) => `<span class="${n >= 2 ? 'hi' : ''}"><b>${n}</b> ${esc(t)}</span>`).join('')}</div>
      <ul class="hist">${coms.slice(0, 15).map(h => `<li><span>${esc(nomT(h))}<br><small>${esc(medioTxt(h))} · ${esc(fecha(h))}</small></span></li>`).join('')}</ul>
      ${tot > 15 ? `<p class="sample" style="margin:0">Y ${tot - 15} más: están todas en el PDF.</p>` : ''}` : '<p class="sample" style="margin:0">Este estudiante no tiene comunicados registrados.</p>'}
      <p class="sample" style="margin:0"><b>Representante:</b> ${esc(e.representante || 'sin registrar')}</p>
      <div class="acciones">${tot ? `<button class="sm pri" data-repest="${e.id}">PDF de novedades</button>` : ''}<button class="sm" data-resnuevo="${e.id}">Nuevo comunicado</button>${modulo('calificaciones') ? `<button class="sm" data-informe="${e.id}">Informe de notas</button>` : ''}</div>
     </div></details>`;
  };
  return `<div class="res-filtros">
    <label>Estudiante<select id="res-est"><option value="">Todos los estudiantes</option>${ests.map(e => `<option value="${e.id}" ${e.id === U.resEst ? 'selected' : ''}>${esc(e.nombre)}${conteo(e.id) ? ` · ${conteo(e.id)}` : ''}</option>`).join('')}</select></label>
    ${U.resEst ? '' : `<div class="sub-tabs"><button data-resfiltro="con" aria-pressed="${filtro === 'con'}">Con novedades (${con.length})</button><button data-resfiltro="todos" aria-pressed="${filtro === 'todos'}">Todos (${ests.length})</button><button data-resorden="${U.resOrden === 'mas' ? 'nombre' : 'mas'}" aria-pressed="${U.resOrden === 'mas'}">Más novedades primero</button></div>`}
   </div>
   <p class="sample" style="margin:0">Toca un estudiante para ver sus novedades. En rojo, cuando un mismo tipo de comunicado se repite 2 o más veces.</p>
   <div class="res-lista">${lista.length ? lista.map(item).join('') : '<p class="vacio">Ningún estudiante de este curso tiene comunicados todavía.</p>'}</div>`;
}
document.addEventListener('toggle', ev => {
  const d = ev.target; if (!d.dataset?.resacc) return;
  if (d.open) { U.resAb = d.dataset.resacc; document.querySelectorAll('details[data-resacc][open]').forEach(o => { if (o !== d) o.open = false; }); }
  else if (U.resAb === d.dataset.resacc) U.resAb = null;
}, true);
function vResumen() {
  const c = curso(U.resCurso);
  const ests = c ? estDe(c.id) : [];
  const rows = ests.map(e => { const tot = conteo(e.id); return `<tr><td>${esc(e.nombre)}</td>${D.tipos.map(t => { const n = conteo(e.id, t.id); return `<td class="n ${n >= 2 ? 'hi' : ''}">${n || ''}</td>`; }).join('')}<td class="n"><b>${tot || ''}</b></td><td>${tot ? `<button class="sm" data-repest="${e.id}">PDF</button>` : ''}</td></tr>`; }).join('');
  const nomE = id => { const e = D.estudiantes.find(x => x.id === id); return e ? e.nombre + ' · ' + (curso(e.curso_id)?.nombre || '') : '(estudiante eliminado)'; };
  const lista = D.coms.filter(h => !c || h.curso_id === c.id).slice(0, 80);
  const hist = lista.map(h => { const d = new Date(h.creado); return `<li><span>${esc(nomE(h.estudiante_id))}<br><small>${esc(tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado')} · ${h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo'} · ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</small></span><span class="hist-btns"><button class="sm" data-vermsg="${h.id}">${U.abiertos?.[h.id] ? 'Ocultar' : 'Ver mensaje'}</button><button class="sm" data-delh="${h.id}">Quitar</button></span>${U.abiertos?.[h.id] ? mensajeCompleto(h) : ''}</li>`; }).join('');
  const totCurso = D.coms.filter(h => !c || h.curso_id === c.id).length;
  app.innerHTML = avisoLicencia() + `<div class="two res-two">
  <div class="panel side"><h2>Resumen</h2>
   <label>Curso / paralelo<select id="res-curso">${D.cursos.map(x => `<option value="${x.id}" ${x.id === U.resCurso ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
   <p style="margin:0;font-size:40px;font-family:'Space Grotesk';font-weight:700;line-height:1">${totCurso}</p>
   <p style="margin:0">comunicados registrados en este curso.</p>
   <div class="grid1" style="margin-top:8px">
    <b class="lbl">Reporte en PDF</b>
    <div class="row"><label style="flex:1 1 130px">Desde<input type="date" id="rep-desde" value="${esc(U.repDesde || '')}"></label><label style="flex:1 1 130px">Hasta<input type="date" id="rep-hasta" value="${esc(U.repHasta || '')}"></label></div>
    <button class="pri" id="rep-todos">PDF de cada estudiante (uno por página)${modulo('reportes') ? '' : ' ' + CANDADO}</button>
    <button id="rep-generar">PDF general del curso</button>
    <label class="check"><input type="checkbox" id="rep-textos" ${U.repTextos ? 'checked' : ''}> Incluir el texto completo de cada mensaje (respaldo)</label>
    <p class="sample">Deja las fechas vacías para incluir todo. Para un solo estudiante, ábrelo en la lista y toca «PDF de novedades».</p>
   </div></div>
  <div class="panel"><div class="res-cab"><h2>Novedades por estudiante</h2>
    <div class="sub-tabs"><button data-resvista="lista" aria-pressed="${U.resVista !== 'tabla'}">Por estudiante</button><button data-resvista="tabla" aria-pressed="${U.resVista === 'tabla'}">Tabla</button></div></div>
   ${U.resVista === 'tabla' ? `<div class="scroll"><table class="res"><thead><tr><th>Estudiante</th>${D.tipos.map(t => `<th>${esc(t.nombre)}</th>`).join('')}<th>Total</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="${D.tipos.length + 3}" class="vacio">Sin estudiantes.</td></tr>`}</tbody></table></div>` : resPorEstudiante(ests)}
   <h2 style="margin-top:12px">Historial reciente</h2>
   ${hist ? `<ul class="hist">${hist}</ul>` : '<p class="vacio">Todavía no hay comunicados registrados.</p>'}
  </div></div>`;
}

// Reporte de novedades del curso (para imprimir o guardar en PDF)
// Documento individual de novedades de un estudiante
function hojaEstudiante(e, coms, rango) {
  const p = D.perfil, F = formato();
  const nombreTipo = h => tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado';
  const fecha = h => { const d = new Date(h.creado); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const porTipo = {}; coms.forEach(h => porTipo[nombreTipo(h)] = (porTipo[nombreTipo(h)] || 0) + 1);
  return `<article class="informe reporte rep-hoja">
   <header class="inf-cab">
    ${F.logo ? `<img class="inf-logo" src="${esc(F.logo)}" alt="">` : ''}
    <div class="inf-centro">${p.institucion ? `<div class="inf-inst">${esc(p.institucion)}</div>` : ''}<h1>Reporte de novedades del estudiante</h1><div class="sample">${esc(rango)} · Emitido el ${esc(fechaLarga())}</div></div>
    ${F.logo2 ? `<img class="inf-logo" src="${esc(F.logo2)}" alt="">` : (!F.logo ? '<div class="marca">Zau<span>Link</span></div>' : '')}
   </header>
   <dl class="inf-datos"><div><dt>Estudiante</dt><dd>${esc(e.nombre)}</dd></div><div><dt>Curso</dt><dd>${esc(curso(e.curso_id)?.nombre || '')}</dd></div><div><dt>Representante</dt><dd>${esc(e.representante || '—')}</dd></div><div><dt>Docente</dt><dd>${esc(p.nombre || '')}</dd></div></dl>
   <h2>Resumen (${coms.length} comunicado${coms.length === 1 ? '' : 's'})</h2>
   ${coms.length ? `<div class="rep-chips">${Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<span><b>${n}</b> ${esc(t)}</span>`).join('')}</div>
   <h2>Detalle</h2>
   <table><thead><tr><th>Fecha</th><th>Tipo de comunicado</th><th>Medio</th></tr></thead><tbody>${coms.slice().sort((x, y) => String(x.creado).localeCompare(String(y.creado))).map(h => `<tr><td>${esc(fecha(h))}</td><td>${esc(nombreTipo(h))}</td><td>${h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo'}</td></tr>`).join('')}</tbody></table>`
   : '<p class="vacio">Este estudiante no tiene comunicados registrados en estas fechas.</p>'}
   ${U.repTextos && coms.length ? `<h2>Mensajes enviados</h2>${coms.slice().sort((x, y) => String(x.creado).localeCompare(String(y.creado))).map(h => { const x = U.textos?.[h.id];
     return `<div class="rep-msg"><div class="sample">${esc(fecha(h))} · ${esc(nombreTipo(h))} · ${esc(medioTxt(h))}${x?.destino ? ' · para ' + esc(x.destino) : ''}</div>${x?.asunto ? `<b>${esc(x.asunto)}</b>` : ''}<pre>${esc(x?.cuerpo || '(texto no disponible)')}</pre></div>`; }).join('')}` : ''}
   <div class="inf-firmas"><div class="inf-firma"><div class="linea"></div><div><b>${multilinea(p.firma || p.nombre || '')}</b></div></div><div class="inf-firma"><div class="linea"></div><div><b>${esc(e.representante || 'Representante legal')}</b></div><div class="sample">Representante legal · Recibí conforme</div></div></div>
  </article>`;
}

function vReporte() {
  const c = curso(U.resCurso);
  if (!c) { U.tab = 'resumen'; return render(); }
  if (U.repModo === 'estudiante' || U.repModo === 'todos') {
    const desde = U.repDesde || '', hasta = U.repHasta || '';
    const enRango = h => { const d = iso(new Date(h.creado)); return (!desde || d >= desde) && (!hasta || d <= hasta); };
    const rango = desde || hasta ? `Del ${desde ? fechaCorta(desde) : 'inicio'} al ${hasta ? fechaCorta(hasta) : fechaCorta(iso(new Date()))}` : 'Todo el periodo registrado';
    const coms = e => D.coms.filter(h => h.estudiante_id === e.id && enRango(h));
    const lista = U.repModo === 'estudiante' ? [estudiante(U.repEst)].filter(Boolean) : estDe(c.id).filter(e => coms(e).length);
    app.innerHTML = `<div class="noprint row" style="margin-bottom:14px"><button data-volverres="1">← Volver</button><button class="pri" id="rep-imprimir">Imprimir o guardar PDF</button><span class="sample">${lista.length} documento${lista.length === 1 ? '' : 's'}${lista.length > 1 ? ', uno por página' : ''}</span></div>
     ${lista.length ? lista.map(e => hojaEstudiante(e, coms(e), rango)).join('') : '<div class="panel"><p class="vacio">Ningún estudiante tiene comunicados en estas fechas.</p></div>'}`;
    return;
  }
  const p = D.perfil, F = formato(), desde = U.repDesde || '', hasta = U.repHasta || '';
  const enRango = h => { const d = iso(new Date(h.creado)); return (!desde || d >= desde) && (!hasta || d <= hasta); };
  const coms = D.coms.filter(h => h.curso_id === c.id && enRango(h));
  const nombreTipo = h => tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado';
  const tipos = [...new Set(coms.map(nombreTipo))];
  const ests = estDe(c.id);
  const de = e => coms.filter(h => h.estudiante_id === e.id);
  const conNov = ests.filter(e => de(e).length);
  const fecha = h => { const d = new Date(h.creado); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const rango = desde || hasta ? `Del ${desde ? fechaCorta(desde) : 'inicio'} al ${hasta ? fechaCorta(hasta) : fechaCorta(iso(new Date()))}` : 'Todo el periodo registrado';
  app.innerHTML = `<div class="noprint row" style="margin-bottom:14px"><button data-volverres="1">← Volver</button><button class="pri" id="rep-imprimir">Imprimir o guardar PDF</button></div>
  <article class="informe reporte">
   <header class="inf-cab">
    ${F.logo ? `<img class="inf-logo" src="${esc(F.logo)}" alt="">` : ''}
    <div class="inf-centro">${p.institucion ? `<div class="inf-inst">${esc(p.institucion)}</div>` : ''}<h1>Reporte de novedades por estudiante</h1><div class="sample">${esc(rango)} · Emitido el ${esc(fechaLarga())}</div></div>
    ${F.logo2 ? `<img class="inf-logo" src="${esc(F.logo2)}" alt="">` : (!F.logo ? '<div class="marca">Zau<span>Link</span></div>' : '')}
   </header>
   <dl class="inf-datos"><div><dt>Curso</dt><dd>${esc(c.nombre)}</dd></div><div><dt>Docente</dt><dd>${esc(p.nombre || '')}</dd></div><div><dt>Estudiantes con novedades</dt><dd>${conNov.length} de ${ests.length}</dd></div><div><dt>Total de comunicados</dt><dd>${coms.length}</dd></div></dl>
   <h2>Cuadro general</h2>
   ${tipos.length ? `<div class="scroll"><table class="res"><thead><tr><th>Estudiante</th>${tipos.map(t => `<th>${esc(t)}</th>`).join('')}<th>Total</th></tr></thead><tbody>
   ${ests.map(e => { const l = de(e); return `<tr><td>${esc(e.nombre)}</td>${tipos.map(t => { const n = l.filter(h => nombreTipo(h) === t).length; return `<td class="n ${n >= 2 ? 'hi' : ''}">${n || ''}</td>`; }).join('')}<td class="n"><b>${l.length || ''}</b></td></tr>`; }).join('')}
   </tbody></table></div>` : '<p class="vacio">No hay comunicados registrados en estas fechas.</p>'}
   ${conNov.length ? `<h2>Detalle por estudiante</h2>
   ${conNov.map(e => `<section class="rep-est"><h3>${esc(e.nombre)}</h3><p class="sample">Representante: ${esc(e.representante || '—')} · ${de(e).length} comunicado${de(e).length > 1 ? 's' : ''}</p>
     <table><thead><tr><th>Fecha</th><th>Tipo de comunicado</th><th>Medio</th></tr></thead><tbody>${de(e).slice().sort((x, y) => String(x.creado).localeCompare(String(y.creado))).map(h => `<tr><td>${esc(fecha(h))}</td><td>${esc(nombreTipo(h))}</td><td>${h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo'}</td></tr>`).join('')}</tbody></table></section>`).join('')}` : ''}
   <div class="inf-firmas"><div class="inf-firma"><div class="linea"></div><div><b>${multilinea(p.firma || p.nombre || '')}</b></div></div></div>
  </article>`;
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
   ${panelGrupos()}
  </div>
  <div class="panel">${c ? `
   <div class="row"><label>Nombre del curso / paralelo<input id="c-nombre" value="${esc(c.nombre)}"></label><button id="c-guardar">Guardar nombre</button><button id="c-borrar">${U.armado === 'curso' ? '¿Seguro? Se borra con su nómina' : 'Eliminar curso'}</button></div>
   <h2>Nómina (${ests.length})</h2>
   <form id="f-est" class="nuevo-est">
    <b>Agregar estudiante</b>
    <div class="campos4">
     <label>Estudiante<input id="ne-nombre" required placeholder="APELLIDOS Y NOMBRES" autocomplete="off"></label>
     <label>Representante<input id="ne-rep" placeholder="Nombre del representante" autocomplete="off"></label>
     <label>Correo<input id="ne-correo" type="email" placeholder="correo@ejemplo.com" autocomplete="off"></label>
     <label>Teléfono<input id="ne-tel" inputmode="tel" placeholder="0991234567" autocomplete="off"></label>
    </div>
    <button class="pri" style="justify-self:start">Guardar estudiante</button>
   </form>
   ${ests.length ? `<button type="button" class="sm" data-nomxls="${c.id}" style="justify-self:start">Descargar nómina en Excel</button>` : ''}
   ${ests.length ? `<div class="scroll"><table class="stack nomina"><thead><tr><th>Estudiante</th><th>Representante</th><th>Correo</th><th>Teléfono</th><th>Grupo de atención</th><th></th></tr></thead><tbody>
   ${ests.map((e, n) => `<tr data-e="${e.id}"><td data-l="${n + 1}. Estudiante"><input data-f="nombre" value="${esc(e.nombre)}" placeholder="Estudiante" aria-label="Estudiante"></td><td data-l="Representante"><input data-f="representante" value="${esc(e.representante)}" placeholder="Representante" aria-label="Representante"></td><td data-l="Correo"><input data-f="correo" type="email" value="${esc(e.correo)}" placeholder="Correo" aria-label="Correo"></td><td data-l="Teléfono"><input data-f="telefono" inputmode="tel" value="${esc(e.telefono)}" placeholder="Teléfono" aria-label="Teléfono"></td><td data-l="Grupo de atención"><select data-f="grupo" aria-label="Grupo de atención"><option value="">—</option>${gruposDoc().map(g => `<option value="${g.k}" ${g.k === e.grupo ? 'selected' : ''}>${esc(g.s)} · ${esc(g.n)}</option>`).join('')}</select></td><td data-l=""><button class="sm" data-dele="${e.id}">${U.armado === 'e' + e.id ? '¿Seguro?' : 'Quitar'}</button><span class="ok-fila" data-ok="${e.id}"></span></td></tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Para corregir un dato, cámbialo en la tabla: se guarda al salir de la casilla y verás «✓ Guardado».</p>` : '<p class="vacio">Este curso aún no tiene estudiantes. Agrégalos arriba o sube tu archivo de Excel.</p>'}
   <h2 style="margin-top:12px">Subir archivo de Excel</h2>
   <p style="margin:0">Sube tu nómina en Excel (.xlsx, .xls), LibreOffice (.ods) o .csv. ZauLink reconoce las columnas <b>Estudiante, Representante, Correo y Teléfono</b> aunque estén en otro orden, y no duplica a los que ya están. <a href="/plantilla-nomina-zaulink.xlsx" download>Descargar plantilla de Excel</a></p>
   <input type="file" id="c-archivo" accept=".xlsx,.xls,.ods,.csv">
   ${vistaArchivo()}` : '<h2>Crea tu primer curso</h2><p>Escribe el nombre del curso o paralelo a la izquierda (por ejemplo, «1ro Electrónica A») y toca Agregar.</p>'}
  </div></div>`;
}

// ---------- PLANTILLAS ----------
function casillasCampos(t, marcados) {
  const u = usados(t), m = marcados || t.campos || [];
  return Object.entries(CAMPOS).map(([k, l]) => { const enMsj = u.includes(k); return `<label${enMsj ? ' class="fijo-msj"' : ''}><input type="checkbox" data-campo="${k}" ${enMsj || m.includes(k) ? 'checked' : ''} ${enMsj ? 'disabled' : ''}>${l}${enMsj ? ' <small>(usado en el mensaje)</small>' : ''}</label>`; }).join('');
}
function vPlantillas() {
  if (U.plTab === 'informe') return vFormatoInforme();
  if (U.plTab === 'cpp') return vCPP();
  const t = tipo(U.tipoEd);
  app.innerHTML = avisoLicencia() + plSelector() + `<div class="two">
  <div class="panel side"><h2>Tipos de comunicado</h2>
   ${D.tipos.filter(x => x.clave !== 'alerta_notas' || modulo('calificaciones')).map(x => `<button class="item" data-ted="${x.id}" aria-pressed="${x.id === U.tipoEd}">${esc(x.nombre)}</button>`).join('')}
   <button class="pri" id="t-nuevo">Nuevo tipo${isFinite(limiteTipos()) && !esPro() ? ` (${tiposPropios()} de ${limiteTipos()})` : ''}${tiposPropios() >= limiteTipos() ? ' ' + CANDADO : ''}</button>
   <button id="t-reset">${U.armado === 'reset' ? '¿Seguro? Se reemplazan todas' : 'Restaurar plantillas originales'}</button>
  </div>
  <div class="panel">${t ? `
   <div class="row"><label>Nombre<input id="t-nombre" value="${esc(t.nombre)}"></label><button id="t-borrar">${U.armado === 'tipo' ? '¿Seguro? Toca otra vez' : 'Eliminar'}</button></div>
   <label>Asunto<input id="t-asunto" value="${esc(t.asunto)}"></label>
   <label>Mensaje<textarea id="t-cuerpo" rows="16">${esc(t.cuerpo)}</textarea></label>
   <div><b style="font-size:14px">Insertar dato en el mensaje (se coloca donde está el cursor)</b><div class="vars">${VARS.map(v => `<button data-var="${v}">{${v}}</button>`).join('')}</div></div>
   <div><b style="font-size:14px">Datos que se piden antes de enviar</b><div class="checks" id="t-campos">${casillasCampos(t)}</div>
   <p class="sample">Los datos que el mensaje ya usa se marcan solos.</p></div>
   <button class="pri" id="t-guardar" style="justify-self:start">Guardar cambios</button>` : '<p class="vacio">Crea un tipo de comunicado.</p>'}
  </div></div>`;
}

// ---------- PERFIL ----------
// ---- Firma en imagen (rúbrica) para las citaciones ----
// Quita el fondo del papel (sombras incluidas), recorta y deja la tinta sobre fondo transparente.
function procesarFirma(file) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
      const id = g.getImageData(0, 0, W, H), d = id.data, L = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      // Fondo local: la zona más clara de cada bloque (así una sombra no se toma como tinta)
      const B = 24, bw = Math.ceil(W / B), bh = Math.ceil(H / B), fondo = new Float32Array(bw * bh);
      for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
        const v = []; for (let y = by * B; y < Math.min(H, by * B + B); y += 2) for (let x = bx * B; x < Math.min(W, bx * B + B); x += 2) v.push(L[y * W + x]);
        v.sort((a, b) => a - b); fondo[by * bw + bx] = v[Math.floor(v.length * 0.9)];
      }
      const fdo = (x, y) => { let m = 0; const cx = Math.floor(x / B), cy = Math.floor(y / B);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = cx + i, Y = cy + j; if (X >= 0 && Y >= 0 && X < bw && Y < bh) m = Math.max(m, fondo[Y * bw + X]); } return m; };
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        const oscuro = fdo(x, y) - L[i], croma = Math.max(r, gg, b) - Math.min(r, gg, b);
        const a = Math.max(0, Math.min(255, (oscuro - 28) * 5 + (croma > 60 && oscuro > 15 ? 120 : 0)));
        d[i * 4 + 3] = a;
        if (a > 0) { // tinta más intensa y limpia
          const f = 0.55; d[i * 4] = r * f; d[i * 4 + 1] = gg * f; d[i * 4 + 2] = Math.min(255, b * 0.9 + 20);
        }
      }
      // Quita lo que toca el borde de la foto (mesa, ropa, sombras) y los puntitos sueltos
      const vis = new Uint8Array(W * H), cola = new Int32Array(W * H);
      for (let s0 = 0; s0 < W * H; s0++) {
        if (vis[s0] || d[s0 * 4 + 3] <= 60) continue;
        let n = 0, ini = 0, borde = false; cola[n++] = s0; vis[s0] = 1;
        while (ini < n) { const i = cola[ini++], x = i % W, y = (i / W) | 0;
          if (x === 0 || y === 0 || x === W - 1 || y === H - 1) borde = true;
          for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !vis[j] && d[j * 4 + 3] > 60 && Math.abs((j % W) - x) <= 1) { vis[j] = 1; cola[n++] = j; } }
        if (borde || n < 25) for (let k = 0; k < n; k++) d[cola[k] * 4 + 3] = 0;
      }
      for (let i = 0; i < W * H; i++) { const a = d[i * 4 + 3]; if (a > 0 && a <= 60) { const x = i % W, y = (i / W) | 0; let cerca = false;
        for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && d[j * 4 + 3] > 60) cerca = true; if (!cerca) d[i * 4 + 3] = 0; } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return mal(new Error('No se encontró la firma en la foto. Firma con bolígrafo oscuro sobre papel blanco.'));
      g.putImageData(id, 0, 0);
      const p = 10; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W - 1, x1 + p); y1 = Math.min(H - 1, y1 + p);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1, z = Math.min(1, 600 / cw, 260 / ch);
      const out = document.createElement('canvas'); out.width = Math.round(cw * z); out.height = Math.round(ch * z);
      out.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, out.width, out.height);
      ok(out.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la imagen. Usa una foto JPG o PNG.')); };
    img.src = url;
  });
}
const firmaActiva = p => !!(p?.usar_firma && p?.firma_img);
function panelFirma() {
  const p = D.perfil;
  return `<div class="panel" id="panel-firma"><h2>Firma en imagen</h2>
   <p class="sample" style="margin:0">Opcional. Tu firma aparece en las citaciones a representantes (convocatorias que se imprimen y la que abre el representante con el enlace). No se usa en ningún otro documento.</p>
   <label class="check"><input type="checkbox" id="pf-usarfirma" ${p.usar_firma ? 'checked' : ''} ${p.firma_img ? '' : 'disabled'}> Poner mi firma en las citaciones</label>
   ${p.firma_img ? `<div class="firma-prev"><img src="${esc(p.firma_img)}" alt="Tu firma"></div>` : '<p class="sample" style="margin:0">Toma una foto de tu firma en una hoja blanca, con buena luz. ZauLink quita el fondo solo.</p>'}
   <div class="acciones"><label class="btn">${p.firma_img ? 'Cambiar firma' : 'Subir foto de mi firma'}<input type="file" id="pf-firmaimg" accept="image/*" hidden></label>
   ${p.firma_img ? '<button type="button" class="sm" id="pf-quitarfirma">Quitar firma</button>' : ''}</div>
  </div>`;
}
async function guardarFirma(cambios) {
  try { await q(sb.from('perfiles').update(cambios).eq('id', D.perfil.id)); Object.assign(D.perfil, cambios); return true; }
  catch (e) { toast(/firma|schema cache/i.test(String(e?.message)) ? 'Falta activar la firma: ejecuta en Supabase el archivo 09_firma.sql' : errorTxt(e)); return false; }
}

function panelGmail() {
  const c = U.correo; if (!c?.disponible) return '';
  let cuerpo;
  if (c.falta_sql) cuerpo = '<p class="nota">Falta activar esta opción: el administrador debe ejecutar en Supabase el archivo 10_correo_propio.sql.</p>';
  else if (!c.conectado) cuerpo = `<p style="margin:0">Conecta tu Gmail y tus comunicados saldrán <b>desde tu propia cuenta</b>: el representante te ve como remitente, te responde directo y cada correo queda en tu carpeta <b>Enviados</b>.</p>
   <p class="sample" style="margin:0">ZauLink solo pide permiso para <b>enviar</b> correos: no puede leer, borrar ni ver tus mensajes. Puedes desconectarlo cuando quieras.</p>
   <details><summary>Qué vas a ver en Google</summary><ol class="sample">
    <li>Elige tu cuenta de Gmail.</li>
    <li>Si aparece «Google no verificó esta app», toca <b>Configuración avanzada</b> y luego <b>Ir a zaulink.com</b>. (Sale mientras Google revisa ZauLink.)</li>
    <li>Marca la casilla <b>«Enviar correo electrónico en tu nombre»</b> y toca <b>Continuar</b>.</li>
    <li>Vuelves a ZauLink con tu Gmail conectado.${EN_APP ? ' Si se abrió el navegador, regresa a la app.' : ''}</li></ol></details>
   <button class="pri" id="gm-conectar" style="justify-self:start">Conectar mi Gmail</button>`;
  else cuerpo = `<p style="margin:0">Conectado: <b>${esc(c.email)}</b></p>
   ${c.error ? `<p class="nota">${esc(c.error)}</p><button class="pri" id="gm-conectar" style="justify-self:start">Volver a conectar</button>` : `
   <label class="check"><input type="checkbox" id="gm-activo" ${c.activo ? 'checked' : ''}> Enviar mis comunicados desde este Gmail</label>
   <p class="sample" style="margin:0">${c.activo ? `Hasta ${LIMITES?.gmail || 150} correos al día. Quedan guardados en tus «Enviados».` : 'En pausa: los correos salen desde ZauLink (avisos@zaulink.com).'}</p>`}
   <button class="sm" id="gm-desconectar" style="justify-self:start">Desconectar Gmail</button>`;
  return `<div class="panel" id="panel-gmail"><h2>Enviar desde mi Gmail</h2>${cuerpo}</div>`;
}

// ---------- GRUPOS DE ATENCIÓN (SQL 20): NEE, ajustes razonables, adaptación curricular, vulnerabilidad ----------
// Cada docente define sus grupos (nombre, sigla, color); se marca a cada estudiante en su nómina.
const COLORES_G = { azul: '#1d4ed8', morado: '#6d28d9', naranja: '#b45309', verde: '#047857', rosa: '#be185d', gris: '#4b5563' };
const GRUPOS_BASE = [{ k: 'ar', n: 'Ajustes razonables', s: 'AR', c: 'azul' }, { k: 'ac', n: 'Adaptación curricular', s: 'AC', c: 'morado' }, { k: 'v', n: 'Vulnerabilidad', s: 'V', c: 'naranja' }];
const gruposDoc = () => Array.isArray(D.perfil?.grupos) && D.perfil.grupos.length ? D.perfil.grupos : (lsGet('grupos') ? JSON.parse(lsGet('grupos')) : GRUPOS_BASE);
const grupoDe = e => e?.grupo ? gruposDoc().find(g => g.k === e.grupo) || null : null;
const chipG = (e, largo) => { const g = grupoDe(e); return g ? `<span class="gchip" style="--gc:${COLORES_G[g.c] || COLORES_G.gris}" title="${esc(g.n)}">${esc(largo ? g.n : g.s)}</span>` : ''; };
const nombreG = e => esc(e?.nombre || '') + (grupoDe(e) ? ' ' + chipG(e) : '');
function leyendaGrupos(ests) {
  const usados = gruposDoc().filter(g => ests.some(e => e.grupo === g.k)); if (!usados.length) return '';
  return `<div class="gley">${usados.map(g => `<span><span class="gchip" style="--gc:${COLORES_G[g.c] || COLORES_G.gris}">${esc(g.s)}</span> ${esc(g.n)} (${ests.filter(e => e.grupo === g.k).length})</span>`).join('')}<small>Recuerda evaluar y calificar según su ajuste o adaptación.</small></div>`;
}
function panelGrupos() {
  const gs = U.gruposTmp || gruposDoc();
  return `<details class="gcaja" id="g-caja" ${U.gruposTmp || U.gAb ? 'open' : ''}><summary><h2>Grupos de atención</h2><span class="gres">${gs.map(g => `<span class="gchip" style="--gc:${COLORES_G[g.c] || COLORES_G.gris}">${esc(g.s)}</span>`).join('')}</span></summary>
   <form id="f-grupos">
   <p class="sample">Para identificar a estudiantes con necesidades educativas o en situación de vulnerabilidad. Usa los nombres de tu institución (por ejemplo «Adaptación curricular grado 2»). Márcalos en la columna «Grupo de atención» de la nómina; su sigla aparece en Calificaciones, Comunicados y el Resumen. Solo se guarda el grupo, nunca un diagnóstico: márcalos únicamente con fines pedagógicos y según los registros del DECE o de tu institución.</p>
   <div class="glista">${gs.map((g, i) => `<div class="gfila" data-gi="${i}">
     <span class="gchip" style="--gc:${COLORES_G[g.c] || COLORES_G.gris}">${esc(g.s || '?')}</span>
     <label>Nombre<input data-gf="n" value="${esc(g.n)}" maxlength="60" required></label>
     <label>Sigla<input data-gf="s" value="${esc(g.s)}" maxlength="4" required style="text-transform:uppercase"></label>
     <label>Color<select data-gf="c">${Object.keys(COLORES_G).map(c => `<option value="${c}" ${c === g.c ? 'selected' : ''}>${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}</select></label>
     <button type="button" class="gx" data-gquitar="${i}" aria-label="Quitar grupo ${esc(g.n)}" title="Quitar grupo">✕</button></div>`).join('')}</div>
   <div class="row"><button type="button" class="sm" id="g-agregar">+ Agregar grupo</button><button class="pri">Guardar grupos</button></div>
  </form></details>`;
}
function leerGruposForm() {
  return [...document.querySelectorAll('#f-grupos .gfila')].map(f => {
    const v = k => f.querySelector(`[data-gf="${k}"]`).value.trim(), i = Number(f.dataset.gi), prev = (U.gruposTmp || gruposDoc())[i];
    return { k: prev?.k || 'g' + Math.random().toString(36).slice(2, 7), n: v('n') || 'Grupo', s: (v('s') || v('n').slice(0, 2)).toUpperCase().slice(0, 4), c: v('c') };
  });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !D.perfil) return;
  if (b.id === 'g-agregar') { const gs = leerGruposForm(); gs.push({ k: 'g' + Math.random().toString(36).slice(2, 7), n: 'Nuevo grupo', s: 'NG', c: 'verde' }); U.gruposTmp = gs; vPerfilGrupos(gs); return; }
  if (b.dataset.gquitar != null) { const gs = leerGruposForm(); gs.splice(Number(b.dataset.gquitar), 1); vPerfilGrupos(gs); return; }
});
function vPerfilGrupos(gs) { U.gruposTmp = gs; const f = $('g-caja'); if (f) f.outerHTML = panelGrupos(); $('f-grupos')?.querySelector('.gfila:last-child input')?.focus(); }
document.addEventListener('toggle', ev => { if (ev.target.id === 'g-caja') U.gAb = ev.target.open; }, true);
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-grupos') return; ev.preventDefault();
  const gs = leerGruposForm(), btn = ev.target.querySelector('button.pri'); btn.disabled = true;
  try {
    if ('grupos' in D.perfil) await q(sb.from('perfiles').update({ grupos: gs }).eq('id', D.perfil.id));
    else lsSet('grupos', JSON.stringify(gs));
    D.perfil.grupos = gs; U.gruposTmp = null; U.gAb = true; toast('Grupos guardados'); render();
  } catch (e) { toast(errorTxt(e)); btn.disabled = false; }
}, true);

function vPerfil() {
  const p = D.perfil;
  app.innerHTML = avisoLicencia() + `<div class="two">
  <div class="panel side"><h2>Mi perfil</h2>
   <p style="margin:0">Estos datos aparecen en tus comunicados: tu nombre como remitente, tu firma, la institución y el lugar de las reuniones.</p>
   <p style="margin:0"><b>Cuenta:</b> ${esc(p.email || '')}<br><b>Licencia:</b> ${licenciaOk() ? (p.licencia_hasta ? 'vigente hasta el ' + esc(fechaCorta(p.licencia_hasta)) : 'vigente') : 'no activa'}</p>
   <p style="margin:0"><b>Plan:</b> ${esc(NOMBRE_PLAN[p.plan] || 'Básico')}${esAdmin() ? ' (administrador: todo incluido)' : ''} · <b>Correos de hoy:</b> ${correosHoy()} de ${limiteCorreos()}</p>
   ${puedePagar() ? `<button class="pri sm" data-irpago="" style="justify-self:start">${esPro() ? 'Renovar mi plan' : 'Renovar o pasar al Plan Pro'}</button>` : ''}
   ${esPro() ? '' : '<button class="sm" data-verpro="1" style="justify-self:start">Ver qué incluye el Plan Pro</button>'}
   ${ES_ANDROID ? tarjetaAndroid(true) : ''}
   <p class="sample" style="margin:0">Soporte de ZauLink: <a href="mailto:${esc(CONTACTO?.correo || 'soporte@zaulink.com')}">${esc(CONTACTO?.correo || 'soporte@zaulink.com')}</a></p>
  </div>
  <form class="panel" id="f-perfil">
   <label>Nombre del docente (así lo verá el representante como remitente)<input id="pf-nombre" value="${esc(p.nombre)}"></label>
   <label>Firma (aparece al final de cada mensaje)<textarea id="pf-firma" rows="3" placeholder="MSc. Nombre Apellido&#10;Docente">${esc(p.firma)}</textarea></label>
   <label>Institución<input id="pf-institucion" value="${esc(p.institucion)}" placeholder="UNIDAD EDUCATIVA …"></label>
   <label>Lugar de las reuniones<input id="pf-lugar" value="${esc(p.lugar)}"></label>
   <label>Correo donde recibes las respuestas de los representantes<input id="pf-correo_respuesta" type="email" value="${esc(p.correo_respuesta)}"></label>
   <label>Código de país para WhatsApp<input id="pf-pais" inputmode="numeric" value="${esc(p.pais)}"></label>
   <label>Tu teléfono (WhatsApp)${esAdmin() ? ' · los docentes lo usarán para contactarte' : ''}<input id="pf-telefono" inputmode="tel" value="${esc(p.telefono || '')}" placeholder="0991234567"></label>
   <label>Jornada en la que trabajas (se usa en los reportes y citaciones de tu institución)<select id="pf-jornada">${JORNADAS.map(j => `<option value="${j}" ${j === jornadaDoc() ? 'selected' : ''}>${j[0] + j.slice(1).toLowerCase()}</option>`).join('')}</select></label>
   ${modulo('calificaciones') ? `<h2 style="margin-top:8px">Calificaciones</h2>
   <div class="row"><label>Nota mínima (bajo esta nota hay riesgo)<input id="pf-umbral" type="number" min="1" max="10" step="0.01" value="${esc(p.umbral ?? 7)}"></label>
   <label>Peso de la evaluación formativa (%)<input id="pf-peso_formativa" type="number" min="0" max="100" step="1" value="${esc(fiscal() ? 70 : p.peso_formativa ?? 70)}" ${fiscal() ? 'disabled' : ''}></label></div>
   ${'fiscal' in p ? `<label class="check"><input type="checkbox" id="pf-fiscal" ${fiscal() ? 'checked' : ''}> Institución fiscal: 70 % formativa y 30 % sumativa obligatorio (instructivo 2026). Desmárcalo si trabajas en una particular, municipal o fiscomisional para ajustar el peso.</label>
   ${'refuerzo_modo' in p ? `<label>Refuerzo pedagógico de las formativas<select id="pf-refuerzo_modo"><option value="parcial" ${refModo() === 'parcial' ? 'selected' : ''}>Por parcial: una nota de refuerzo que se promedia con todos los aportes (Anexo 13)</option><option value="insumo" ${refModo() === 'insumo' ? 'selected' : ''}>Por insumo: cada lección, tarea o taller tiene su refuerzo (según el MIEE)</option></select></label>` : ''}` : '<p class="sample">Para activar las mejoras y el supletorio del instructivo 2026, ejecuta supabase/12_instructivo_2026.sql en Supabase.</p>'}
   <label class="check"><input type="checkbox" id="pf-alerta_auto" ${p.alerta_auto !== false ? 'checked' : ''}> Aviso automático de bajo rendimiento: el correo sale solo y el WhatsApp queda listo para enviar con un toque</label>
   <label>Notas mínimas registradas en el trimestre antes del aviso automático<input id="pf-alerta_min_notas" type="number" min="1" max="20" step="1" value="${esc(p.alerta_min_notas ?? 2)}"></label>
   <p class="sample">La sumativa vale el resto (${esc(100 - Number(p.peso_formativa ?? 70))} %). El aviso automático se envía una sola vez por asignatura y trimestre; luego puedes reenviarlo desde Calificaciones.</p>` : ''}
   <button class="pri" style="justify-self:start">Guardar perfil</button>
  </form>
  ${verCPP() ? panelFirma() : '<div></div>'}
  <form class="panel" id="f-clave">
   <h2>Cambiar contraseña</h2>
   <label>Nueva contraseña (mínimo 8 caracteres)<input id="pf-clave" type="password" autocomplete="new-password" minlength="8"></label>
   <button style="justify-self:start">Cambiar contraseña</button>
  </form>
  ${panelGmail()}</div>`;
}

// ---------- PAGO: renovar o cambiar de plan (SQL 21) ----------
// El docente elige plan, paga por transferencia o Deuna y reporta «Ya pagué»; el administrador lo aprueba
// en Docentes y la licencia se extiende sola. En la versión de Google Play no se muestra (políticas de pago de Play).
const PRECIOS_BASE = { basico: { anual: 30, semestral: 16, mensual: 3.5 }, pro: { anual: 60, semestral: 32, mensual: 6 }, fundador: { activo: false, anual: 45, semestral: 22.5, texto: '' } };
// «En 2 cuotas»: se guarda como periodo 'semestral' (nombre interno); 1.ª cuota = 1 mes de prórroga, 2.ª = completa el año
const PERIODO_TXT = { anual: 'anual', semestral: 'en 2 cuotas', mensual: 'mensual' };
const cuotaTxt = x => x.periodo === 'semestral' && x.cuota ? ` · ${x.cuota}.ª cuota de 2` : '';
// La próxima cuota que le toca: 2 si tiene aprobada (o en revisión) una 1.ª cuota de ese plan sin su 2.ª
function cuotaQueToca(plan) {
  const L = (U.misPagos || []).filter(x => x.periodo === 'semestral' && x.plan === plan && x.estado !== 'rechazado');
  const u = L[0];   // la más reciente
  return u && u.cuota === 1 ? 2 : 1;
}
const usd = n => '$' + (Number(n) % 1 ? Number(n).toFixed(2) : Number(n));
const ESTADO_PAGO = { pendiente: 'En revisión', aprobado: 'Confirmado', rechazado: 'No confirmado' };
const preciosCobro = () => { const p = U.cobro?.precios || {}; return { basico: { ...PRECIOS_BASE.basico, ...p.basico }, pro: { ...PRECIOS_BASE.pro, ...p.pro }, fundador: { ...PRECIOS_BASE.fundador, ...p.fundador } }; };
function precioDe(plan, periodo) {
  const P = preciosCobro();
  if (plan === 'pro' && periodo !== 'mensual' && P.fundador.activo && Number(P.fundador[periodo]) > 0) return { monto: Number(P.fundador[periodo]), antes: Number(P.pro[periodo]) };
  return { monto: Number(P[plan][periodo]), antes: null };
}
const puedePagar = () => !EN_PLAY && (!esAdmin() || U.prevPago);
const diasLicencia = () => { const h = D.perfil?.licencia_hasta; return h ? Math.round((new Date(h + 'T12:00') - new Date(iso(new Date()) + 'T12:00')) / 864e5) : null; };
function irPago(plan) { U.pg = { plan: plan || (esPro() ? 'pro' : D.perfil.plan === 'pro' ? 'pro' : 'basico'), periodo: 'anual', metodo: 'transferencia', ...(U.pg && !plan ? { periodo: U.pg.periodo, metodo: U.pg.metodo } : {}) }; U.tab = 'pago'; render(); scrollTo(0, 0); }
async function cargarCobro(forzar) {
  if (U.cobro && U.misPagos && !forzar) return;
  const [cobro, pagos] = await Promise.all([q(sb.from('datos_cobro').select('*').eq('id', 1).maybeSingle()), q(sb.from('pagos').select('*').order('creado', { ascending: false }).limit(20))]);
  U.cobro = cobro || {}; U.misPagos = pagos || [];
}
async function vPago() {
  if (!puedePagar()) { U.tab = 'perfil'; return render(); }
  if (!U.pg) U.pg = { plan: D.perfil.plan === 'pro' ? 'pro' : 'basico', periodo: 'anual', metodo: 'transferencia' };
  if (!U.cobro || !U.misPagos) {
    app.innerHTML = '<div class="cargando">Cargando…</div>';
    try { await cargarCobro(); } catch (e) { app.innerHTML = `<div class="panel"><h2>Renovar mi plan</h2><p>${/datos_cobro|pagos/.test(e.message || '') ? 'La página de pago aún no está activada. Comunícate con tu proveedor de ZauLink.' : esc(errorTxt(e))}</p></div>`; return; }
    if (U.tab !== 'pago') return;
  }
  if (U.pg.periodo === 'mensual') U.pg.periodo = 'anual';
  const p = D.perfil, g = U.pg, C = U.cobro, P = preciosCobro(), pr = precioDe(g.plan, g.periodo), dl = diasLicencia();
  const pend = U.misPagos.filter(x => x.estado === 'pendiente');
  const hayBanco = C.numero && C.banco, hayDeuna = !!C.deuna_qr;
  if (g.metodo === 'deuna' && !hayDeuna && hayBanco) g.metodo = 'transferencia';
  if (g.metodo === 'transferencia' && !hayBanco && hayDeuna) g.metodo = 'deuna';
  const tarjeta = k => { const a = precioDe(k, 'anual'), m = precioDe(k, 'mensual'), se = precioDe(k, 'semestral');
    return `<button class="pg-plan" data-pgplan="${k}" aria-pressed="${g.plan === k}"><b>Plan ${NOMBRE_PLAN[k]}</b>
     <span class="pg-precio">${a.antes ? `<s>${usd(a.antes)}</s> ` : ''}${usd(a.monto)}<small> al año</small></span>
     <small>o 2 cuotas de ${usd(se.monto)} (este mes y el próximo)</small>
     <span class="pg-inc">${k === 'pro' ? 'Todo incluido: Calificaciones, SIEE, informes, Atención a padres, 150 correos al día' : 'Comunicados, convocatorias, Resumen y 50 correos al día'}</span></button>`; };
  const fila = (l, v, copiar) => v ? `<div class="pg-dato"><span>${l}</span><b>${esc(v)}</b>${copiar ? `<button type="button" class="sm" data-pgcopia="${esc(v)}">Copiar</button>` : ''}</div>` : '';
  const tel = CONTACTO?.telefono ? telefono(CONTACTO.telefono) : '';
  app.innerHTML = `<div class="two pg">
  <div class="panel side"><h2>Mi plan</h2>
   <p style="margin:0"><b>Plan actual:</b> ${esc(NOMBRE_PLAN[p.plan] || 'Básico')}<br><b>Licencia:</b> ${licenciaOk() ? (p.licencia_hasta ? `vigente hasta el ${esc(fechaCorta(p.licencia_hasta))}${dl != null && dl <= 30 ? ` <span class="estado no">vence en ${dl} día${dl === 1 ? '' : 's'}</span>` : ''}` : 'vigente') : '<span class="estado no">no activa</span>'}</p>
   <h2 style="margin-top:10px">Mis pagos</h2>
   ${U.misPagos.length ? `<ul class="pg-hist">${U.misPagos.map(x => `<li><span><b>${usd(x.monto)}</b> · Plan ${esc(NOMBRE_PLAN[x.plan])} ${PERIODO_TXT[x.periodo] || x.periodo}${cuotaTxt(x)}<br><small>${esc(fechaCorta(x.fecha_pago))} · ${x.metodo === 'deuna' ? 'Deuna' : 'Transferencia'}${x.referencia ? ' · ' + esc(x.referencia) : ''}</small>${x.nota_admin ? `<br><small>${esc(x.nota_admin)}</small>` : ''}</span>
     <span class="pg-est ${x.estado}">${ESTADO_PAGO[x.estado]}</span>${x.estado === 'pendiente' ? `<button class="sm" data-pganula="${x.id}">${U.armado === 'pg' + x.id ? '¿Seguro?' : 'Anular'}</button>` : ''}</li>`).join('')}</ul>` : '<p class="sample" style="margin:0">Aún no has reportado pagos.</p>'}
  </div>
  <div class="panel">
   ${U.prevPago ? `<div class="aviso"><span><b>Vista previa:</b> así ve esta página un docente. Como administrador no puedes reportar pagos aquí.</span><button class="sm" data-prevsalir="">Volver a Docentes</button></div>` : ''}
   <h2>Renovar o cambiar de plan</h2>
   ${pend.length ? `<div class="aviso"><span><b>Tienes un pago en revisión.</b> Apenas se confirme, tu licencia se actualiza sola. No necesitas pagar otra vez.</span></div>` : ''}
   <p class="pg-paso"><span>1</span> Elige tu plan</p>
   <div class="pg-planes">${tarjeta('basico')}${tarjeta('pro')}</div>
   <div class="seg" role="group" aria-label="Forma de pago"><button data-pgper="anual" aria-pressed="${g.periodo === 'anual'}">Anual</button><button data-pgper="semestral" aria-pressed="${g.periodo === 'semestral'}">En 2 cuotas</button></div>
   ${g.plan === 'pro' && g.periodo !== 'mensual' && P.fundador.activo && P.fundador.texto ? `<p class="pg-fund">★ ${esc(P.fundador.texto)}</p>` : ''}
   ${(() => { if (g.periodo !== 'semestral') return `<div class="pg-total">Total a pagar: <b>${usd(pr.monto)}</b> <small>· Plan ${NOMBRE_PLAN[g.plan]} ${g.periodo === 'anual' ? 'por 1 año' : 'por 1 mes'}</small></div>`;
     const c = cuotaQueToca(g.plan), lim = new Date(); lim.setMonth(lim.getMonth() + 1);
     return `<div class="pg-total">${c}.ª cuota de 2: <b>${usd(pr.monto)}</b> <small>· Plan ${NOMBRE_PLAN[g.plan]} por 1 año</small></div>
     <p class="sample" style="margin:0">${c === 1 ? `Con esta 1.ª cuota tienes acceso por 1 mes. Paga la 2.ª cuota (${usd(pr.monto)}) hasta el ${esc(fechaCorta(iso(lim)))} y se completa tu año. Total: ${usd(pr.monto * 2)}${precioDe(g.plan, 'anual').monto < pr.monto * 2 ? ` (en un solo pago es ${usd(precioDe(g.plan, 'anual').monto)})` : ''}.` : `Con esta 2.ª cuota se completa tu año de ZauLink.`}</p>`; })()}
   ${p.plan !== g.plan && licenciaOk() && p.licencia_hasta ? `<p class="sample" style="margin:0">Al cambiar de plan, la nueva vigencia empieza el día en que se confirma tu pago.</p>` : ''}
   <p class="pg-paso"><span>2</span> Paga</p>
   ${!hayBanco && !hayDeuna ? `<p>Los datos de pago aún no están configurados. Comunícate con ${esc(CONTACTO?.nombre || 'tu proveedor de ZauLink')}${tel ? ` al WhatsApp +${esc(tel)}` : ''}.</p>` : `
   <div class="seg" role="tablist">${hayBanco ? `<button data-pgmet="transferencia" aria-pressed="${g.metodo === 'transferencia'}">Transferencia</button>` : ''}${hayDeuna ? `<button data-pgmet="deuna" aria-pressed="${g.metodo === 'deuna'}">Deuna (QR)</button>` : ''}</div>
   ${g.metodo === 'deuna' ? `<div class="pg-qr"><img src="${esc(C.deuna_qr)}" alt="Código QR de Deuna para pagar"><div><p style="margin:0">Abre <b>Deuna</b> (o la app de tu banco que lea QR), escanea el código y paga <b>${usd(pr.monto)}</b>.</p>${C.deuna_numero ? `<p style="margin:6px 0 0">También puedes pagar al celular <b>${esc(C.deuna_numero)}</b> <button type="button" class="sm" data-pgcopia="${esc(C.deuna_numero)}">Copiar</button></p>` : ''}${C.titular ? `<p class="sample" style="margin:6px 0 0">A nombre de ${esc(C.titular)}</p>` : ''}<a class="btn sm" href="${esc(C.deuna_qr)}" download="ZauLink-QR-Deuna.png" style="margin-top:8px">Guardar el QR</a></div></div>`
   : `<div class="pg-banco">${fila('Banco', C.banco)}${fila('Tipo de cuenta', C.tipo_cuenta)}${fila('Número de cuenta', C.numero, 1)}${fila('Titular', C.titular, 1)}${fila('Cédula / RUC', C.cedula, 1)}${fila('Monto', usd(pr.monto), 0)}</div>`}
   ${C.indicaciones ? `<p class="sample" style="margin:0;white-space:pre-line">${esc(C.indicaciones)}</p>` : ''}
   <p class="pg-paso"><span>3</span> Avísanos que ya pagaste</p>
   <form id="f-pago" class="row">
    <label>Número de comprobante o referencia<input id="pg-ref" maxlength="80" placeholder="Ej.: 123456789" autocomplete="off"></label>
    <label>Fecha del pago<input id="pg-fecha" type="date" value="${iso(new Date())}" max="${iso(new Date())}"></label>
    <button class="pri">Ya pagué ${usd(pr.monto)}</button>
   </form>
   ${U.pgOk ? `<div class="okmsg pg-ok"><b>✓ Listo, recibimos tu reporte.</b> Apenas se confirme el pago, tu licencia se actualiza sola.${tel ? ` Para que sea más rápido, envía la foto del comprobante por WhatsApp:<br><a class="btn wa" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${encodeURIComponent(`Hola, soy ${p.nombre || p.email} (${p.email}). Pagué ZauLink Plan ${NOMBRE_PLAN[U.pgOk.plan]} ${PERIODO_TXT[U.pgOk.periodo]}${cuotaTxt(U.pgOk)} por ${usd(U.pgOk.monto)} (${U.pgOk.metodo === 'deuna' ? 'Deuna' : 'transferencia'}${U.pgOk.referencia ? ', ref. ' + U.pgOk.referencia : ''}). Adjunto el comprobante.`)}">Enviar comprobante por WhatsApp</a>` : ''}</div>` : ''}`}
  </div></div>`;
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-pgplan],[data-pgper],[data-pgmet],[data-pgcopia],[data-pganula],[data-irpago],[data-prevpago],[data-prevsalir]'); if (!b || !D.perfil) return;
  const d = b.dataset;
  if (d.irpago != null) { ev.preventDefault(); return irPago(d.irpago || null); }
  if (d.prevsalir != null) { U.prevPago = false; U.tab = 'admin'; render(); scrollTo(0, 0); return; }
  if (d.prevpago) { U.prevPago = true; return irPago('pro'); }
  if (d.pgcopia) { try { await navigator.clipboard.writeText(d.pgcopia); toast('✓ Copiado'); } catch { toast(d.pgcopia); } return; }
  if (d.pgplan) U.pg.plan = d.pgplan; else if (d.pgper) U.pg.periodo = d.pgper; else if (d.pgmet) U.pg.metodo = d.pgmet;
  else if (d.pganula) {
    if (U.armado !== 'pg' + d.pganula) { U.armado = 'pg' + d.pganula; return vPago(); }
    U.armado = null;
    try { await q(sb.from('pagos').delete().eq('id', d.pganula)); U.misPagos = U.misPagos.filter(x => x.id !== d.pganula); toast('Reporte anulado'); } catch (e) { toast(errorTxt(e)); }
  }
  U.pgOk = null; vPago();
});
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-pago') return; ev.preventDefault();
  if (U.prevPago) { toast('Vista previa: el docente vería aquí la confirmación de su reporte'); return; }
  const g = U.pg, pr = precioDe(g.plan, g.periodo), btn = ev.target.querySelector('button.pri');
  const fila = { plan: g.plan, periodo: g.periodo, ...(g.periodo === 'semestral' ? { cuota: cuotaQueToca(g.plan) } : {}), monto: pr.monto, metodo: g.metodo, referencia: $('pg-ref').value.trim().slice(0, 80), fecha_pago: $('pg-fecha').value || iso(new Date()) };
  if (!fila.referencia) { toast('Escribe el número de comprobante o referencia'); $('pg-ref').focus(); return; }
  btn.disabled = true;
  try { const r = await q(sb.from('pagos').insert({ ...fila, docente_id: D.perfil.id }).select().single()); U.misPagos.unshift({ estado: 'pendiente', ...r }); U.pgOk = fila; await vPago(); document.querySelector('.pg-ok')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  catch (e) { toast(errorTxt(e)); btn.disabled = false; }
}, true);

// ---- Administrador: pagos por revisar y datos de cobro ----
async function cargarPagosAdmin() {
  try { U.adPagos = (await api('/api/admin', { accion: 'pagos_listar' })).pagos; } catch { U.adPagos = null; }
  try { U.cobro = await q(sb.from('datos_cobro').select('*').eq('id', 1).maybeSingle()) || {}; } catch { U.cobro = null; }
}
const pagosPendAdmin = () => (U.adPagos || []).filter(x => x.estado === 'pendiente').length;
function adminPagosPanel() {
  if (!U.adPagos && !U.cobro) return `<div class="panel"><h2>Pagos</h2><p style="margin:0">Para activar la página de pago, ejecuta <b>supabase/21_pagos.sql</b> en Supabase (una sola vez) y vuelve a entrar.</p></div>`;
  const L = U.adPagos || [], pend = L.filter(x => x.estado === 'pendiente'), otros = L.filter(x => x.estado !== 'pendiente').slice(0, 15);
  const C = U.cobro || {}, P = preciosCobro();
  const fila = x => `<tr data-pago="${x.id}"><td><b>${esc(x.docente?.nombre || '(sin nombre)')}</b><br><small>${esc(x.docente?.email || '')}</small></td>
    <td>Plan ${esc(NOMBRE_PLAN[x.plan])} ${PERIODO_TXT[x.periodo] || x.periodo}${cuotaTxt(x)}<br><small>Actual: ${esc(NOMBRE_PLAN[x.docente?.plan] || '—')}${x.docente?.licencia_hasta ? ' hasta ' + esc(fechaCorta(x.docente.licencia_hasta)) : ''}</small></td>
    <td class="n"><b>${usd(x.monto)}</b></td><td>${x.metodo === 'deuna' ? 'Deuna' : 'Transferencia'}<br><small>${esc(x.referencia)} · ${esc(fechaCorta(x.fecha_pago))}</small></td>
    <td>${x.estado === 'pendiente' ? `<div class="row" style="gap:6px"><button class="sm pri" data-pgaprobar="${x.id}">Aprobar</button><button class="sm" data-pgrechazar="${x.id}">Rechazar</button></div>` : `<span class="pg-est ${x.estado}">${ESTADO_PAGO[x.estado]}</span>${x.nota_admin ? `<br><small>${esc(x.nota_admin)}</small>` : ''}`}</td></tr>`;
  const tabla = arr => `<div class="scroll"><table class="stack"><thead><tr><th>Docente</th><th>Plan</th><th>Monto</th><th>Pago</th><th></th></tr></thead><tbody>${arr.map(fila).join('')}</tbody></table></div>`;
  return `<div class="panel" id="ad-pagos"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Pagos por revisar (${pend.length})</h2>${EN_PLAY ? '' : '<button class="sm" data-prevpago="1">Ver la página de pago como la ve el docente</button>'}</div>
   ${pend.length ? tabla(pend) + '<p class="sample">Verifica el depósito en tu banco o en Deuna antes de aprobar. Al aprobar, ZauLink pone el plan y extiende la licencia: 1 año (anual), 1 mes (1.ª cuota) o completa el año (2.ª cuota) (desde el vencimiento si es el mismo plan y aún no vence; desde hoy si cambia de plan).</p>' : '<p style="margin:0">No hay pagos por revisar.</p>'}
   ${otros.length ? `<details style="margin-top:8px"><summary>Pagos revisados (${otros.length})</summary>${tabla(otros)}</details>` : ''}
   <details class="gcaja" ${U.cobroAb ? 'open' : ''} id="cobro-caja"><summary><h2>Datos de cobro y precios</h2></summary>
   <form id="f-cobro">
    <p class="sample" style="margin:0">Esto es lo que ven los docentes en «Renovar mi plan». Escríbelo tú mismo; ZauLink lo guarda en tu base de datos.</p>
    <div class="campos4">
     <label>Banco<input id="co-banco" value="${esc(C.banco)}" placeholder="Ej.: Banco Pichincha"></label>
     <label>Tipo de cuenta<select id="co-tipo">${['', 'Ahorros', 'Corriente'].map(t => `<option ${t === C.tipo_cuenta ? 'selected' : ''} value="${t}">${t || '—'}</option>`).join('')}</select></label>
     <label>Número de cuenta<input id="co-numero" value="${esc(C.numero)}" inputmode="numeric" autocomplete="off"></label>
     <label>Titular<input id="co-titular" value="${esc(C.titular)}"></label>
     <label>Cédula / RUC<input id="co-cedula" value="${esc(C.cedula)}" inputmode="numeric" autocomplete="off"></label>
     <label>Celular de Deuna (opcional)<input id="co-dnum" value="${esc(C.deuna_numero)}" inputmode="tel"></label>
    </div>
    <div class="pg-qr-ed">${C.deuna_qr ? `<img src="${esc(C.deuna_qr)}" alt="QR de Deuna">` : '<span class="sample">Sin QR</span>'}<label>QR de Deuna (foto o captura del QR de cobro)<input type="file" id="co-qr" accept="image/*"></label>${C.deuna_qr ? '<button type="button" class="sm" id="co-qr-quitar">Quitar QR</button>' : ''}</div>
    <div class="campos4">
     <label>Básico anual ($)<input id="co-ba" type="number" min="0" step="0.01" value="${P.basico.anual}"></label>
     <label>Básico, cada una de 2 cuotas ($)<input id="co-bs" type="number" min="0" step="0.01" value="${P.basico.semestral}"></label>
     <label>Pro anual ($)<input id="co-pa" type="number" min="0" step="0.01" value="${P.pro.anual}"></label>
     <label>Pro, cada una de 2 cuotas ($)<input id="co-ps" type="number" min="0" step="0.01" value="${P.pro.semestral}"></label>
    </div>
    <label class="check"><input type="checkbox" id="co-fa" ${P.fundador.activo ? 'checked' : ''}> Precio de fundador para el Pro (anual y en 2 cuotas)</label>
    <div class="row"><label style="flex:0 1 150px">Fundador anual ($)<input id="co-fp" type="number" min="0" step="0.01" value="${P.fundador.anual}"></label><label style="flex:0 1 190px">Fundador, cada una de 2 cuotas ($)<input id="co-fs" type="number" min="0" step="0.01" value="${P.fundador.semestral}"></label><label style="flex:1 1 260px">Texto que ven los docentes<input id="co-ft" value="${esc(P.fundador.texto)}" maxlength="160"></label></div>
    ${'prueba_dias' in C ? `<h3 style="margin:8px 0 0">Registro y prueba gratis</h3>
    <label class="check"><input type="checkbox" id="co-reg" ${C.registro_abierto ? 'checked' : ''}> Permitir que los docentes creen su cuenta solos («Crear cuenta gratis»)</label>
    <div class="row"><label style="flex:0 1 160px">Días de prueba<input id="co-pd" type="number" min="1" max="60" value="${C.prueba_dias}"></label><label style="flex:0 1 200px">Plan durante la prueba<select id="co-pp"><option value="pro" ${C.prueba_plan === 'pro' ? 'selected' : ''}>Pro</option><option value="basico" ${C.prueba_plan === 'basico' ? 'selected' : ''}>Básico</option></select></label></div>` : ''}
    <label>Indicaciones adicionales (opcional)<textarea id="co-ind" rows="2" placeholder="Ej.: En el concepto de la transferencia escribe tu nombre.">${esc(C.indicaciones)}</textarea></label>
    <button class="pri" style="justify-self:start">Guardar datos de cobro</button>
   </form></details>
  </div>`;
}
function leerQR(file) {
  return new Promise((ok, mal) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude leer esa imagen')); }; img.src = url;
  });
}
document.addEventListener('toggle', ev => { if (ev.target.id === 'cobro-caja') U.cobroAb = ev.target.open; }, true);
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'co-qr' || !ev.target.files[0]) return;
  try { U.qrNuevo = await leerQR(ev.target.files[0]); const box = ev.target.closest('.pg-qr-ed'); box.querySelector('img, .sample').outerHTML = `<img src="${U.qrNuevo}" alt="QR de Deuna">`; toast('QR listo: toca «Guardar datos de cobro»'); }
  catch (e) { toast(e.message); }
}, true);
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-pgaprobar],[data-pgrechazar],#co-qr-quitar'); if (!b || !esAdmin()) return;
  if (b.id === 'co-qr-quitar') { U.qrNuevo = ''; b.closest('.pg-qr-ed').querySelector('img').outerHTML = '<span class="sample">Sin QR (guarda para confirmar)</span>'; b.remove(); return; }
  const id = b.dataset.pgaprobar || b.dataset.pgrechazar, aprobar = !!b.dataset.pgaprobar;
  const x = U.adPagos.find(p => p.id === id);
  let nota = '';
  if (!aprobar) { nota = prompt('Motivo (lo verá el docente):', 'No encontramos el depósito. Revisa el número de comprobante.'); if (nota == null) return; }
  b.disabled = true;
  try { const r = await api('/api/admin', { accion: 'pago_resolver', id, aprobar, nota });
    toast(aprobar ? `✓ ${x?.docente?.nombre || 'Docente'}: Plan ${NOMBRE_PLAN[x?.plan]} hasta el ${fechaCorta(r.hasta)}` : 'Pago marcado como no confirmado');
    U.admin = null; await cargarPagosAdmin(); vAdmin(); }
  catch (e) { toast(e.message); b.disabled = false; }
});
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-cobro') return; ev.preventDefault();
  const v = id => $(id).value.trim(), n = id => Math.max(0, Number($(id).value) || 0), P0 = preciosCobro();
  const cambios = { banco: v('co-banco'), tipo_cuenta: v('co-tipo'), numero: v('co-numero'), titular: v('co-titular'), cedula: v('co-cedula'), deuna_numero: v('co-dnum'), indicaciones: v('co-ind'),
    precios: { basico: { anual: n('co-ba'), semestral: n('co-bs'), mensual: P0.basico.mensual }, pro: { anual: n('co-pa'), semestral: n('co-ps'), mensual: P0.pro.mensual }, fundador: { activo: $('co-fa').checked, anual: n('co-fp'), semestral: n('co-fs'), texto: v('co-ft') } }, actualizado: new Date().toISOString() };
  if ($('co-pd')) Object.assign(cambios, { registro_abierto: $('co-reg').checked, prueba_dias: Math.min(60, Math.max(1, Math.round(n('co-pd')) || 7)), prueba_plan: v('co-pp') });
  if (U.qrNuevo != null) cambios.deuna_qr = U.qrNuevo;
  const btn = ev.target.querySelector('button.pri'); btn.disabled = true;
  try { await q(sb.from('datos_cobro').update(cambios).eq('id', 1)); Object.assign(U.cobro, cambios); U.qrNuevo = null; U.cobroAb = true; toast('Datos de cobro guardados'); vAdmin(); }
  catch (e) { toast(errorTxt(e)); btn.disabled = false; }
}, true);

// ---------- ADMIN ----------
async function vAdmin() {
  if (!esAdmin()) { U.tab = 'panel'; return render(); }
  if (!U.admin) {
    app.innerHTML = '<div class="cargando">Cargando docentes…</div>';
    try { U.admin = (await api('/api/admin', { accion: 'listar' })).docentes; U.adminInst = await api('/api/admin', { accion: 'inst_listar' }).catch(() => null); await cargarPagosAdmin(); } catch (e) { app.innerHTML = `<div class="panel"><p class="nota">${esc(e.message)}</p></div>`; return; }
    if (U.tab !== 'admin') return;
    return render();
  }
  const hoy = iso(new Date()), en1 = new Date(); en1.setFullYear(en1.getFullYear() + 1);
  const vig = d => d.activo && (!d.licencia_hasta || d.licencia_hasta >= hoy);
  app.innerHTML = `${adminPagosPanel()}<div class="two adm">
  <form class="panel side" id="f-docente"><h2>Nuevo docente</h2>
   <label>Nombre<input id="a-nombre" required></label>
   <label>Correo (será su usuario)<input id="a-email" type="email" required></label>
   <label>Contraseña temporal<input id="a-clave" value="${genClave()}" required minlength="8"></label>
   <label>Licencia hasta<input id="a-hasta" type="date" value="${iso(en1)}"></label>
   <label>Plan<select id="a-plan"><option value="basico">Básico (${LIMITES?.basico || 50} correos/día)</option><option value="pro">Pro (todo incluido)</option></select></label>
   <button class="pri">Crear cuenta</button>
   <p class="sample">Entrégale al docente su correo y la contraseña temporal; podrá cambiarla en «Mi perfil».</p>
  </form>
  <div class="panel"><h2>Docentes (${U.admin.length})</h2>
   <p style="margin:0">${U.admin.filter(vig).length} con licencia vigente · ${U.admin.reduce((s, d) => s + d.comunicados30, 0)} comunicados en los últimos 30 días.</p>
   <div class="scroll"><table class="stack adm-tabla"><thead><tr><th>Docente</th><th>Licencia</th><th>Plan</th><th>Formatos</th><th>Institución</th><th>Uso <small>(30 días)</small></th></tr></thead><tbody>
   ${U.admin.map(d => `<tr data-doc="${d.id}"><td><b>${esc(d.nombre || '(sin nombre)')}</b><br><small>${esc(d.email)}${d.rol === 'admin' ? ' · admin' : ''}</small><br><button class="sm" data-clave="${d.id}" style="margin-top:6px">Nueva contraseña</button></td>
    <td><div class="adm-lic"><input type="date" data-adm="licencia_hasta" value="${esc(d.licencia_hasta || '')}" aria-label="Licencia hasta">
     <label class="check" style="font-weight:500"><input type="checkbox" data-adm="activo" ${d.activo ? 'checked' : ''}> Activo</label>
     <span class="estado ${vig(d) ? 'si' : 'no'}">${vig(d) ? 'Vigente' : 'Inactiva'}</span>${d.en_prueba ? `<br><span class="pg-est pendiente">Prueba${d.origen === 'registro' ? ' · se registró solo' : ''}</span>` : ''}${'terminos_version' in d && d.rol !== 'admin' ? `<br><small title="Términos y Política de privacidad">${d.terminos_aceptados_en ? `Aceptó términos ${esc(fechaCorta(d.terminos_aceptados_en.slice(0, 10)))}${d.terminos_version !== TERMINOS_VERSION ? ' (versión anterior)' : ''}` : 'Términos: pendiente'}</small>` : ''}</div></td>
    <td>${d.rol === 'admin' ? '<small>todo incluido</small>' : `<select data-adm="plan" aria-label="Plan"><option value="basico" ${d.plan !== 'pro' ? 'selected' : ''}>Básico</option><option value="pro" ${d.plan === 'pro' ? 'selected' : ''}>Pro</option></select>`}</td>
    <td>${d.rol === 'admin' ? '<small>todos</small>' : `<div class="adm-formatos">${Object.entries(INST).map(([k, v]) => `<label class="check" style="font-weight:500;white-space:nowrap"><input type="checkbox" data-adm="mod_${k}" ${(d.modulos || []).includes(k) ? 'checked' : ''}> ${esc(v.boton)}</label>`).join('')}</div>`}</td>
    <td><div class="adm-inst">${adminInstCelda(d)}</div></td>
    <td class="adm-uso"><b>${d.estudiantes}</b> estudiantes<br><b>${d.comunicados30}</b> comunicados</td>
    </tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Los cambios de licencia y estado se guardan solos. Deja la fecha vacía para una licencia sin vencimiento.</p>
   ${U.claveNueva ? `<p class="okmsg">Nueva contraseña de ${esc(U.claveNueva.email)}: <span style="font-family:ui-monospace,monospace;user-select:all">${esc(U.claveNueva.clave)}</span></p>` : ''}
  </div></div>${adminInstPanel()}`;
}

// Herramientas de Calificaciones: cada grupo recuerda si quedó abierto
const herrAb = (k, porDefecto) => (U.herr && k in U.herr ? U.herr[k] : porDefecto) ? 'open' : '';
document.addEventListener('toggle', ev => { const d = ev.target; if (d.dataset?.herr) { U.herr = U.herr || {}; U.herr[d.dataset.herr] = d.open; } }, true);

// ---------- PLAN INSTITUCIONAL (SQL 19): cursos y nómina de la institución, tutores y consolidado ----------
// Cada docente conserva sus cursos y los vincula al curso de la institución (o lo trae ya hecho).
// El docente entrega al tutor sus notas ya calculadas; el tutor ve el consolidado y registra el comportamiento.
const COMP = ['A', 'B', 'C', 'D', 'E'];
const COMP_TXT = { A: 'Muy satisfactorio', B: 'Satisfactorio', C: 'Poco satisfactorio', D: 'Mejorable', E: 'Insatisfactorio' };
const esCoord = () => D.inst?.rol === 'coordinador';
const icurso = id => (D.icursos || []).find(c => c.id === id);
const iestDe = id => (D.iests || []).filter(e => e.inst_curso_id === id && e.activo !== false).sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre, 'es'));
const miembro = id => (D.inst?.miembros || []).find(m => m.id === id);
const misTutorias = () => (D.icursos || []).filter(c => c.tutor_id === D.perfil.id);
const verConsolidado = () => esCoord() || misTutorias().length > 0;
const fechaHoraLocal = s => { if (!s) return ''; const d = new Date(s); return `${d.getDate()} de ${MESES[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

async function cargarInst() {
  D.inst = null; D.icursos = []; D.iests = []; D.misEntregas = {};
  let info = null;
  try { const r = await sb.rpc('inst_info'); if (!r.error) info = r.data; } catch {}
  if (!info || !info.institucion) return;
  D.inst = info;
  const [cs, es, ent] = await Promise.all([
    q(sb.from('inst_cursos').select('*').order('orden').order('nombre')),
    todo(() => sb.from('inst_estudiantes').select('*').order('nombre')),
    todo(() => sb.from('consolidado_notas').select('inst_curso_id,entregado').eq('docente_id', D.perfil.id)).catch(() => []),
  ]);
  D.icursos = cs; D.iests = es;
  for (const r of ent) if (!D.misEntregas[r.inst_curso_id] || r.entregado > D.misEntregas[r.inst_curso_id]) D.misEntregas[r.inst_curso_id] = r.entregado;
}

function vInst() {
  if (!D.inst) { U.tab = 'panel'; return render(); }
  const subs = [verConsolidado() && ['consol', 'Consolidado del tutor'], ['vinc', 'Mis cursos'], (esCoord() || misTutorias().length) && ['cursos', esCoord() ? 'Cursos y nómina' : 'Nómina de mi curso'], esCoord() && ['docentes', 'Docentes']].filter(Boolean);
  if (!subs.some(([k]) => k === U.iSub)) U.iSub = subs[0][0];
  const cab = `<div class="panel noprint inst-cab"><div><h2 style="margin:0">${esc(D.inst.institucion.nombre)}</h2>
    <p class="sample" style="margin:2px 0 0">Plan Institucional · ${esCoord() ? 'Coordinador/a' : misTutorias().length ? 'Docente tutor/a de ' + misTutorias().map(c => esc(c.nombre)).join(', ') : 'Docente'}</p></div>
    <div class="sub-tabs">${subs.map(([k, l]) => `<button data-isub="${k}" aria-pressed="${U.iSub === k}">${l}</button>`).join('')}</div></div>`;
  const cuerpo = { consol: vConsolidado, vinc: vVincular, cursos: vICursos, docentes: vIDocentes }[U.iSub]();
  app.innerHTML = avisoLicencia() + cab + cuerpo;
}

// ---- Mis cursos: vincular los cursos propios (opción A) o traer uno de la institución (opción B) ----
function vVincular() {
  const usados = new Set(D.cursos.map(c => c.inst_curso_id).filter(Boolean));
  const opciones = sel => `<option value="">— Sin vincular —</option>${D.icursos.map(ic => `<option value="${ic.id}" ${ic.id === sel ? 'selected' : ''}>${esc(ic.nombre)}</option>`).join('')}`;
  const tarjeta = c => {
    const ests = estDe(c.id), ic = icurso(c.inst_curso_id);
    if (!ic) return `<div class="ivinc"><div class="ivinc-cab"><b>${esc(c.nombre)}</b><label class="sel-inline">Curso de la institución<select data-ivinc="${c.id}">${opciones('')}</select></label></div><p class="sample" style="margin:0">${ests.length} estudiantes · sin vincular</p></div>`;
    const nom = iestDe(ic.id), tomados = new Set(ests.map(e => e.inst_est_id).filter(Boolean)), sin = ests.filter(e => !e.inst_est_id);
    const libres = nom.filter(n => !tomados.has(n.id));
    return `<div class="ivinc ok"><div class="ivinc-cab"><b>${esc(c.nombre)}</b><label class="sel-inline">Curso de la institución<select data-ivinc="${c.id}">${opciones(ic.id)}</select></label></div>
      <p style="margin:0">${sin.length ? `<span class="estado no">${ests.length - sin.length} de ${ests.length} enlazados</span>` : `<span class="estado si">✓ Los ${ests.length} estudiantes enlazados</span>`} · Tutor/a: <b>${esc(miembro(ic.tutor_id)?.nombre || 'sin asignar')}</b>${D.misEntregas[ic.id] ? ` · Notas entregadas: ${esc(fechaHoraLocal(D.misEntregas[ic.id]))}` : ''}</p>
      ${sin.length ? `<button class="sm" data-iauto="${c.id}" style="justify-self:start">Emparejar por nombre con la nómina</button>
      <details ${sin.length <= 8 ? 'open' : ''}><summary>${sin.length} sin enlazar: elige a quién corresponde</summary>
       <div class="iemp">${sin.map(e => `<label><span>${esc(e.nombre)}</span><select data-iemp="${e.id}"><option value="">— Elige de la nómina —</option>${libres.map(n => `<option value="${n.id}">${esc(n.nombre)}</option>`).join('')}</select></label>`).join('')}</div>
       ${!nom.length ? '<p class="sample">La nómina de este curso aún está vacía. El coordinador o el tutor debe cargarla.</p>' : ''}
      </details>` : ''}</div>`;
  };
  const libresInst = D.icursos.filter(ic => !usados.has(ic.id));
  return `<div class="panel"><h2>Mis cursos</h2>
   <p class="sample">Vincula cada curso tuyo con el de la institución. Así tus estudiantes quedan enlazados a la nómina oficial y puedes entregar tus notas al tutor desde <b>Calificaciones</b>. Tus notas e insumos siguen siendo solo tuyos: el tutor ve únicamente los promedios que entregas.</p>
   ${D.cursos.length ? D.cursos.map(tarjeta).join('') : '<p class="vacio">Aún no tienes cursos propios.</p>'}
  </div>
  <div class="panel"><h2>Traer un curso de la institución</h2>
   <p class="sample">Si aún no tienes el curso en ZauLink, tráelo con su nómina ya cargada y enlazada. Luego solo completa los datos de los representantes en <b>Cursos y estudiantes</b>.</p>
   ${libresInst.length ? `<div class="row"><select id="i-traer" style="flex:1 1 220px">${libresInst.map(ic => `<option value="${ic.id}">${esc(ic.nombre)} (${iestDe(ic.id).length} estudiantes)</option>`).join('')}</select><button class="pri" id="i-traer-btn">Traer curso</button></div>` : '<p class="vacio">Ya tienes vinculados todos los cursos de la institución, o aún no hay cursos creados.</p>'}
  </div>`;
}
async function vincularCurso(cursoId, icId) {
  const c = curso(cursoId);
  await q(sb.from('cursos').update({ inst_curso_id: icId || null }).eq('id', cursoId));
  c.inst_curso_id = icId || null;
  estDe(cursoId).forEach(e => { e.inst_est_id = null; });
  if (icId) { const n = await emparejarCurso(cursoId); toast(`Curso vinculado: ${n} estudiante(s) enlazados por nombre`); } else toast('Curso desvinculado');
}
async function emparejarCurso(cursoId) {
  const c = curso(cursoId), nom = iestDe(c?.inst_curso_id); if (!nom.length) return 0;
  const tomados = new Set(estDe(cursoId).map(e => e.inst_est_id).filter(Boolean));
  const cambios = [];
  for (const e of estDe(cursoId).filter(e => !e.inst_est_id)) {
    const m = emparejarEst(nom.filter(n => !tomados.has(n.id)), e.nombre);
    if (m) { tomados.add(m.id); cambios.push([e, m.id]); }
  }
  for (let i = 0; i < cambios.length; i += 10)
    await Promise.all(cambios.slice(i, i + 10).map(([e, id]) => q(sb.from('estudiantes').update({ inst_est_id: id }).eq('id', e.id)).then(() => { e.inst_est_id = id; })));
  return cambios.length;
}
async function traerCurso(icId) {
  const ic = icurso(icId); if (!ic) return;
  let nombre = ic.nombre; if (D.cursos.some(c => norm(c.nombre) === norm(nombre))) nombre += ' (institución)';
  const [nuevo] = await q(sb.from('cursos').insert({ nombre, orden: D.cursos.length + 1, inst_curso_id: ic.id }).select());
  D.cursos.push(nuevo);
  const filas = iestDe(ic.id).map(n => ({ curso_id: nuevo.id, nombre: n.nombre, inst_est_id: n.id }));
  for (let i = 0; i < filas.length; i += 200) D.estudiantes.push(...await q(sb.from('estudiantes').insert(filas.slice(i, i + 200)).select()));
  toast(`Curso ${nombre} creado con ${filas.length} estudiantes`);
}

// ---- Cursos y nómina (coordinador: todos; tutor: los suyos) ----
function vICursos() {
  const editables = esCoord() ? D.icursos : misTutorias();
  if (!editables.some(c => c.id === U.iCurso)) U.iCurso = editables[0]?.id || null;
  const ic = icurso(U.iCurso), nom = ic ? iestDe(ic.id) : [];
  const docentes = (D.inst.miembros || []);
  return `<div class="two">
  <div class="panel side">
   <h2>${esCoord() ? 'Cursos de la institución' : 'Mi curso'}</h2>
   ${esCoord() ? `<form id="f-icurso" class="row"><input id="ic-nombre" placeholder="Ej.: 8vo A, 1ro BGU B" required style="flex:1 1 160px"><button class="pri">Agregar curso</button></form>` : ''}
   <div class="icursos">${editables.map(c => `<div class="icurso ${c.id === U.iCurso ? 'sel' : ''}">
     <button class="icurso-n" data-icsel="${c.id}" aria-pressed="${c.id === U.iCurso}"><b>${esc(c.nombre)}</b><small>${iestDe(c.id).length} estudiantes · tutor/a: ${esc(miembro(c.tutor_id)?.nombre || 'sin asignar')}</small></button>
     ${esCoord() ? `<label class="sel-inline">Tutor/a<select data-itutor="${c.id}"><option value="">— Sin asignar —</option>${docentes.map(m => `<option value="${m.id}" ${m.id === c.tutor_id ? 'selected' : ''}>${esc(m.nombre || m.email || 'Docente')}</option>`).join('')}</select></label>
     <button class="sm x" data-icdel="${c.id}">${U.armado === 'ic' + c.id ? '¿Borrar curso y nómina?' : 'Eliminar'}</button>` : ''}
   </div>`).join('') || '<p class="vacio">Todavía no hay cursos. Agrega el primero.</p>'}</div>
  </div>
  <div class="panel">
   ${ic ? `<h2>Nómina de ${esc(ic.nombre)} (${nom.length})</h2>
   <p class="sample">Es la lista oficial del curso (como en el SIEE). Los docentes enlazan a sus estudiantes con esta lista y el consolidado sale en este orden.</p>
   <label>Pegar estudiantes (uno por línea; puede incluir la cédula)<textarea id="ic-pegar" rows="5" placeholder="ALVARADO PAZ MATEO&#10;1723456789	BENÍTEZ ROJAS SOFÍA"></textarea></label>
   <button class="pri" id="ic-agregar" style="justify-self:start">Agregar a la nómina</button>
   ${nom.length ? `<div class="scroll"><table class="stack inom"><thead><tr><th>N.º</th><th>Estudiante</th><th>Cédula</th><th></th></tr></thead><tbody>
    ${nom.map((n, i) => `<tr><td class="n">${i + 1}</td><td>${esc(n.nombre)}</td><td>${esc(n.cedula || '')}</td><td><button class="sm x" data-iedel="${n.id}">${U.armado === 'ie' + n.id ? '¿Quitar?' : 'Quitar'}</button></td></tr>`).join('')}
   </tbody></table></div>` : '<p class="vacio">La nómina está vacía. Pégala desde el SIEE o desde Excel.</p>'}` : '<p class="vacio">Elige un curso.</p>'}
  </div></div>`;
}
function leerNominaTexto(txt) {
  const out = [];
  for (const l of String(txt).split(/\r?\n/)) {
    const partes = l.split(/\t|;|,(?=\s*\d{10})/).map(x => x.trim()).filter(Boolean); if (!partes.length) continue;
    const ced = partes.find(x => /^\d{10}$/.test(x.replace(/[\s-]/g, ''))) || '';
    const nombre = partes.filter(x => x !== ced && !/^\d{1,3}[.)]?$/.test(x)).sort((a, b) => b.length - a.length)[0] || '';
    if (nombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '').length >= 3) out.push({ nombre: nombre.replace(/^\d+[.)-]\s*/, ''), cedula: ced.replace(/[\s-]/g, '') });
  }
  return out;
}

// ---- Docentes de la institución (coordinador) ----
function vIDocentes() {
  const tut = id => D.icursos.filter(c => c.tutor_id === id).map(c => c.nombre).join(', ');
  return `<div class="two">
  <form class="panel side" id="f-idoc"><h2>Agregar docente</h2>
   <p class="sample">El docente debe tener ya su cuenta de ZauLink. Escribe el correo con el que entra.</p>
   <label>Correo del docente<input id="id-correo" type="email" required></label>
   <label>Rol<select id="id-rol"><option value="docente">Docente</option><option value="coordinador">Coordinador/a</option></select></label>
   <button class="pri">Agregar a la institución</button>
  </form>
  <div class="panel"><h2>Docentes (${D.inst.miembros.length})</h2>
   <div class="scroll"><table class="stack"><thead><tr><th>Docente</th><th>Rol</th><th>Tutor/a de</th><th></th></tr></thead><tbody>
   ${D.inst.miembros.map(m => `<tr><td><b>${esc(m.nombre || '(sin nombre)')}</b>${m.email ? `<br><small>${esc(m.email)}</small>` : ''}</td><td>${m.rol === 'coordinador' ? 'Coordinador/a' : 'Docente'}</td><td>${esc(tut(m.id) || '—')}</td>
    <td>${m.id === D.perfil.id ? '<small>(tú)</small>' : `<button class="sm x" data-idquitar="${m.id}">${U.armado === 'id' + m.id ? '¿Quitar de la institución?' : 'Quitar'}</button>`}</td></tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Al quitar a un docente, sus cursos dejan de estar vinculados. Las notas que ya entregó se conservan en el consolidado.</p>
  </div></div>`;
}

// ---- Consolidado del tutor ----
async function cargarConsolidado(icId) {
  const [notas, comp, docs] = await Promise.all([
    todo(() => sb.from('consolidado_notas').select('*').eq('inst_curso_id', icId)),
    todo(() => sb.from('comportamiento').select('*').eq('inst_curso_id', icId)).catch(() => []),
    sb.rpc('inst_docentes_curso', { c: icId }).then(r => r.data || []).catch(() => []),
  ]);
  U.cons = U.cons || {}; U.cons[icId] = { notas, comp, docs, at: Date.now() };
}
function datosConsolidado(icId, t) {
  const C = U.cons[icId], nom = iestDe(icId);
  const nombreDoc = id => C.docs.find(d => d.docente_id === id)?.nombre || miembro(id)?.nombre || 'Docente';
  const cols = [...new Map(C.notas.map(r => [r.docente_id + '|' + r.asignatura, { k: r.docente_id + '|' + r.asignatura, asig: r.asignatura, doc: nombreDoc(r.docente_id) }])).values()]
    .sort((a, b) => a.asig.localeCompare(b.asig, 'es') || a.doc.localeCompare(b.doc, 'es'));
  const val = r => r == null ? null : t === 'A' ? (r.final ?? r.anual) : r['t' + t];
  const idx = new Map(C.notas.map(r => [r.inst_est_id + '|' + r.docente_id + '|' + r.asignatura, r]));
  const filas = nom.map((e, i) => {
    const vals = cols.map(c => { const v = val(idx.get(e.id + '|' + c.k)); return v == null ? null : Number(v); });
    const con = vals.filter(v => v != null);
    const comp = t === 'A' ? null : C.comp.find(x => x.inst_est_id === e.id && x.trimestre === t)?.valor || '';
    return { n: i + 1, e, vals, prom: con.length ? r2(prom(con)) : null, bajas: cols.filter((c, j) => vals[j] != null && vals[j] < umbral()).map(c => c.asig), comp };
  });
  return { cols, filas };
}
function vConsolidado() {
  const lista = esCoord() ? D.icursos : misTutorias();
  if (!lista.length) return '<div class="panel"><p class="vacio">Aún no hay cursos en la institución.</p></div>';
  if (!lista.some(c => c.id === U.iCurso)) U.iCurso = lista[0].id;
  const icId = U.iCurso, ic = icurso(icId), t = U.iTri || 1;
  if (U.cons?.[icId] && Date.now() - U.cons[icId].at > 5 * 60e3) delete U.cons[icId];
  if (!U.cons?.[icId]) { cargarConsolidado(icId).then(() => U.tab === 'inst' && U.iSub === 'consol' && vInst()).catch(e => toast(errorTxt(e))); return '<div class="cargando">Cargando el consolidado…</div>'; }
  const C = U.cons[icId], { cols, filas } = datosConsolidado(icId, t), puedeComp = ic.tutor_id === D.perfil.id;
  const entregaDe = id => { const r = C.notas.filter(x => x.docente_id === id); return r.length ? { asigs: [...new Set(r.map(x => x.asignatura))], at: r.reduce((m, x) => x.entregado > m ? x.entregado : m, '') } : null; };
  const docs = [...new Map([...C.docs.map(d => [d.docente_id, d.nombre]), ...C.notas.map(r => [r.docente_id, C.docs.find(d => d.docente_id === r.docente_id)?.nombre || miembro(r.docente_id)?.nombre || 'Docente'])]).entries()];
  const riesgo = filas.filter(f => f.bajas.length);
  const titT = t === 'A' ? 'Promedio anual (con supletorio)' : `${t}.º trimestre`;
  const celda = v => v == null ? '<td class="n vacia">—</td>' : `<td class="n${v < umbral() ? ' baja' : ''}">${f2(v)}</td>`;
  return `<div class="panel noprint">
   <div class="row" style="align-items:flex-end;gap:12px">
    <label style="flex:1 1 200px">Curso<select id="i-ccurso">${lista.map(c => `<option value="${c.id}" ${c.id === icId ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
    <div><b class="lbl">Período</b><div class="cursos">${[1, 2, 3].map(n => `<button data-itri="${n}" aria-pressed="${n === t}">${n}.º trimestre</button>`).join('')}<button data-itri="A" aria-pressed="${t === 'A'}">Anual</button></div></div>
   </div>
   <div class="row"><button id="i-recargar" class="sm">↻ Actualizar</button><button id="i-excel" class="sm">Descargar Excel</button><button id="i-pdf" class="sm">Imprimir o guardar PDF</button>
    <span class="sample">Actualizado ${esc(fechaHoraLocal(new Date(C.at).toISOString()))}</span></div>
  </div>
  <div class="panel noprint"><h3 style="margin:0">Entregas de notas</h3>
   <div class="ientregas">${docs.length ? docs.map(([id, n]) => { const en = entregaDe(id); return `<div class="${en ? 'si' : 'no'}"><b>${esc(n)}</b><small>${en ? `${esc(en.asigs.join(', '))} · ${esc(fechaHoraLocal(en.at))}` : 'Aún no entrega notas'}</small></div>`; }).join('') : '<p class="sample" style="margin:0">Ningún docente ha vinculado todavía su curso con este.</p>'}</div>
  </div>
  <div class="panel cons-hoja">
   <div class="cons-tit"><b>${esc(D.inst.institucion.nombre)}</b><span>Consolidado de calificaciones · ${esc(ic.nombre)} · ${esc(titT)} · Año lectivo ${esc(anioLectivo(new Date()))}</span><span>Tutor/a: ${esc(miembro(ic.tutor_id)?.nombre || '—')}</span></div>
   ${cols.length || filas.length ? `<div class="scroll"><table class="tcons"><thead><tr><th>N.º</th><th class="izq">Estudiante</th>${cols.map(c => `<th><span>${esc(c.asig)}</span><small>${esc(c.doc)}</small></th>`).join('')}<th>Promedio</th>${t === 'A' ? '' : '<th>Comportamiento</th>'}</tr></thead><tbody>
    ${filas.map(f => `<tr><td class="n">${f.n}</td><td class="izq">${esc(f.e.nombre)}</td>${f.vals.map(celda).join('')}${f.prom == null ? '<td class="n vacia">—</td>' : `<td class="n prom${f.prom < umbral() ? ' baja' : ''}">${f2(f.prom)}</td>`}
     ${t === 'A' ? '' : `<td class="n">${puedeComp ? `<select class="comp" data-icomp="${f.e.id}" aria-label="Comportamiento de ${esc(f.e.nombre)}"><option value=""></option>${COMP.map(x => `<option ${x === f.comp ? 'selected' : ''}>${x}</option>`).join('')}</select><span class="solo-print">${esc(f.comp)}</span>` : esc(f.comp || '—')}</td>`}</tr>`).join('')}
   </tbody></table></div>` : '<p class="vacio">La nómina de este curso está vacía.</p>'}
   ${t === 'A' ? '' : `<p class="sample cons-ley">Comportamiento: ${COMP.map(x => `<b>${x}</b> ${COMP_TXT[x]}`).join(' · ')}</p>`}
   <div class="cons-firmas"><div><span class="linea"></span>Tutor/a: ${esc(miembro(ic.tutor_id)?.nombre || '')}</div><div><span class="linea"></span>Coordinación / Secretaría</div></div>
  </div>
  <div class="panel noprint"><h3 style="margin:0">Estudiantes en riesgo (${riesgo.length})</h3>
   ${riesgo.length ? `<ul class="iriesgo">${riesgo.map(f => `<li><b>${esc(f.e.nombre)}</b>: ${esc(f.bajas.join(', '))}</li>`).join('')}</ul>` : `<p class="sample" style="margin:0">Ningún estudiante tiene asignaturas bajo ${f2(umbral())} en este período.</p>`}
  </div>`;
}
async function excelConsolidado() {
  const icId = U.iCurso, ic = icurso(icId), t = U.iTri || 1, { cols, filas } = datosConsolidado(icId, t);
  await cargarXLSX();
  const per = t === 'A' ? 'Anual' : `${t}.º trimestre`;
  const aoa = [[D.inst.institucion.nombre], [`Consolidado de calificaciones · ${ic.nombre} · ${per} · Año lectivo ${anioLectivo(new Date())}`], [`Tutor/a: ${miembro(ic.tutor_id)?.nombre || ''}`], [],
    ['N.º', 'Estudiante', ...cols.map(c => `${c.asig} (${c.doc})`), 'Promedio', ...(t === 'A' ? [] : ['Comportamiento'])],
    ...filas.map(f => [f.n, f.e.nombre, ...f.vals.map(v => v ?? ''), f.prom ?? '', ...(t === 'A' ? [] : [f.comp])])];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 5 }, { wch: 38 }, ...cols.map(() => ({ wch: 14 })), { wch: 10 }, { wch: 15 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Consolidado');
  await descargarB64(limpiaNombreArchivo(`Consolidado ${ic.nombre} ${per}`) + '.xlsx', XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// ---- Entregar notas al tutor (desde Calificaciones) ----
function bloqueEntrega(c) {
  const cu = curso(c); if (!D.inst || !cu?.inst_curso_id) return '';
  const ic = icurso(cu.inst_curso_id), sin = estDe(c).filter(e => !e.inst_est_id).length;
  const pend = !D.misEntregas[cu.inst_curso_id];
  return `<details data-herr="tutor" ${herrAb('tutor', false)}><summary>${ico('flecha')}Entregar al tutor${pend ? '<span class="pill">Pendiente</span>' : ''}</summary><div class="herr-c">
    <button type="button" class="pri" id="n-entregar">Entregar notas al tutor de ${esc(ic?.nombre || '')}</button>
    <p class="sample">Envía al tutor/a (${esc(miembro(ic?.tutor_id)?.nombre || 'sin asignar')}) los promedios de los tres trimestres, el anual y el supletorio de todas tus asignaturas de este curso. Puedes volver a entregarlas cuando cambien.${D.misEntregas[cu.inst_curso_id] ? ` Última entrega: <b>${esc(fechaHoraLocal(D.misEntregas[cu.inst_curso_id]))}</b>.` : ''}${sin ? ` <b>${sin} estudiante(s) sin enlazar</b> no se entregan: revísalos en Institución › Mis cursos.` : ''}</p>
   </div></details>`;
}
async function entregarNotas(c) {
  const cu = curso(c); if (!cu?.inst_curso_id) return;
  await cargarNotas(c);
  const filas = [];
  for (const e of estDe(c).filter(e => e.inst_est_id)) for (const a of asigsDelCurso(c)) {
    const [t1, t2, t3] = [1, 2, 3].map(t => promTri(c, a.id, t, e.id)?.p ?? null), fa = finalAsig(c, a.id, e.id);
    if (t1 == null && t2 == null && t3 == null) continue;
    filas.push({ inst_est_id: e.inst_est_id, inst_curso_id: cu.inst_curso_id, docente_id: D.perfil.id, asignatura: a.nombre, t1, t2, t3, anual: fa?.an ?? null, supletorio: fa?.sup ?? null, final: fa?.fin ?? null });
  }
  if (!filas.length) { toast('No hay notas para entregar en este curso'); return; }
  for (let i = 0; i < filas.length; i += 200) await q(sb.from('consolidado_notas').upsert(filas.slice(i, i + 200), { onConflict: 'inst_est_id,docente_id,asignatura' }));
  D.misEntregas[cu.inst_curso_id] = new Date().toISOString();
  if (U.cons) delete U.cons[cu.inst_curso_id];
  const nAs = new Set(filas.map(f => f.asignatura)).size;
  toast(`Notas entregadas al tutor: ${new Set(filas.map(f => f.inst_est_id)).size} estudiantes, ${nAs} asignatura(s)`);
}

document.addEventListener('click', ev => { if (ev.target.closest('[data-mascerrar]')) { U.mas = false; $('mas').hidden = true; $('mas-abrir')?.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && U.mas) { U.mas = false; $('mas').hidden = true; $('mas-abrir')?.focus(); } });
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b || !D.perfil) return;
  const d = b.dataset;
  const rehacer = () => { if (U.tab === 'inst') vInst(); };
  try {
    if (d.isub) { U.iSub = d.isub; vInst(); scrollTo(0, 0); return; }
    if (d.icsel) { U.iCurso = d.icsel; vInst(); return; }
    if (d.itri) { U.iTri = d.itri === 'A' ? 'A' : Number(d.itri); vInst(); return; }
    if (b.id === 'i-recargar') { b.disabled = true; await cargarConsolidado(U.iCurso); vInst(); return; }
    if (b.id === 'i-excel') { await excelConsolidado(); return; }
    if (b.id === 'i-pdf') {
      let st = $('cons-print'); if (!st) { st = document.createElement('style'); st.id = 'cons-print'; st.textContent = '@page{size:A4 landscape;margin:10mm}'; document.head.appendChild(st); }
      addEventListener('afterprint', () => $('cons-print')?.remove(), { once: true }); setTimeout(() => $('cons-print')?.remove(), 60000);
      setTimeout(() => { if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); }, 100); return;
    }
    if (d.iauto) { b.disabled = true; const n = await emparejarCurso(d.iauto); toast(n ? `${n} estudiante(s) enlazados` : 'No se encontraron coincidencias claras: elígelos de la lista'); rehacer(); return; }
    if (b.id === 'i-traer-btn') { b.disabled = true; await traerCurso($('i-traer').value); rehacer(); return; }
    if (b.id === 'ic-agregar') {
      const nuevos = leerNominaTexto($('ic-pegar').value), ya = new Set(iestDe(U.iCurso).map(n => norm(n.nombre)));
      const filas = nuevos.filter(n => !ya.has(norm(n.nombre))).map((n, i) => ({ inst_curso_id: U.iCurso, institucion_id: icurso(U.iCurso).institucion_id, nombre: n.nombre, cedula: n.cedula, orden: iestDe(U.iCurso).length + i + 1 }));
      if (!filas.length) { toast(nuevos.length ? 'Esos estudiantes ya están en la nómina' : 'Pega al menos un nombre'); return; }
      b.disabled = true; D.iests.push(...await q(sb.from('inst_estudiantes').insert(filas).select()));
      toast(`${filas.length} estudiante(s) agregados a la nómina`); rehacer(); return;
    }
    if (d.iedel) {
      if (U.armado !== 'ie' + d.iedel) { U.armado = 'ie' + d.iedel; rehacer(); return; }
      U.armado = ''; await q(sb.from('inst_estudiantes').delete().eq('id', d.iedel)); D.iests = D.iests.filter(x => x.id !== d.iedel); rehacer(); return;
    }
    if (d.icdel) {
      if (U.armado !== 'ic' + d.icdel) { U.armado = 'ic' + d.icdel; rehacer(); return; }
      U.armado = ''; await q(sb.from('inst_cursos').delete().eq('id', d.icdel));
      D.icursos = D.icursos.filter(x => x.id !== d.icdel); D.iests = D.iests.filter(x => x.inst_curso_id !== d.icdel); toast('Curso eliminado'); rehacer(); return;
    }
    if (d.idquitar) {
      if (U.armado !== 'id' + d.idquitar) { U.armado = 'id' + d.idquitar; rehacer(); return; }
      U.armado = ''; await q(sb.rpc('inst_quitar_docente', { docente: d.idquitar })); await cargarInst(); toast('Docente quitado de la institución'); rehacer(); return;
    }
    if (b.id === 'n-entregar') { b.disabled = true; b.textContent = 'Entregando…'; await entregarNotas(U.nCurso); if (U.tab === 'notas') vNotas(); return; }
  } catch (e) { toast(errorTxt(e)); rehacer(); }
});
document.addEventListener('change', async ev => {
  const el = ev.target, d = el.dataset || {}; if (!D.perfil) return;
  try {
    if (el.id === 'i-ccurso') { U.iCurso = el.value; vInst(); return; }
    if (d.ivinc) { el.disabled = true; await vincularCurso(d.ivinc, el.value); vInst(); return; }
    if (d.iemp) { if (!el.value) return; const e = estudiante(d.iemp); await q(sb.from('estudiantes').update({ inst_est_id: el.value }).eq('id', e.id)); e.inst_est_id = el.value; toast('Enlazado: ' + e.nombre); vInst(); return; }
    if (d.itutor) { await q(sb.from('inst_cursos').update({ tutor_id: el.value || null }).eq('id', d.itutor)); icurso(d.itutor).tutor_id = el.value || null; toast('Tutor/a actualizado'); vInst(); return; }
    if (d.icomp) {
      const icId = U.iCurso, t = U.iTri || 1, C = U.cons[icId];
      if (!el.value) { await q(sb.from('comportamiento').delete().eq('inst_est_id', d.icomp).eq('trimestre', t)); C.comp = C.comp.filter(x => !(x.inst_est_id === d.icomp && x.trimestre === t)); }
      else {
        const [r] = await q(sb.from('comportamiento').upsert({ inst_est_id: d.icomp, inst_curso_id: icId, trimestre: t, valor: el.value }, { onConflict: 'inst_est_id,trimestre' }).select());
        C.comp = C.comp.filter(x => !(x.inst_est_id === d.icomp && x.trimestre === t)); C.comp.push(r || { inst_est_id: d.icomp, trimestre: t, valor: el.value });
      }
      el.style.borderColor = '#1fbf6b'; setTimeout(() => { el.style.borderColor = ''; }, 900); return;
    }
  } catch (e) { toast(errorTxt(e)); if (U.tab === 'inst') vInst(); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target; if (!['f-icurso', 'f-idoc'].includes(f.id)) return;
  ev.preventDefault(); const btn = f.querySelector('button.pri'); if (btn) btn.disabled = true;
  try {
    if (f.id === 'f-icurso') {
      const nombre = $('ic-nombre').value.trim(); if (!nombre) return;
      const [c] = await q(sb.from('inst_cursos').insert({ institucion_id: D.inst.institucion.id, nombre, orden: D.icursos.length + 1 }).select());
      D.icursos.push(c); U.iCurso = c.id; toast('Curso agregado: ' + nombre);
    }
    if (f.id === 'f-idoc') {
      const r = await q(sb.rpc('inst_agregar_docente', { correo: $('id-correo').value.trim(), nuevo_rol: $('id-rol').value }));
      await cargarInst(); toast('Agregado: ' + (r?.nombre || 'docente'));
    }
    vInst();
  } catch (e) { toast(errorTxt(e)); if (btn) btn.disabled = false; }
}, true);

// ---- Administrador: instituciones del Plan Institucional (pestaña Docentes) ----
function adminInstPanel() {
  const A = U.adminInst; if (!A) return '';
  return `<div class="panel"><h2>Plan Institucional</h2>
   <form id="f-ainst" class="row"><input id="ai-nombre" placeholder="Nombre de la institución" required style="flex:2 1 220px"><input id="ai-amie" placeholder="Código AMIE (opcional)" style="flex:1 1 120px"><button class="pri">Crear institución</button></form>
   ${A.instituciones.length ? `<ul class="iadm">${A.instituciones.map(i => `<li><b>${esc(i.nombre)}</b>${i.amie ? ` · AMIE ${esc(i.amie)}` : ''} · ${A.miembros.filter(m => m.institucion_id === i.id).length} docentes · coordinador/a: ${esc(A.miembros.filter(m => m.institucion_id === i.id && m.rol === 'coordinador').map(m => U.admin.find(x => x.id === m.docente_id)?.nombre || '').join(', ') || 'sin asignar')}</li>`).join('')}</ul>` : '<p class="sample">Aún no hay instituciones. Crea una y asigna a sus docentes en la columna «Institución» de la tabla.</p>'}
  </div>`;
}
function adminInstCelda(d) {
  const A = U.adminInst; if (!A) return '<small>—</small>';
  const m = A.miembros.find(x => x.docente_id === d.id);
  return `<select data-ainst="${d.id}" aria-label="Institución"><option value="">—</option>${A.instituciones.map(i => `<option value="${i.id}" ${m?.institucion_id === i.id ? 'selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select>
    ${m ? `<select data-ainstrol="${d.id}" aria-label="Rol en la institución"><option value="docente">Docente</option><option value="coordinador" ${m.rol === 'coordinador' ? 'selected' : ''}>Coordinador/a</option></select>` : ''}`;
}
document.addEventListener('change', async ev => {
  const el = ev.target, d = el.dataset || {}; if (!d.ainst && !d.ainstrol) return;
  const id = d.ainst || d.ainstrol, A = U.adminInst, m = A.miembros.find(x => x.docente_id === id);
  const inst = d.ainst ? el.value : m?.institucion_id, rol = d.ainstrol ? el.value : (m?.rol || 'docente');
  try {
    await api('/api/admin', { accion: 'inst_asignar', id, institucion_id: inst || null, rol });
    A.miembros = A.miembros.filter(x => x.docente_id !== id); if (inst) A.miembros.push({ docente_id: id, institucion_id: inst, rol });
    toast(inst ? 'Institución asignada' : 'Docente quitado de la institución'); vAdmin();
    if (id === D.perfil.id) cargarInst().then(render);
  } catch (e) { toast(errorTxt(e)); vAdmin(); }
});
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-ainst') return; ev.preventDefault();
  try { await api('/api/admin', { accion: 'inst_crear', nombre: $('ai-nombre').value, amie: $('ai-amie').value }); U.adminInst = await api('/api/admin', { accion: 'inst_listar' }); toast('Institución creada'); vAdmin(); }
  catch (e) { toast(errorTxt(e)); }
}, true);

// ---------- CALIFICACIONES ----------
const ORD = ['primer', 'segundo', 'tercer'];
// Instructivo 2026: dos decimales truncados, sin redondeo (7,666 → 7,66)
const r2 = n => n == null ? null : Math.floor(Number(n) * 100 + 1e-6) / 100;
const f2 = n => n == null ? '' : Number(n).toFixed(2);
const prom = v => v.reduce((a, b) => a + b, 0) / v.length;
const umbral = () => Number(D.perfil?.umbral ?? 7);
const fiscal = () => D.perfil?.fiscal !== false;
// Fiscales: 70 % formativa y 30 % sumativa obligatorio. Particulares, municipales y fiscomisionales: referencial.
const pesoF = () => fiscal() ? 0.7 : Math.min(100, Math.max(0, Number(D.perfil?.peso_formativa ?? 70))) / 100;
const asignatura = id => D.asignaturas.find(a => a.id === id);
const estudiante = id => D.estudiantes.find(e => e.id === id);

// Trae todas las filas aunque pasen de 1000 (límite de Supabase por consulta)
async function todo(armar) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const r = await q(armar().range(i, i + 999));
    out.push(...r);
    if (r.length < 1000) return out;
  }
}

// Secciones del trimestre: primer parcial, segundo parcial y evaluaciones sumativas del período académico
const SEC = { 1: 'Primer parcial', 2: 'Segundo parcial', S: 'Evaluaciones sumativas del período académico' };
const SEC_CORTO = { 1: 'primer parcial', 2: 'segundo parcial', S: 'sumativa del período' };
const ORDEN_SEC = { 1: 0, 2: 1, S: 2 };
const secDe = x => x.tipo === 'sumativa' ? 'S' : (Number(x.parcial) === 2 ? 2 : 1);
// Refuerzo pedagógico (Anexo 13, 4.2): es un aporte formativo más del parcial
const esRef = x => x.tipo !== 'sumativa' && (x.refuerzo === true || /^refuerzo/i.test(String(x.nombre || '')));
// Variante por insumo (si el MIEE lo dispone): cada lección, tarea… tiene su propio refuerzo, que se promedia con esa nota
// Jornada del docente: se elige en Mi perfil (columna perfiles.jornada, SQL 17); si aún no existe, se recuerda en este equipo.
const JORNADAS = ['MATUTINA', 'VESPERTINA', 'NOCTURNA'];
const jornadaDoc = () => JORNADAS.includes(D.perfil?.jornada) ? D.perfil.jornada : lsGet('jornada', 'VESPERTINA');
const refModo = () => D.perfil?.refuerzo_modo === 'insumo' ? 'insumo' : 'parcial';
const nombreRefDe = x => 'Refuerzo de ' + x.nombre;
const baseDeRef = x => !esRef(x) ? null : D.actividades.find(a => a.id === x.refuerzo_de)
  || D.actividades.find(a => a.curso_id === x.curso_id && a.asignatura_id === x.asignatura_id && a.trimestre === x.trimestre && !esRef(a) && secDe(a) === secDe(x) && norm(nombreRefDe(a)) === norm(x.nombre)) || null;
const refDeInsumo = x => D.actividades.find(a => esRef(a) && baseDeRef(a)?.id === x.id) || null;
// ZauLink trabaja con Básica Media, Básica Superior y Bachillerato (70 % formativa y 30 % sumativa)
const nivelDe = () => 'media';
const actsDe = (c, a, t) => D.actividades.filter(x => x.curso_id === c && x.asignatura_id === a && x.trimestre === t)
  .sort((x, y) => { const ox = baseDeRef(x)?.orden ?? x.orden, oy = baseDeRef(y)?.orden ?? y.orden, bx = baseDeRef(x) ? 1 : 0, by = baseDeRef(y) ? 1 : 0;
    return (ORDEN_SEC[secDe(x)] - ORDEN_SEC[secDe(y)]) || (ox - oy) || (bx - by) || String(x.creado).localeCompare(String(y.creado)); });
async function cargarNotas(cursoId, forzar) {
  if (!cursoId || (D.notas[cursoId] && !forzar)) return;
  let filas;
  try { filas = await todo(() => sb.from('calificaciones').select('id,actividad_id,estudiante_id,nota,mejora,mejora_tipo').eq('curso_id', cursoId)); }
  catch { filas = await todo(() => sb.from('calificaciones').select('id,actividad_id,estudiante_id,nota').eq('curso_id', cursoId)); }
  const m = new Map(), mj = new Map();
  filas.forEach(f => {
    if (!f.actividad_id || f.nota == null) return;
    m.set(f.actividad_id + '|' + f.estudiante_id, Number(f.nota));
    if (f.mejora != null && f.mejora_tipo) mj.set(f.actividad_id + '|' + f.estudiante_id, { m: Number(f.mejora), tipo: f.mejora_tipo });
  });
  const sp = new Map();
  try { (await todo(() => sb.from('supletorios').select('estudiante_id,asignatura_id,nota').eq('curso_id', cursoId))).forEach(f => sp.set(f.asignatura_id + '|' + f.estudiante_id, Number(f.nota))); } catch {}
  const nt = new Map();
  try { (await todo(() => sb.from('notas_trimestre').select('estudiante_id,asignatura_id,trimestre,nota').eq('curso_id', cursoId))).forEach(f => nt.set(f.asignatura_id + '|' + f.trimestre + '|' + f.estudiante_id, Number(f.nota))); } catch {}
  D.notas[cursoId] = m; D.mej[cursoId] = mj; D.sup[cursoId] = sp; D.ntri[cursoId] = nt;
}
const nota = (c, actId, estId) => D.notas[c]?.get(actId + '|' + estId);

// ---------- MEJORA DE CALIFICACIONES (instructivo 2026, sección 8) ----------
// Directa: notas de 7,00 a 8,99 → promedio con tope 9,00 (1 por asignatura, 3 al año)
// Con refuerzo pedagógico: notas de 0,01 a 6,99 → promedio con tope 7,00 (2 por asignatura, 6 al año)
// Formativa: la define el MIEE de cada institución (aquí: promedio de ambas notas, sin tope)
// En todos los casos se mantiene la nota más alta.
const MEJ = {
  directa: { nombre: 'Mejora directa', tope: 9, lim: [1, 3] },
  refuerzo: { nombre: 'Mejora con refuerzo pedagógico', tope: 7, lim: [2, 6] },
  formativa: { nombre: 'Mejora de evaluación formativa (MIEE)', tope: 10, lim: null },
};
const mejoraDe = (c, actId, estId) => D.mej[c]?.get(actId + '|' + estId) || null;
function notaEfectiva(n, mj) {
  if (n == null || !mj || mj.m == null) return n;
  const v = Math.min(MEJ[mj.tipo]?.tope ?? 10, r2((n + mj.m) / 2));
  return v > n ? v : n;
}
const notaE = (c, x, estId) => esProyecto(x) ? nota(c, x.id, estId) : notaEfectiva(nota(c, x.id, estId), mejoraDe(c, x.id, estId));
// El proyecto interdisciplinar no tiene mejora: solo el examen u otro instrumento sumativo
const esProyecto = x => /interdisciplinar|^proyecto/i.test(String(x.nombre || ''));
function tipoMejora(x, n) {
  if (n == null) return null;
  if (x.tipo === 'sumativa') return esProyecto(x) ? null : n >= 7 && n < 9 ? 'directa' : n > 0 && n < 7 ? 'refuerzo' : null;
  return null; // las formativas se refuerzan con un aporte de «Refuerzo pedagógico» en el parcial (Anexo 13)
}
// Oportunidades ya usadas por el estudiante (en la asignatura y en todo el año)
function usoMejoras(c, estId, asigId, tipo, sinContar) {
  let asig = 0, anio = 0;
  for (const [k, v] of D.mej[c] || []) {
    if (v.tipo !== tipo || k === sinContar) continue;
    const [actId, eId] = k.split('|'); if (eId !== estId) continue;
    const act = D.actividades.find(x => x.id === actId); if (!act) continue;
    anio++; if (act.asignatura_id === asigId) asig++;
  }
  return { asig, anio };
}

// Nota del trimestre según el nivel del curso (todo truncado a dos decimales)
//  · Media, Superior y Bachillerato: formativa (promedio de todos los aportes del 1.er y 2.º parcial) × 70 %
//    + sumativa del período × 30 %. Si solo hay una parte, se muestra esa mientras tanto.
// Nota trimestral traída del Excel del docente (reemplaza al cálculo por insumos de ese trimestre)
const notaImp = (c, a, t, estId) => D.ntri[c]?.get(a + '|' + t + '|' + estId) ?? null;
function promTri(c, a, t, estId) {
  const imp = notaImp(c, a, t, estId);
  if (imp != null) return { p: imp, F: null, S: null, P1: null, P2: null, imp: true, n: 1, notas: [] };
  const todas = actsDe(c, a, t);
  // Refuerzo por insumo: la nota del insumo pasa a ser el promedio con su refuerzo (hasta 7,00 en Media, Superior y Bachillerato)
  const conRefI = x => { const v = notaE(c, x, estId), r = refDeInsumo(x), rv = r ? nota(c, r.id, estId) : null;
    if (v == null || rv == null) return v; const m = r2((v + rv) / 2); return nivelDe(c) === 'media' ? Math.min(7, m) : m; };
  const conNota = todas.filter(x => !baseDeRef(x)).map(x => [x, conRefI(x)]).filter(([, v]) => v != null);
  if (!conNota.length) return null;
  const de = k => conNota.filter(([x]) => secDe(x) === k).map(([, v]) => v);
  const media = v => v.length ? r2(prom(v)) : null;
  const conRef = k => conNota.some(([x]) => secDe(x) === k && esRef(x));
  // Refuerzo del parcial: solo las notas menores a 7,00 se promedian con la nota de refuerzo (hasta 7,00
  // en Media, Superior y Bachillerato); ese resultado cuenta como una nota más junto a las de 7,00 o más.
  const cap = {};
  const parcial = k => {
    const base = conNota.filter(([x]) => secDe(x) === k && !esRef(x)).map(([, v]) => v);
    const refs = conNota.filter(([x]) => secDe(x) === k && esRef(x)).map(([, v]) => v);
    const bajas = base.filter(v => v < 7);
    if (!refs.length || !bajas.length) return media(base.length ? base : refs);
    const g0 = r2(prom([...bajas, ...refs])), g = nivelDe(c) === 'media' ? Math.min(7, g0) : g0;
    cap[k] = g < g0;
    return r2(prom([...base.filter(v => v >= 7), g]));
  };
  const P1 = parcial(1), P2 = parcial(2), S = media(de('S'));
  const n1 = conNota.filter(([x]) => secDe(x) === 1 && !esRef(x)).length || de(1).length, n2 = conNota.filter(([x]) => secDe(x) === 2 && !esRef(x)).length || de(2).length;
  // Formativa: promedio de los aportes de los dos parciales (cada parcial con su calificación final)
  const F = P1 == null && P2 == null ? null : r2(((P1 ?? 0) * (P1 == null ? 0 : n1) + (P2 ?? 0) * (P2 == null ? 0 : n2)) / ((P1 == null ? 0 : n1) + (P2 == null ? 0 : n2)));
  const R1 = !!cap[1], R2 = !!cap[2];
  let p;
  p = F != null && S != null ? r2(r2(F * pesoF()) + r2(S * (1 - pesoF()))) : (F ?? S);
  return { p, F, S, P1, P2, R1, R2, n: conNota.length, notas: conNota };
}
function promAnual(c, a, estId) {
  const ts = [1, 2, 3].map(t => promTri(c, a, t, estId)?.p).filter(v => v != null);
  return ts.length ? r2(prom(ts)) : null;
}
// Promedio final con evaluación supletoria (Media, Superior y Bachillerato: 4,01 a 6,99; si saca 7 o más, queda 7,00)
const supDe = (c, a, estId) => D.sup[c]?.get(a + '|' + estId) ?? null;
function finalAsig(c, a, estId) {
  const an = promAnual(c, a, estId); if (an == null) return null;
  const nt = [1, 2, 3].filter(t => promTri(c, a, t, estId)).length;
  const puedeSup = nivelDe(c) === 'media' && an >= 4.01 && an < 7;
  const sup = puedeSup ? supDe(c, a, estId) : null;
  const fin = sup != null && sup >= 7 ? 7 : an;
  const estado = fin >= 7 ? 'aprobado' : nt < 3 ? 'curso' : puedeSup ? (sup == null ? 'supletorio' : 'noaprueba') : 'noaprueba';
  return { an, sup, fin, puedeSup, nt, estado };
}
const ESTADO = { aprobado: 'Aprueba', curso: 'Año en curso', supletorio: 'Supletorio', noaprueba: 'No alcanza' };
// Asignaturas con notas en el curso: por insumos o traídas del Excel del docente
const asigsDelCurso = c => D.asignaturas.filter(a => D.actividades.some(x => x.curso_id === c && x.asignatura_id === a.id)
  || [...(D.ntri[c]?.keys() || [])].some(k => k.startsWith(a.id + '|')));
const alertaDe = (estId, a, t) => D.alertas.find(x => x.estudiante_id === estId && x.asignatura_id === a && x.trimestre === t);

// Estudiantes bajo la nota mínima en el trimestre elegido (todas las asignaturas del curso)
function enRiesgo(c, t) {
  const out = [];
  for (const e of estDe(c)) for (const a of asigsDelCurso(c)) {
    const r = promTri(c, a.id, t, e.id);
    if (r && r.p < umbral()) out.push({ e, a, t, r });
  }
  return out.sort((x, y) => x.r.p - y.r.p);
}

function valoresDe(e, extra = {}) {
  const p = D.perfil;
  return { estudiante: e.nombre, representante: e.representante || 'Representante legal', curso: curso(e.curso_id)?.nombre || '', fecha_emision: fechaLarga(),
    lugar: p.lugar || p.institucion, institucion: p.institucion, firma: p.firma || p.nombre, docente: p.nombre, umbral: f2(umbral()), ...extra };
}
function mensajeAlerta(e, asigId, t) {
  const tp = D.tipos.find(x => x.clave === 'alerta_notas');
  const r = promTri(e.curso_id, asigId, t, e.id);
  const notas = r ? (r.imp ? `- Nota del ${t}.º trimestre: ${f2(r.p)}` : r.notas.map(([x, v]) => `- ${x.nombre} (${SEC_CORTO[secDe(x)]}): ${f2(v)}`).join('\n')) : '';
  const v = valoresDe(e, { asignatura: asignatura(asigId)?.nombre || '', trimestre: ORD[t - 1], promedio: f2(r?.p), notas });
  const asunto = llenar(tp?.asunto || 'Aviso de bajo rendimiento académico - {estudiante} ({curso})', v);
  const cuerpo = llenar(tp?.cuerpo || 'Su representado/a {estudiante} registra un promedio de {promedio}/10 en {asignatura} ({trimestre} trimestre).\n\n{notas}\n\n{firma}', v);
  const tel = telefono(e.telefono);
  return { tp, r, asunto, cuerpo, tel, correo: correoOk(e.correo) ? e.correo.trim() : '', wa: tel ? `https://wa.me/${tel}?text=${encodeURIComponent(cuerpo)}` : '' };
}

async function enviarAlerta(e, asigId, t, automatica) {
  const M = mensajeAlerta(e, asigId, t);
  if (!M.correo) { if (!automatica) toast('Este representante no tiene correo. Usa WhatsApp.'); return false; }
  const r = await api('/api/enviar', { estudiante_id: e.id, tipo_id: M.tp?.id || null, tipo_nombre: 'Aviso de bajo rendimiento', asunto: M.asunto, cuerpo: M.cuerpo });
  if (!r.repetido) D.coms.unshift({ id: r.id || 'tmp' + Date.now(), estudiante_id: e.id, curso_id: e.curso_id, tipo_id: M.tp?.id || null, tipo_nombre: 'Aviso de bajo rendimiento', canal: 'correo', destino: r.destino, creado: new Date().toISOString() });
  const al = await q(sb.from('alertas').insert({ estudiante_id: e.id, asignatura_id: asigId, trimestre: t, promedio: M.r?.p, canal: 'correo', automatica: !!automatica }).select().single());
  D.alertas.unshift(al);
  toast((automatica ? 'Aviso automático de bajo rendimiento enviado a ' : 'Aviso enviado a ') + r.destino);
  return true;
}
async function alertaWa(e, asigId, t) {
  const M = mensajeAlerta(e, asigId, t);
  try {
    const c = await q(sb.from('comunicados').insert({ estudiante_id: e.id, curso_id: e.curso_id, tipo_id: M.tp?.id || null, tipo_nombre: 'Aviso de bajo rendimiento', asunto: M.asunto, cuerpo: M.cuerpo, canal: 'whatsapp', destino: '+' + M.tel }).select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').single());
    D.coms.unshift(c);
    const al = await q(sb.from('alertas').insert({ estudiante_id: e.id, asignatura_id: asigId, trimestre: t, promedio: M.r?.p, canal: 'whatsapp', automatica: false }).select().single());
    D.alertas.unshift(al);
  } catch {}
  setTimeout(() => { if (U.tab === 'notas') vNotas(); if (U.tab === 'panel') { U.ultimo = 'alerta'; U.ultimoTxt = 'WhatsApp abierto con el mensaje listo.'; vPanel(); } }, 0);
}

// Avisos listos para WhatsApp: WhatsApp exige que el docente toque «Enviar», así que se ofrecen uno tras otro en una barra
const colaWa = [];
function encolarWa(e, a, t) {
  if (!telefono(e.telefono) || colaWa.some(x => x.estId === e.id && x.a === a && x.t === t)) return;
  colaWa.push({ estId: e.id, a, t }); pintarColaWa();
}
function pintarColaWa() {
  let bar = $('cola-wa');
  while (colaWa.length && !estudiante(colaWa[0].estId)) colaWa.shift();
  if (!colaWa.length || !sesion) { bar?.remove(); return; }
  if (!bar) { document.body.insertAdjacentHTML('beforeend', '<div id="cola-wa" class="noprint" role="region" aria-label="Avisos por WhatsApp"></div>'); bar = $('cola-wa'); }
  const x = colaWa[0], e = estudiante(x.estId), M = mensajeAlerta(e, x.a, x.t);
  bar.innerHTML = `<div class="cola-txt"><b>Aviso de bajo rendimiento listo para WhatsApp${colaWa.length > 1 ? ` · ${colaWa.length} pendientes` : ''}</b><small>${esc(e.nombre)} · ${esc(asignatura(x.a)?.nombre || '')} · promedio ${f2(M.r?.p)} · ${esc(e.representante || 'representante')}</small></div>
   <div class="acciones"><a class="btn wa" data-colawa="1" href="${esc(M.wa)}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="sm" data-colaomitir="1">Omitir</button></div>`;
}

// Aviso automático: cuando el promedio del trimestre baja de la nota mínima (una vez por asignatura y trimestre)
const enCurso = new Set();
function programarAlerta(estId, a, t) {
  if (!D.perfil.alerta_auto || !licenciaOk() || !modulo('calificaciones')) return;
  const k = estId + a + t;
  clearTimeout(programarAlerta[k]);
  programarAlerta[k] = setTimeout(async () => {
    const e = estudiante(estId); if (!e) return;
    const r = promTri(e.curso_id, a, t, estId);
    if (!r || r.p >= umbral() || r.n < Math.max(1, Number(D.perfil.alerta_min_notas || 1))) return;
    if (alertaDe(estId, a, t) || enCurso.has(k)) return;
    const conCorreo = correoOk(e.correo), conTel = !!telefono(e.telefono);
    if (!conCorreo && !conTel) return;
    enCurso.add(k);
    try {
      if (conCorreo) await enviarAlerta(e, a, t, true);   // el correo sale solo
      if (conTel) encolarWa(e, a, t);                      // WhatsApp queda listo a un toque
      if (U.tab === 'notas') pintarRiesgo();
    } catch (err) { toast('No se pudo enviar el aviso automático: ' + errorTxt(err)); if (conTel) encolarWa(e, a, t); }
    finally { enCurso.delete(k); }
  }, 2500);
}

const PRO_ITEMS = ['Calificaciones según el instructivo 2026: parciales, sumativas del período, mejoras y supletorio', 'Notas desde Excel: plantilla y pegar notas trimestrales', 'Estudiantes en riesgo y aviso de bajo rendimiento al representante (correo y WhatsApp)', 'Informe académico por estudiante: PDF, correo y WhatsApp', 'Formato del informe con tus logos, escala cualitativa y firmas', 'Plantillas propias sin límite (el Básico incluye 5)', 'PDF de novedades de todos los estudiantes de una vez, uno por página', 'Subir notas al SIEE con el botón de autollenado', 'Atención a padres: registro en PDF e informe por 2 inasistencias seguidas', 'Más correos por día'];
const MOD_INFO = {
  calificaciones: { titulo: 'Calificaciones es parte del Plan Pro' },
  tipos: { titulo: 'Más de 5 plantillas propias es parte del Plan Pro' },
  reportes: { titulo: 'El PDF de todos los estudiantes es parte del Plan Pro' },
  atencion: { titulo: 'El registro en PDF y el informe por inasistencias son parte del Plan Pro' },
};
function vBloqueado(m) {
  const info = MOD_INFO[m], p = D.perfil, c = CONTACTO;
  const texto = `Hola${c?.nombre ? ' ' + c.nombre : ''}, soy ${p.nombre || p.email} (${p.email}). Quiero pasar al Plan Pro de ZauLink.`;
  const tel = c?.telefono ? telefono(c.telefono) : '';
  app.innerHTML = `<div class="bloqueo">
   ${U.volverPl ? '<button class="sm" data-volverpl="1" style="justify-self:start">← Volver</button>' : ''}
   <div class="candado-grande">${CANDADO}</div>
   <h2>${esc(info.titulo)}</h2>
   <p>Tu plan actual es <b>${esc(NOMBRE_PLAN[p.plan] || 'Básico')}</b>. Con el <b>Plan Pro</b> tienes:</p>
   <ul>${PRO_ITEMS.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
   ${EN_PLAY ? `<p>Esta función está disponible en el <b>Plan Pro</b>. Si tu cuenta ya tiene el Plan Pro, cierra sesión y vuelve a entrar para actualizarla.</p>` : `<p>Para pasar al Plan Pro, comunícate con ${esc(c?.nombre || 'tu proveedor de ZauLink')}:</p>
   <div class="acciones">
    ${puedePagar() ? '<button class="pri" data-irpago="pro">Pasar al Plan Pro</button>' : ''}
    ${tel ? `<a class="btn wa" href="https://wa.me/${tel}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Pedir por WhatsApp</a>` : ''}
    ${c?.correo ? `<a class="btn" href="mailto:${esc(c.correo)}?subject=${encodeURIComponent('Pasar al Plan Pro de ZauLink')}&body=${encodeURIComponent(texto)}">Pedir por correo</a>` : ''}
   </div>
   ${c?.correo ? `<p class="sample">Correo: ${esc(c.correo)}${tel ? ' · WhatsApp: +' + esc(tel) : ''}</p>` : ''}`}
  </div>`;
}

// ---------- FORMATO PROPIO (PRUEBA): U.E. CONSEJO PROVINCIAL DE PICHINCHA ----------
// Hoja de reporte del docente de asignatura al docente tutor. Se ve en Plantillas solo para
// administradores y para los docentes a quienes el administrador se lo habilita (pestaña Docentes).
// Formatos propios de cada institución. El administrador los habilita por docente (pestaña Docentes).
const INST = {
  cpp: { boton: 'U.E. Consejo Provincial', nombre: 'U.E. Consejo Provincial de Pichincha', reporte: 'Hoja de reporte al tutor', archivo: '/formatos/cpp-reporte-tutor.docx' },
  amazonas: { boton: 'U.E. Amazonas', nombre: 'Institución Educativa Fiscal Amazonas', reporte: 'Hoja de reporte al tutor', archivo: '/formatos/amazonas-reporte-tutor.docx' },
  sucre: { boton: 'U.E. Sucre', nombre: 'Unidad Educativa Sucre', reporte: 'Informe de novedad', archivo: '/formatos/sucre-informe-novedad.docx' },
  bolanos: { boton: 'U.E. Raza Bolaños', nombre: 'Unidad Educativa «Luis Enrique Raza Bolaños»', reporte: 'Hoja de reporte al tutor', archivo: '/formatos/bolanos-reporte-tutor.docx', nomina: '/formatos/bolanos-nomina-refuerzo.docx' },
};
const formatosHab = () => Object.keys(INST).filter(k => esAdmin() || (D.perfil?.modulos || []).includes(k));
const verCPP = () => formatosHab().length > 0;          // ¿tiene algún formato institucional?
const instActual = () => { const h = formatosHab(); return h.includes(U.inst) ? U.inst : h[0]; };
const esSucre = () => instActual() === 'sucre';
const CPP_MOTIVOS = [['m_tareas', 'Incumplimiento de tareas'], ['m_rendimiento', 'Bajo rendimiento'], ['m_disciplina', 'Situación disciplinaria'],
  ['m_inasistencia', 'Inasistencia a clases'], ['m_abandono', 'Abandono de la clase'], ['m_refuerzo', 'Inasistencia y/o incumplimiento de refuerzo académico']];
const CPP_ACCIONES = ['Diálogo con el estudiante', 'Llamado de atención verbal', 'Cambio de puesto en el aula', 'Registro en el anecdotario', 'Refuerzo académico en clase', 'Citación al representante'];
const CPP_CLAVE = { tareas: 'm_tareas', actividades: 'm_tareas', rendimiento: 'm_rendimiento', alerta_notas: 'm_rendimiento', faltas: 'm_inasistencia', indisciplina: 'm_disciplina', celular: 'm_disciplina', conducta: 'm_disciplina' };
const lsGet = (k, def = '') => { try { return localStorage.getItem('zl_' + k) ?? def; } catch { return def; } };
const lsSet = (k, v) => { try { localStorage.setItem('zl_' + k, v); } catch {} };
const anioLectivo = (d = new Date()) => { const y = d.getFullYear(); return d.getMonth() >= 8 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const partirCurso = n => { const m = String(n || '').trim().match(/^(.*?)[\s\-"“]+"?([A-Za-z]{1,2})"?”?$/); return m && m[1] ? [m[1].trim(), m[2].toUpperCase()] : [String(n || ''), '']; };
const dmy = s => { const d = new Date(s); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const claveDe = h => tipo(h.tipo_id)?.clave || (/rendimiento/i.test(h.tipo_nombre || '') ? 'alerta_notas' : '');

function cppEstado() {
  if (!U.cpp) U.cpp = { curso: null, est: '', asig: '', fecha: iso(new Date()), jornada: jornadaDoc(), motivos: {}, acciones: {}, informe: '', accTxt: '', anexos: '' };
  const s = U.cpp;
  if (!curso(s.curso)) s.curso = U.cursoId && curso(U.cursoId) ? U.cursoId : D.cursos[0]?.id || null;
  if (!s.asig || !asignatura(s.asig)) s.asig = D.asignaturas.find(a => a.nombre === U.asig)?.id || D.asignaturas[0]?.id || '';
  if (s.cursoDe !== s.curso) { const [c, p] = partirCurso(curso(s.curso)?.nombre); s.cursoTxt = c; s.paralelo = p; s.tutor = lsGet('tutor_' + s.curso); s.cursoDe = s.curso; }
  return s;
}

// Promedio más reciente de la asignatura (si el docente usa Calificaciones)
function cppNota(e, asigId) {
  if (!modulo('calificaciones') || !D.notas[e.curso_id]) return null;
  for (const t of [3, 2, 1]) { const r = promTri(e.curso_id, asigId, t, e.id); if (r) return { t, p: r.p }; }
  return null;
}

// Llena motivos, informe, acciones y anexos con lo que ZauLink ya sabe del estudiante
// Motivos que piden fechas (y horas, en el abandono de clase)
const CPP_FECHAS = { m_inasistencia: 'Fechas de inasistencia', m_abandono: 'Fecha y hora del abandono', m_refuerzo: 'Fechas de refuerzo no cumplidas' };
// Texto general de cada motivo (el docente lo puede cambiar)
function cppTextoBase(m) {
  const s = U.cpp, e = estudiante(s.est); if (!e) return '';
  const a = asignatura(s.asig)?.nombre || 'la asignatura', umbral = Number(D.perfil.umbral ?? 7);
  const coms = D.coms.filter(h => h.estudiante_id === e.id && CPP_CLAVE[claveDe(h)] === m);
  const fechas = [...new Set(coms.map(h => dmy(h.creado)))].join(', ');
  const aviso = coms.length ? ` Esta situación fue comunicada al representante en ${coms.length} ocasión(es) (${fechas}).` : '';
  if (m === 'm_tareas') return `No cumple de forma reiterada con las tareas y actividades enviadas en ${a}, lo que afecta su proceso de aprendizaje.` + aviso;
  if (m === 'm_rendimiento') { const n = cppNota(e, s.asig);
    return (n ? `Presenta bajo rendimiento académico en ${a}: su promedio del ${n.t}.º trimestre es ${n.p.toFixed(2)}/10, inferior al mínimo requerido (${umbral.toFixed(2)}).` : `Presenta bajo rendimiento académico en ${a}, con calificaciones inferiores al mínimo requerido (${umbral.toFixed(2)}).`) + ' Requiere seguimiento y refuerzo académico.'; }
  if (m === 'm_disciplina') { const cuenta = {}; coms.forEach(h => { const n = (tipo(h.tipo_id)?.nombre || h.tipo_nombre || '').toLowerCase(); cuenta[n] = (cuenta[n] || 0) + 1; });
    const det = Object.entries(cuenta).map(([n, c]) => `${n} (${c})`).join(', ');
    return `Presenta conductas que alteran el normal desarrollo de la clase y no acata las indicaciones del docente${det ? ': ' + det : ''}.` + (coms.length ? ' Se informó al representante.' : ''); }
  if (m === 'm_inasistencia') return `Registra inasistencias injustificadas a las clases de ${a}.`;
  if (m === 'm_abandono') return `Abandonó el aula durante la clase de ${a} sin autorización del docente.`;
  if (m === 'm_refuerzo') return `No asiste o no cumple con las actividades de refuerzo académico planificadas en ${a}.`;
  return '';
}
const cppFechasTxt = m => { const l = U.cpp.fechas?.[m] || []; if (!l.length) return '';
  const x = l.map(f => dmy(f.f + 'T12:00') + (f.h ? ` (${f.h})` : '')).join('; ');
  return ` ${m === 'm_abandono' ? 'Fecha y hora' : m === 'm_refuerzo' ? 'Fechas de refuerzo no cumplidas' : 'Fechas'}: ${x}.`; };
function cppInforme() {
  const s = U.cpp, e = estudiante(s.est); if (!e) return '';
  const a = asignatura(s.asig)?.nombre || 'la asignatura';
  const l = CPP_MOTIVOS.filter(([m]) => s.motivos[m]).map(([m]) => '• ' + ((s.textos?.[m] ?? '').trim() || cppTextoBase(m)) + cppFechasTxt(m));
  const intro = `El/la estudiante ${e.nombre}, de ${[s.cursoTxt, s.paralelo].filter(Boolean).join(' ')}, presenta las siguientes dificultades en ${a}:`;
  return [l.length ? intro : `El/la estudiante ${e.nombre} presenta dificultades en ${a}.`, ...l, (s.extra || '').trim()].filter(Boolean).join('\n');
}
function cppMarcar(m, si) {
  const s = U.cpp; s.motivos[m] = si; s.textos = s.textos || {};
  if (si && !s.textos[m]) s.textos[m] = cppTextoBase(m);
}

// Llena motivos, textos, fechas, acciones y anexos con lo que ZauLink ya sabe del estudiante
async function cppAutollenar() {
  const s = U.cpp, e = estudiante(s.est); if (!e) return;
  if (modulo('calificaciones')) { try { await cargarNotas(e.curso_id); } catch {} }
  const a = asignatura(s.asig)?.nombre || 'la asignatura', umbral = Number(D.perfil.umbral ?? 7);
  const coms = D.coms.filter(h => h.estudiante_id === e.id).slice().sort((x, y) => new Date(x.creado) - new Date(y.creado));
  const nota = cppNota(e, s.asig);
  s.motivos = {}; s.textos = {}; s.fechas = {}; s.extra = '';
  coms.forEach(h => { const m = CPP_CLAVE[claveDe(h)]; if (m) s.motivos[m] = true; });
  if (nota && nota.p < umbral) s.motivos.m_rendimiento = true;
  // Las faltas comunicadas se proponen como fechas de inasistencia
  const faltas = [...new Set(coms.filter(h => CPP_CLAVE[claveDe(h)] === 'm_inasistencia').map(h => iso(new Date(h.creado))))];
  if (faltas.length) s.fechas.m_inasistencia = faltas.map(f => ({ f }));
  CPP_MOTIVOS.forEach(([m]) => { if (s.motivos[m]) s.textos[m] = cppTextoBase(m); });
  const fechas = l => [...new Set(l.map(h => dmy(h.creado)))].join(', ');
  // Acciones: las marcadas + los comunicados registrados en ZauLink
  s.acciones = {};
  if (coms.some(h => (tipo(h.tipo_id)?.campos || []).includes('fecha_reunion'))) s.acciones['Citación al representante'] = true;
  s.accTxt = cppTextoAcciones(e, coms);
  const anx = [];
  if (coms.length) anx.push(`Copia de los comunicados enviados al representante (${fechas(coms)}).`);
  if (nota) anx.push(`Registro de calificaciones de ${a} del ${nota.t}.º trimestre.`);
  if (s.motivos.m_inasistencia) anx.push('Registro de asistencia.');
  if (s.motivos.m_disciplina) anx.push('Registro anecdótico.');
  if (s.fotos?.length) anx.push(lineaFotos(s.fotos.length));
  s.anexos = anx.map((x, i) => `${i + 1}. ${x}`).join('\n');
}
function cppTextoAcciones(e, coms) {
  const s = U.cpp, l = CPP_ACCIONES.filter(x => s.acciones[x]).map(x => `• ${x}.`);
  const vistos = new Map();
  coms.forEach(h => { const k = dmy(h.creado) + '|' + (tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado'); const c = h.canal === 'whatsapp' ? 'WhatsApp' : 'correo';
    vistos.set(k, [...new Set([...(vistos.get(k) || []), c])]); });
  vistos.forEach((canales, k) => { const [f, n] = k.split('|'); l.push(`• ${f}: comunicado al representante${e.representante ? ' (' + e.representante + ')' : ''} por ${canales.join(' y ')}: «${n}».`); });
  return l.join('\n');
}

function cppDatos() {
  const s = U.cpp, e = estudiante(s.est), [y, m, d] = s.fecha.split('-').map(Number);
  const x = {}; CPP_MOTIVOS.forEach(([k]) => x[k] = s.motivos[k] ? 'X' : '');
  return { anio_lectivo: anioLectivo(), estudiante: e?.nombre || '', edad: s.edad || '', curso: s.cursoTxt || '', paralelo: s.paralelo || '', jornada: s.jornada || '',
    docente: D.perfil.nombre || '', asignatura: asignatura(s.asig)?.nombre || '', fecha: `${d} de ${MESES[m - 1]} de ${y}`, tutor: s.tutor || '',
    informe: cppInforme(), acciones: s.accTxt, anexos: s.anexos, ...x };
}
const cppPlantillas = {};
// Párrafos del cuerpo del informe en XML de Word; **texto** sale en negrita
const parrafosWord = txt => String(txt || '').split('\n').filter(l => l.trim()).map(l => '<w:p><w:pPr><w:spacing w:after="40"/><w:jc w:val="both"/></w:pPr>'
  + l.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(seg => { const b = /^\*\*[^*]+\*\*$/.test(seg), t = b ? seg.slice(2, -2) : seg;
    return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${b ? '<w:b/><w:bCs/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlEsc(t)}</w:t></w:r>`; }).join('') + '</w:p>').join('');
const ASUNTO_MOTIVO = { m_tareas: 'incumplimiento de tareas', m_rendimiento: 'bajo rendimiento académico', m_disciplina: 'situación disciplinaria', m_inasistencia: 'inasistencia a clases', m_abandono: 'abandono de la clase', m_refuerzo: 'incumplimiento del refuerzo académico' };
function asuntoAuto() {
  const l = CPP_MOTIVOS.filter(([m]) => U.cpp.motivos[m]).map(([m]) => ASUNTO_MOTIVO[m]);
  if (!l.length) return 'Novedad académica.';
  const t = l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0];
  return t[0].toUpperCase() + t.slice(1) + '.';
}
function sucreCuerpo() {
  const s = U.cpp, e = estudiante(s.est); if (!e) return '';
  const a = asignatura(s.asig)?.nombre || 'la asignatura';
  const l = [`Por medio del presente, informo que el/la estudiante **${e.nombre}**, de ${curso(e.curso_id)?.nombre || ''}, presenta las siguientes novedades en la asignatura de **${a}**:`];
  CPP_MOTIVOS.filter(([m]) => s.motivos[m]).forEach(([m]) => l.push('• ' + ((s.textos?.[m] ?? '').trim() || cppTextoBase(m)) + cppFechasTxt(m)));
  if ((s.extra || '').trim()) l.push(s.extra.trim());
  if ((s.accTxt || '').trim()) { l.push('Acciones realizadas:'); s.accTxt.split('\n').filter(x => x.trim()).forEach(x => l.push(x.trim().startsWith('•') ? x.trim() : '• ' + x.trim())); }
  return l.join('\n');
}
function sucreDatos() {
  const s = U.cpp, [y, m, d] = s.fecha.split('-').map(Number);
  return { fecha: `${d} de ${MESES[m - 1]} de ${y}`, para: s.tutor || '', docente: D.perfil.nombre || '', asunto: (s.asunto || '').trim() || asuntoAuto(),
    cuerpo: parrafosWord(sucreCuerpo()), hay_anexos: !!((s.anexos || '').trim() || s.fotos?.length), anexos: s.anexos || '' };
}
async function cppWord() {
  if (!U.cpp.est) throw new Error('Elige un estudiante.');
  await cargarWordLibs();
  const k = instActual();
  if (!cppPlantillas[k]) { const r = await fetch(INST[k].archivo, { cache: 'no-cache' }); if (!r.ok) throw new Error('No se pudo cargar el formato. Revisa tu internet.'); cppPlantillas[k] = bytesAb64(await r.arrayBuffer()); }
  return agregarFotosWord(rellenarWord(cppPlantillas[k], k === 'sucre' ? sucreDatos() : cppDatos()), U.cpp.fotos);
}
// ---- Fotos de evidencia (anexos): se reducen en el celular y se agregan al final del Word ----
const CPP_MAX_FOTOS = 8;
function reducirFoto(file) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url); ok({ nombre: file.name, w, h, b64: cv.toDataURL('image/jpeg', 0.82).split(',')[1], desc: '' });
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error(`No se pudo leer «${file.name}». Usa fotos JPG o PNG.`)); };
    img.src = url;
  });
}
const lineaFotos = n => `Fotografías de evidencia adjuntas (${n}), en las páginas siguientes.`;
function cppActualizarLineaFotos() {
  const s = U.cpp, n = s.fotos?.length || 0;
  let l = (s.anexos ? s.anexos.split('\n') : []).filter(x => !/Fotografías de evidencia adjuntas \(\d+\)/.test(x));
  l = l.map(x => x.replace(/^\d+\.\s*/, '')).filter(x => x.trim());
  if (n) l.push(lineaFotos(n));
  s.anexos = l.map((x, i) => `${i + 1}. ${x}`).join('\n');
  if ($('cpp-anexos')) $('cpp-anexos').value = s.anexos;
}
const xmlEsc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function agregarFotosWord(b64, fotos) {
  if (!fotos?.length) return b64;
  const zip = new PizZip(b64aBytes(b64)), rels = 'word/_rels/document.xml.rels';
  let r = zip.file(rels).asText(), d = zip.file('word/document.xml').asText(), ct = zip.file('[Content_Types].xml').asText();
  if (!/Extension="jpeg"/i.test(ct)) { ct = ct.replace('<Default ', '<Default Extension="jpeg" ContentType="image/jpeg"/><Default '); zip.file('[Content_Types].xml', ct); }
  const MAXW = 5120640, MAXH = 3474720;   // 5,6 × 3,8 pulgadas: dos fotos por página
  const fuente = '<w:rFonts w:ascii="Cambria" w:hAnsi="Cambria"/>';
  let cuerpo = `<w:p><w:pPr><w:pageBreakBefore/><w:jc w:val="center"/></w:pPr><w:r><w:rPr>${fuente}<w:b/></w:rPr><w:t>ANEXOS: EVIDENCIAS</w:t></w:r></w:p>`;
  fotos.forEach((f, i) => {
    const id = 'rIdZlFoto' + (i + 1), nombre = `media/zl_anexo${i + 1}.jpeg`;
    zip.file('word/' + nombre, b64aBytes(f.b64));
    r = r.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${nombre}"/></Relationships>`);
    let cx = MAXW, cy = Math.round(MAXW * f.h / f.w); if (cy > MAXH) { cy = MAXH; cx = Math.round(MAXH * f.w / f.h); }
    const n = 900 + i;
    cuerpo += `<w:p><w:pPr><w:spacing w:before="240" w:after="60"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Anexo ${i + 1}"/>`
      + `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">`
      + `<pic:nvPicPr><pic:cNvPr id="${n}" name="anexo${i + 1}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
      + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
      + `<w:p><w:pPr><w:spacing w:after="120"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr>${fuente}<w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${xmlEsc(`Anexo ${i + 1}${f.desc ? ': ' + f.desc : ''}`)}</w:t></w:r></w:p>`;
  });
  const k = d.lastIndexOf('<w:sectPr');
  d = d.slice(0, k) + cuerpo + d.slice(k);
  zip.file(rels, r); zip.file('word/document.xml', d);
  return zip.generate({ type: 'base64', mimeType: MIME_DOCX, compression: 'DEFLATE' });
}

// docx-preview pone las imágenes flotantes (franjas, logos del membrete) donde cae el texto del párrafo.
// Word las ubica desde el margen (columna) y desde el inicio del párrafo: aquí se recolocan igual.
function acomodarFlotantes(raiz) {
  raiz.querySelectorAll('section.docx [style*="width: 0px"][style*="position: relative"]').forEach(w => {
    const p = w.closest('p'); if (!p || !w.querySelector('img, svg')) return;
    const ml = parseFloat(getComputedStyle(p).marginLeft) || 0;
    p.style.position = 'relative';
    w.style.position = 'absolute'; w.style.left = `calc(${w.style.left || '0pt'} - ${ml}px)`; w.style.top = w.style.top || '0pt';
    // Las franjas del membrete van detrás del texto, como en Word
    if (w.closest('header, footer')) { w.style.zIndex = '-1'; w.closest('section.docx').style.isolation = 'isolate'; }
  });
}
async function cppVista(imprimir, generar = cppWord) {
  const box = $('cpp-vista'); box.innerHTML = '<p class="sample">Preparando el documento…</p>';
  try {
    const b64 = await generar(); await cargarWordLibs(true);
    box.innerHTML = '<div id="cpp-doc" class="word-vista"></div>';
    await window.docx.renderAsync(new Blob([b64aBytes(b64)], { type: MIME_DOCX }), $('cpp-doc'), null, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true });
    acomodarFlotantes($('cpp-doc'));
    // En pantallas angostas (celular) la hoja se reduce para que se vea completa, sin cortarse
    const w = $('cpp-doc').querySelector('.docx-wrapper'), sec = w?.querySelector('section.docx');
    if (sec) { const z = Math.min(1, ($('cpp-doc').clientWidth - 8) / (sec.offsetWidth + 32)); w.style.setProperty('--z', z.toFixed(3)); }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (imprimir) {
      // La hoja ya trae sus márgenes de Word: se imprime sin los márgenes del navegador
      let st = $('cpp-print'); if (!st) { st = document.createElement('style'); st.id = 'cpp-print'; st.textContent = '@page{size:A4;margin:0}'; document.head.appendChild(st); }
      addEventListener('afterprint', () => $('cpp-print')?.remove(), { once: true });
      setTimeout(() => { if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); }, 400);
      setTimeout(() => $('cpp-print')?.remove(), 60000);
    }
  } catch (e) { box.innerHTML = `<p class="nota">${esc(e.message)}</p>`; }
}

// ---- Convocatorias en el formato de la U.E. Consejo Provincial (esquelas, 4 por hoja) ----
const esConvocatoria = t => !!t && camposDe(t).includes('fecha_reunion');
const motivoConv = t => { const k = t?.clave || '';
  return ['indisciplina', 'celular', 'conducta'].includes(k) ? 'disciplina' : ['rendimiento', 'alerta_notas', 'tareas', 'actividades'].includes(k) ? 'academico' : 'otros'; };
const convPendientes = () => (D.convs || []).filter(c => !c.impresa);
// Formato (institución) de cada convocatoria; las antiguas sin dato usan el primer formato habilitado
const fmtDe = c => c?.formato && INST[c.formato] ? c.formato : (formatosHab()[0] || 'cpp');
const convFormato = () => instActual() || 'cpp';
const convDeInst = l => l.filter(c => fmtDe(c) === instActual());
// Enlace temporal de la citación (se agrega al mensaje de WhatsApp)
const DIAS_ENLACE = 15;
const nuevoToken = () => { const a = crypto.getRandomValues(new Uint8Array(20)), c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; return [...a].map(x => c[x % 62]).join(''); };
const venceConv = () => iso(new Date(Date.now() + DIAS_ENLACE * 864e5));
const convIgual = (c, t, e, x) => c.estudiante_id === e.id && c.tipo_id === t.id && c.fecha_reunion === x.fecha_reunion && c.hora_reunion === x.hora_reunion;
function tokenConv(t, e) {
  const x = exDe(t.id), hoy = iso(new Date());
  const ya = (D.convs || []).find(c => convIgual(c, t, e, x) && c.token && (!c.vence || c.vence >= hoy));
  if (ya) return { token: ya.token, vence: ya.vence };
  U.convTok = U.convTok || {};
  const k = [e.id, t.id, x.fecha_reunion, x.hora_reunion].join('|');
  return U.convTok[k] || (U.convTok[k] = { token: nuevoToken(), vence: venceConv() });
}
const usaEnlaceConv = (t, e) => { const x = exDe(t.id); return !!(e && verCPP() && !D.convErr && esConvocatoria(t) && x.fecha_reunion && x.hora_reunion); };
const enlaceConv = tk => `${location.origin}/c/${tk.token}`;
// Confirmación de recepción del representante (SQL 18): la escribe solo el servidor
const fechaHoraCorta = s => { const d = new Date(s); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const CANAL_REC = { whatsapp: 'WhatsApp', correo: 'correo' };
const convDeCita = c => (D.convs || []).find(v => v.estudiante_id === c.estudiante_id && v.fecha_reunion === c.fecha && v.hora_reunion === c.hora);
function recepcionTxt(v) {
  if (!v || !('recibido_en' in v) || !v.token && !v.recibido_en) return '';
  const canal = CANAL_REC[v.recibido_canal] || v.recibido_canal || 'enlace';
  if (v.recibido_en && v.recibido_por === 'apertura') return `✓ Recibida: el representante abrió la convocatoria el ${fechaHoraCorta(v.recibido_en)} (${canal})`;
  if (v.recibido_en) return `✓ Recibida y confirmada por el representante el ${fechaHoraCorta(v.recibido_en)} (${canal})`;
  return 'Enviada · el representante aún no abre la convocatoria' + (v.abierto_en ? ` (abrió el enlace el ${fechaHoraCorta(v.abierto_en)})` : '');
}
// «Lo abrí yo»: el docente anula una recepción por apertura si fue él quien abrió el enlace
const recepcionHTML = v => { const t = recepcionTxt(v); return t ? `<span class="recep ${v.recibido_en ? 'si' : ''}">${esc(t)}</span>${v.recibido_por === 'apertura' && v.id ? ` <button type="button" class="enlace recep-anular" data-convanular="${v.id}" title="Si fuiste tú quien abrió el enlace, anula esta recepción">${U.armado === 'conv' + v.id ? '¿Seguro? Toca otra vez' : 'Lo abrí yo'}</button>` : ''}` : ''; };
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-convanular]'); if (!b) return;
  const id = b.dataset.convanular, v = (D.convs || []).find(x => x.id === id); if (!v) return;
  if (U.armado !== 'conv' + id) { U.armado = 'conv' + id; b.textContent = '¿Seguro? Toca otra vez'; return; }
  U.armado = null; b.disabled = true;
  try {
    await q(sb.from('convocatorias').update({ recibido_en: null }).eq('id', id));
    Object.assign(v, { recibido_en: null, recibido_canal: null, recibido_por: null, abierto_en: null });
    toast('Listo: la convocatoria vuelve a quedar como no recibida'); render();
  } catch (e) { b.disabled = false; }
});
const convSinTabla = e => /convocatorias|schema cache|does not exist/i.test(String(e?.message || e));
// Cada minuto, en las pantallas que muestran convocatorias, se revisa si algún representante ya la abrió o confirmó
setInterval(async () => {
  if (document.visibilityState !== 'visible' || !D.perfil || !verCPP() || !['hoy', 'atencion', 'plantillas'].includes(U.tab)) return;
  const antes = JSON.stringify((D.convs || []).map(v => [v.id, v.recibido_en, v.recibido_por]));
  await cargarConvs();
  if (JSON.stringify((D.convs || []).map(v => [v.id, v.recibido_en, v.recibido_por])) !== antes && !document.querySelector('input:focus,textarea:focus,select:focus') && !U.armado) render();
}, 60000);
async function cargarConvs() {
  if (!verCPP()) { D.convs = []; return; }
  try {
    const h = new Date(), ini = new Date(h.getMonth() >= 8 ? h.getFullYear() : h.getFullYear() - 1, 8, 1); // todo el año lectivo (desde septiembre)
    const desde = new Date(Math.min(ini.getTime(), Date.now() - 60 * 864e5)).toISOString();
    D.convs = await todo(() => sb.from('convocatorias').select('*').or(`impresa.eq.false,creado.gte.${desde}`).order('creado'));
    D.convErr = false;
  } catch (e) { D.convs = []; D.convErr = convSinTabla(e); }
}
async function agregarConv(t, e, silencio) {
  if (!verCPP() || !esConvocatoria(t) || !e) return;
  const x = exDe(t.id);
  if (!x.fecha_reunion || !x.hora_reunion) { if (!silencio) toast('Elige la fecha y la hora de la reunión'); return; }
  const tk = tokenConv(t, e);
  const ya = convPendientes().find(c => convIgual(c, t, e, x));
  if (ya) {
    if (!ya.token) { try { await q(sb.from('convocatorias').update({ token: tk.token, vence: tk.vence }).eq('id', ya.id)); Object.assign(ya, tk); } catch {} }
    if (!silencio) toast('Ya está en la lista para imprimir'); return;
  }
  try {
    const datos = { estudiante_id: e.id, tipo_id: t.id, motivo: motivoConv(t), asignatura: U.asig || '', fecha_reunion: x.fecha_reunion, hora_reunion: x.hora_reunion, emitida: iso(new Date()), token: tk.token, vence: tk.vence };
    let fila;
    try { fila = await q(sb.from('convocatorias').insert({ ...datos, formato: convFormato() }).select('*').single()); }
    catch (err) { if (!/formato/i.test(String(err?.message))) throw err; fila = await q(sb.from('convocatorias').insert(datos).select('*').single()); }
    (D.convs = D.convs || []).push(fila);
    toast(`Convocatoria agregada para imprimir (${convPendientes().length} en la lista)`);
  } catch (err) {
    toast(convSinTabla(err) ? 'Falta activar las convocatorias: ejecuta en Supabase el archivo 08_convocatorias.sql' : errorTxt(err));
  }
}
const diaReunion = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d} de ${MESES[m - 1]}`; };
function cabEsquela(fmt, emitida) {
  if (fmt === 'sucre') { const d = emitida ? new Date(emitida + 'T12:00') : new Date();
    return `<div class="esq-cab esq-sucre"><img src="/formatos/sucre-logo.jpg" alt=""><div><b>UNIDAD EDUCATIVA “SUCRE”</b><span>Año lectivo ${anioLectivo(d)}</span><span>Quito – Ecuador</span><i>“Sucre: Donde la educación se convierte en innovación”</i></div></div>`; }
  return `<div class="esq-cab"><img src="/formatos/cpp-logo.jpg" alt=""><div>U.E. “CONSEJO PROVINCIAL DE PICHINCHA”<br>“CITA ATENCIÓN A PADRES DE FAMILIA”</div></div>`;
}
// Convocatoria de la I.E.F. Amazonas: número, 12 motivos y tres firmas
const AMZ_MOTIVOS = [['1', 'Falta a clases'], ['2', 'No cumple tareas'], ['3', 'Faltas disciplinarias'], ['4', 'No trabaja en clase'], ['5', 'No trae material'], ['6', 'No presenta recuperación'],
  ['8', 'Resultados de aprendizaje'], ['9', 'Atrasos recurrentes'], ['10', 'Faltas injustificadas'], ['11', 'Bajo rendimiento'], ['12', 'Otros']];
const amzMotivo = c => { const k = tipo(c.tipo_id)?.clave || '';
  return { faltas: '10', tareas: '2', indisciplina: '3', celular: '3', conducta: '3', actividades: '4', rendimiento: '11', alerta_notas: '11' }[k] || '12'; };
const numConv = (c, f, ceros) => { const l = (D.convs || []).filter(x => fmtDe(x) === f).sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
  const i = l.findIndex(x => x.id === c.id); return String(i < 0 ? l.length + 1 : i + 1).padStart(ceros, '0'); };
const amzNumero = c => numConv(c, 'amazonas', 4);
// Citación de la U.E. Luis Enrique Raza Bolaños: número, jornada, fecha y hora para presentarse, motivo y firmas
function esquelaBolanos(c) {
  const e = estudiante(c.estudiante_id), [cur, par] = partirCurso(curso(e?.curso_id)?.nombre), [y, m, d] = (c.emitida || iso(new Date())).split('-').map(Number);
  const j = /^m/i.test(jornadaDoc()) ? 'M' : /^v/i.test(jornadaDoc()) ? 'V' : '', mot = [tipo(c.tipo_id)?.nombre || 'Convocatoria', c.asignatura].filter(Boolean).join(' · ');
  return `<div class="esq esq-lerb">
   <div class="lerb-cab"><img src="/formatos/bolanos-logo.png" alt=""><div><b>UNIDAD EDUCATIVA “LUIS ENRIQUE RAZA BOLAÑOS”</b><span>AÑO ESCOLAR ${anioLectivo(new Date(y, m - 1, d))}</span></div></div>
   <p class="lerb-l"><span>Fecha: <u>${d} de ${MESES[m - 1]} de ${y}</u></span><span>Nº <b>${numConv(c, 'bolanos', 3)}</b></span></p>
   <p>Estudiante: <u>${esc(e?.nombre || '')}</u></p>
   <p>Año/Curso: <u>${esc(cur)}</u> Paralelo: <u>${esc(par || '—')}</u> Jornada M <u class="lerb-x">${j === 'M' ? 'X' : ''}</u> V <u class="lerb-x">${j === 'V' ? 'X' : ''}</u></p>
   <p>Fecha a presentarse al DECE: <u>${esc(diaReunion(c.fecha_reunion))}</u> Hora: <u>${esc(c.hora_reunion || '')}</u></p>
   <p>Motivo: <u>${esc(mot)}</u></p>
   <p class="lerb-f">Reporta: <u>${esc(D.perfil.nombre || '')}</u> <span class="lerb-firma">Firma: <u>${firmaActiva(D.perfil) ? `<img src="${esc(D.perfil.firma_img)}" alt="">` : ''}</u></span></p>
   <p class="lerb-r">Recibido por: <u></u></p>
  </div>`;
}
function esquelaAmazonas(c) {
  const e = estudiante(c.estudiante_id), [y, m, d] = (c.emitida || iso(new Date())).split('-').map(Number), mot = amzMotivo(c);
  const chk = ([n, t]) => `<span class="amz-op">${n}. ${esc(t)}<b>${n === mot ? '☒' : '☐'}</b></span>`;
  return `<div class="esq esq-amz">
   <div class="amz-cab"><img src="/formatos/amazonas-logo.jpg" alt=""><div><b>INSTITUCIÓN EDUCATIVA FISCAL “AMAZONAS”</b><span>CONVOCATORIA Nº ${amzNumero(c)}</span></div></div>
   <p class="amz-der">Quito, <u>${d}</u> de <u>${MESES[m - 1]}</u> del <u>${y}</u></p>
   <p class="esq-txt"><u>${esc(D.perfil.nombre || '')}</u> docente de <u>${esc(c.asignatura || '—')}</u> solicita de la manera más comedida asistir al/la Sr.(a) <u>${esc(e?.representante || '')}</u> el día <u>${esc(diaReunion(c.fecha_reunion))}</u> a las <u>${esc(c.hora_reunion)}</u>, en calidad de representante legal de <u>${esc(e?.nombre || '')}</u>, del curso <u>${esc(curso(e?.curso_id)?.nombre || '')}</u>.</p>
   <div class="amz-mot">${AMZ_MOTIVOS.map(chk).join('')}</div>
   <table class="amz-firmas"><tr><td></td><td></td><td>${firmaActiva(D.perfil) ? `<img src="${esc(D.perfil.firma_img)}" alt="">` : ''}</td></tr>
    <tr><th>ESTUDIANTE</th><th>REPRESENTANTE<br><small>CI:</small></th><th>DOCENTE<br><small>${esc(D.perfil.nombre || '')}</small></th></tr></table>
   <p class="amz-loei"><b>LOEI, Art. 20, Obligaciones, literal c:</b> <i>“Involucrarse activamente y desde la corresponsabilidad en los procesos educativos de sus representados; atender los llamados y requerimientos de las y los profesores y autoridades de los planteles”.</i></p>
  </div>`;
}
function esquelaHTML(c) {
  if (fmtDe(c) === 'amazonas') return esquelaAmazonas(c);
  if (fmtDe(c) === 'bolanos') return esquelaBolanos(c);
  const e = estudiante(c.estudiante_id), [cur, par] = partirCurso(curso(e?.curso_id)?.nombre), [y, m, d] = (c.emitida || iso(new Date())).split('-').map(Number);
  const X = k => c.motivo === k ? 'X' : '';
  return `<div class="esq">
   ${cabEsquela(fmtDe(c), c.emitida)}
   <p>Quito, <u>${d} de ${MESES[m - 1]} de ${y}</u></p>
   <p class="esq-txt">Estimado/a representante del Sr / Srta: <u>${esc(e?.nombre || '')}</u>, estudiante del curso <u>${esc(cur)}</u> paralelo <u>${esc(par || '—')}</u>, en atención a lo que determina el Art. 13, lit. C de la LOEI <b><i>“Apoyar y hacer seguimiento al aprendizaje de sus representados y atender los llamados y requerimientos de los profesores y autoridades de los planteles”</i></b>, se requiere su presencia en la institución el día: <u>${esc(diaReunion(c.fecha_reunion))}</u> del presente año a las <u>${esc(c.hora_reunion)}</u> para tratar asuntos relacionados con la asignatura de: <u>${esc(c.asignatura || '—')}</u>.</p>
   <p>Agradecemos su presencia.</p>
   <div class="esq-pie">
    <div class="esq-firma">${firmaActiva(D.perfil) ? `<img class="esq-rubrica" src="${esc(D.perfil.firma_img)}" alt="">` : ''}<span class="linea"></span><b>DOCENTE</b><small>${esc(D.perfil.nombre || '')}</small></div>
    <table class="esq-mot"><tr><td class="x">${X('disciplina')}</td><td>DISCIPLINA</td><td class="x">${X('academico')}</td><td>ACADÉMICO</td></tr><tr><td class="x">${X('otros')}</td><td>OTROS</td><td colspan="2"></td></tr></table>
   </div>
  </div>`;
}
// Sello al pie de la tarjeta, solo si el representante ya confirmó la recepción (no toca los campos del formato)
const selloRecibido = c => !c?.recibido_en ? '' : c.recibido_por === 'apertura'
  ? `<div class="esq-sello">✓ Recepción electrónica: el representante abrió esta convocatoria el ${esc(fechaHoraCorta(c.recibido_en))} (${esc(CANAL_REC[c.recibido_canal] || 'enlace')}) · ZauLink</div>`
  : `<div class="esq-sello">✓ Recepción electrónica confirmada por el representante el ${esc(fechaHoraCorta(c.recibido_en))} (${esc(CANAL_REC[c.recibido_canal] || 'enlace')}) · ZauLink</div>`;
const esquelaConSello = c => { const h = esquelaHTML(c), s = selloRecibido(c); return s ? h.replace(/<\/div>\s*$/, s + '</div>') : h; };
function hojasConv(lista) {
  const hojas = []; for (let i = 0; i < lista.length; i += 4) hojas.push(lista.slice(i, i + 4));
  return hojas.map(h => `<div class="conv-hoja">${h.map(c => `<div class="conv-celda">${esquelaConSello(c)}</div>`).join('')}${'<div class="conv-celda"></div>'.repeat(4 - h.length)}</div>`).join('');
}
function ajustarHojas() {
  const box = $('conv-hojas'); if (!box) return;
  const z = Math.min(1, (box.clientWidth - 4) / (297 * 96 / 25.4));
  box.querySelectorAll('.conv-hoja').forEach(h => h.style.zoom = z);
}
function vConvocatorias() {
  U.convSel = U.convSel || {};
  const pend = convDeInst(convPendientes()), impresas = convDeInst((D.convs || []).filter(c => c.impresa)).slice(-20).reverse();
  pend.forEach(c => { if (!(c.id in U.convSel)) U.convSel[c.id] = true; });
  const sel = pend.filter(c => U.convSel[c.id]);
  const fila = (c, impresa) => { const e = estudiante(c.estudiante_id);
    return `<li><label class="chk">${impresa ? '' : `<input type="checkbox" data-convsel="${c.id}" ${U.convSel[c.id] ? 'checked' : ''}>`}
      <span><b>${esc(e?.nombre || '(estudiante eliminado)')}</b> · ${esc(curso(e?.curso_id)?.nombre || '')}<br><small>${esc(tipo(c.tipo_id)?.nombre || 'Convocatoria')} · ${esc(diaReunion(c.fecha_reunion))}, ${esc(c.hora_reunion)}${c.asignatura ? ' · ' + esc(c.asignatura) : ''}${c.token ? (c.vence && c.vence < iso(new Date()) ? ' · enlace vencido' : ` · enlace hasta el ${esc(fechaCorta(c.vence))}`) : ''}</small></span></label>
      ${recepcionHTML(c) ? `<br>${recepcionHTML(c)}` : ''}
      <span class="conv-btns">${c.token && (!c.vence || c.vence >= iso(new Date())) ? `<button class="sm" data-convanular="${c.id}" title="El enlace de WhatsApp vence el ${esc(fechaCorta(c.vence))}">Anular enlace</button>` : ''}
      ${impresa ? `<button class="sm" data-convotra="${c.id}">Imprimir otra vez</button>` : `<button class="sm" data-convdel="${c.id}">Quitar</button>`}</span></li>`; };
  const cuerpo = D.convErr
    ? '<div class="panel"><p class="nota">Para usar las convocatorias, ejecuta en Supabase (SQL Editor) el archivo <b>08_convocatorias.sql</b> y vuelve a entrar.</p></div>'
    : `<div class="panel noprint">
      <h2>Convocatorias por imprimir</h2>
      <p class="sample">Cada convocatoria que envías desde <b>Comunicados</b> (por correo o WhatsApp) se agrega aquí sola, con sus datos. Se imprimen 4 por hoja A4 horizontal, listas para recortar.</p>
      ${pend.length ? `<ul class="conv-lista">${pend.map(c => fila(c)).join('')}</ul>
       <div class="acciones"><button class="pri" id="conv-imprimir" ${sel.length ? '' : 'disabled'}>Imprimir ${sel.length} convocatoria${sel.length === 1 ? '' : 's'} (${Math.ceil(sel.length / 4) || 0} hoja${Math.ceil(sel.length / 4) === 1 ? '' : 's'})</button></div>
       ${U.convPreguntar ? `<div class="conv-ok"><b>¿Se imprimieron bien?</b> <button class="sm pri" id="conv-marcar">Sí, quitarlas de la lista</button> <button class="sm" id="conv-nomarcar">No, dejarlas</button></div>` : ''}`
      : '<p class="vacio">No hay convocatorias pendientes. Envía una convocatoria desde «Comunicados» y aparecerá aquí.</p>'}
      ${impresas.length ? `<details><summary>Ya impresas (últimas ${impresas.length})</summary><ul class="conv-lista">${impresas.map(c => fila(c, true)).join('')}</ul></details>` : ''}
     </div>
     <div id="conv-hojas" class="conv-hojas">${hojasConv(U.convOtra ? [U.convOtra] : sel)}</div>`;
  app.innerHTML = avisoLicencia() + plSelector() + cppSub() + cuerpo;
  ajustarHojas();
}
const cppSub = () => `<div class="cursos noprint" style="margin-bottom:14px"><button data-cppsub="reporte" aria-pressed="${U.cppSub !== 'conv' && U.cppSub !== 'nomina'}">${esc(INST[instActual()].reporte)}</button><button data-cppsub="conv" aria-pressed="${U.cppSub === 'conv'}">Convocatorias${convDeInst(convPendientes()).length ? ` (${convDeInst(convPendientes()).length})` : ''}</button>${INST[instActual()].nomina ? `<button data-cppsub="nomina" aria-pressed="${U.cppSub === 'nomina'}">Nómina de refuerzo</button>` : ''}</div>`;
function imprimirConv() {
  let st = $('conv-print'); if (!st) { st = document.createElement('style'); st.id = 'conv-print'; st.textContent = '@page{size:A4 landscape;margin:0}'; document.head.appendChild(st); }
  document.querySelectorAll('.conv-hoja').forEach(h => h.style.zoom = 1);
  const fin = () => { $('conv-print')?.remove(); ajustarHojas(); };
  addEventListener('afterprint', fin, { once: true });
  setTimeout(() => { if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); }, 300);
  setTimeout(fin, 60000);
}
addEventListener('resize', ajustarHojas);

function vCPP() {
  if (verCPP() && U.cppSub === 'conv') return vConvocatorias();
  if (verCPP() && U.cppSub === 'nomina' && INST[instActual()].nomina) return vNomina();
  if (!verCPP()) { U.plTab = 'comunicados'; return vPlantillas(); }
  const s = cppEstado(), c = curso(s.curso);
  if (!c) { app.innerHTML = avisoLicencia() + plSelector() + '<div class="panel"><p>Primero crea un curso con estudiantes en <b>Cursos y estudiantes</b>.</p></div>'; return; }
  const ests = D.estudiantes.filter(e => e.curso_id === c.id);
  if (s.est && !ests.some(e => e.id === s.est)) s.est = '';
  const e = estudiante(s.est);
  const chk = (grupo, k, txt) => `<label class="chk"><input type="checkbox" data-cpp${grupo}="${esc(k)}" ${(grupo === 'm' ? s.motivos : s.acciones)[k] ? 'checked' : ''}> ${esc(txt)}</label>`;
  app.innerHTML = avisoLicencia() + plSelector() + cppSub() + `<div class="cpp">
  <div class="panel noprint">
   <h2>${esSucre() ? 'Informe de novedad académica' : 'Hoja de reporte al docente tutor'}</h2>
   <p class="sample">Formato de la ${esc(INST[instActual()].nombre)}. Elige el estudiante: ZauLink llena los datos y propone el informe, las acciones y los anexos con lo que ya registraste. Revisa y corrige lo que haga falta.</p>
   <div class="cursos">${D.cursos.map(x => `<button data-cppcurso="${x.id}" aria-pressed="${x.id === c.id}">${esc(x.nombre)}</button>`).join('')}</div>
   <div class="cpp-grid">
    <label>Estudiante<select id="cpp-est"><option value="">Elige un estudiante</option>${ests.map(x => `<option value="${x.id}" ${x.id === s.est ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
    <label>Asignatura<select id="cpp-asig">${D.asignaturas.map(a => `<option value="${a.id}" ${a.id === s.asig ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>
    ${esSucre() ? `<label>Fecha del informe<input id="cpp-fecha" type="date" value="${esc(s.fecha)}"></label>
    <label>Para: docente tutor (se recuerda para este curso)<input id="cpp-tutor" value="${esc(s.tutor || '')}" placeholder="Ej.: MSc. Nombre Apellido"></label>` : `
    <label>Edad<input id="cpp-edad" inputmode="numeric" maxlength="3" value="${esc(s.edad || '')}" placeholder="Ej.: 13"></label>
    <label>Fecha de reporte<input id="cpp-fecha" type="date" value="${esc(s.fecha)}"></label>
    <label>Año/Curso<input id="cpp-cursotxt" value="${esc(s.cursoTxt)}"></label>
    <label>Paralelo<input id="cpp-paralelo" value="${esc(s.paralelo)}"></label>
    <label>Jornada<select id="cpp-jornada">${['MATUTINA', 'VESPERTINA', 'NOCTURNA'].map(j => `<option ${j === s.jornada ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
    <label>Docente tutor (se recuerda para este curso)<input id="cpp-tutor" value="${esc(s.tutor || '')}" placeholder="Nombre del tutor del curso"></label>`}
   </div>
   <p class="sample" style="margin:0"><b>${esSucre() ? 'De' : 'Docente que reporta'}:</b> ${esc(D.perfil.nombre || '(pon tu nombre en Mi perfil)')}${esSucre() ? '' : ` · <b>Año lectivo:</b> ${anioLectivo()}`}</p>
  </div>
  ${e ? `<div class="panel noprint">
   <h3>${esSucre() ? 'Motivo de la novedad' : '2. Motivo de remisión'}</h3>
   <div class="cpp-chks">${CPP_MOTIVOS.map(([k, t]) => chk('m', k, t)).join('')}</div>
   ${esSucre() ? `<label>Asunto<input id="cpp-asunto" value="${esc(s.asunto || '')}" placeholder="${esc(asuntoAuto())}"></label><p class="sample" style="margin:0">Si lo dejas vacío, se arma solo con los motivos marcados.</p>` : ''}
   <h3>${esSucre() ? 'Detalle de la novedad' : '3. Informe de la dificultad presentada'}</h3>
   <p class="sample">Al marcar un motivo aparece su texto, que puedes cambiar. En inasistencia, abandono de clase y refuerzo académico agrega también las fechas.</p>
   ${CPP_MOTIVOS.filter(([m]) => s.motivos[m]).map(([m, t]) => `<div class="cpp-mot">
    <b>${esc(t)}</b>
    <textarea data-cpptxt="${m}" rows="3">${esc(s.textos?.[m] ?? '')}</textarea>
    ${CPP_FECHAS[m] ? `<div class="cpp-fechas"><span class="sample">${esc(CPP_FECHAS[m])}:</span>
     ${(s.fechas?.[m] || []).map((f, i) => `<span class="cpp-chip">${dmy(f.f + 'T12:00')}${f.h ? ' · ' + esc(f.h) : ''} <button class="x" data-cppdelf="${m}|${i}" aria-label="Quitar">×</button></span>`).join('') || '<span class="sample">ninguna todavía</span>'}
    </div>
    <div class="cpp-addf"><input type="date" id="cppf-${m}" value="${iso(new Date())}" aria-label="Fecha">
     ${m === 'm_abandono' ? `<select id="cpph-${m}" aria-label="Hora de clase">${HORAS.map(h => `<option>${h}</option>`).join('')}</select>` : ''}
     <button class="sm" data-cppaddf="${m}">Agregar ${m === 'm_abandono' ? 'fecha y hora' : 'fecha'}</button></div>` : ''}
   </div>`).join('') || '<p class="sample">Marca al menos un motivo de remisión.</p>'}
   <label>Otras observaciones (opcional)<textarea id="cpp-extra" rows="2" placeholder="Algo más que el tutor deba saber">${esc(s.extra || '')}</textarea></label>
   <h3>${esSucre() ? 'Acciones realizadas' : '4. Acciones realizadas por el docente'}</h3>
   <div class="cpp-chks">${CPP_ACCIONES.map(x => chk('a', x, x)).join('')}</div>
   <textarea id="cpp-acc" rows="5">${esc(s.accTxt)}</textarea>
   <h3>${esSucre() ? 'Evidencias adjuntas' : '5. Anexos'}</h3>
   <textarea id="cpp-anexos" rows="3">${esc(s.anexos)}</textarea>
   <div class="cpp-fotos">
    ${(s.fotos || []).map((f, i) => `<div class="cpp-foto"><img src="data:image/jpeg;base64,${f.b64}" alt="Anexo ${i + 1}">
     <label>Anexo ${i + 1}: descripción<input data-cppfoto="${i}" value="${esc(f.desc)}" placeholder="Ej.: Cuaderno sin tareas"></label>
     <button class="sm" data-cppquitar="${i}">Quitar</button></div>`).join('')}
   </div>
   ${(s.fotos || []).length < CPP_MAX_FOTOS ? `<label class="btn" style="justify-self:start">Agregar fotos de evidencia<input type="file" id="cpp-archivos" accept="image/*" multiple hidden></label>
   <p class="sample">Hasta ${CPP_MAX_FOTOS} fotos (JPG o PNG). Se agregan al final del documento, dos por página. No se guardan en ZauLink: solo van en este reporte.</p>` : ''}
   <div class="acciones">
    <button class="pri" id="cpp-word">Descargar Word</button>
    <button id="cpp-imprimir">Imprimir o guardar PDF</button>
    <button id="cpp-ver">Vista previa</button>
    <button id="cpp-auto" class="sm">Volver a generar los textos</button>
   </div>
  </div>` : ''}
  <div id="cpp-vista"></div>
  </div>`;
}

// ---- Nómina de estudiantes a refuerzo pedagógico (U.E. Luis Enrique Raza Bolaños) ----
// ZauLink propone a quienes tienen promedio bajo la nota mínima; el docente agrega, quita y marca los motivos.
const NOM_MOT = [['bajo', 'Bajo desempeño'], ['socio', 'Socioemocional / vulnerabilidad'], ['nee', 'Dificultad de aprendizaje (NEE)']];
function nomEstado() {
  if (!U.nom) U.nom = { asig: 'todas', tri: U.nTri && U.nTri !== 'A' ? U.nTri : 1, cursos: Object.fromEntries(D.cursos.map(c => [c.id, true])), filas: [], fecha: iso(new Date()), titulo: lsGet('titulo_nom', 'Lic.'), aCurso: D.cursos[0]?.id || '' };
  return U.nom;
}
const nomClave = (est, asig) => est + '|' + (asig || '');
async function nomBuscar() {
  const s = nomEstado();
  if (!modulo('calificaciones')) { toast('La búsqueda automática usa tus Calificaciones. Agrega los estudiantes a mano.'); return; }
  const cursos = D.cursos.filter(c => s.cursos[c.id]);
  if (!cursos.length) { toast('Marca al menos un curso'); return; }
  let nuevos = 0;
  for (const c of cursos) {
    try { await cargarNotas(c.id); } catch {}
    const asigs = s.asig === 'todas' ? asigsDelCurso(c.id) : D.asignaturas.filter(a => a.id === s.asig);
    for (const a of asigs) for (const e of estDe(c.id)) {
      const r = promTri(c.id, a.id, s.tri, e.id); if (!r || r.p >= umbral()) continue;
      const k = nomClave(e.id, a.id), ya = s.filas.find(f => f.k === k);
      if (ya) { ya.nota = r.p; continue; }
      const gn = grupoDe(e)?.n || '';
      s.filas.push({ k, est: e.id, asig: a.id, nota: r.p, bajo: true, socio: /vulnerab|socioemoc/i.test(gn), nee: !!gn && !/vulnerab|socioemoc/i.test(gn), otros: '' }); nuevos++;
    }
  }
  nomOrdenar(); s.buscado = true;
  toast(nuevos ? `${nuevos} estudiante(s) con promedio menor a ${f2(umbral())} agregados` : `No hay estudiantes nuevos con promedio menor a ${f2(umbral())} en el ${s.tri}.º trimestre`);
}
function nomOrdenar() {
  const cn = f => curso(estudiante(f.est)?.curso_id)?.nombre || '';
  U.nom.filas.sort((x, y) => cn(x).localeCompare(cn(y), 'es', { numeric: true }) || (estudiante(x.est)?.nombre || '').localeCompare(estudiante(y.est)?.nombre || '', 'es') || (asignatura(x.asig)?.nombre || '').localeCompare(asignatura(y.asig)?.nombre || '', 'es'));
}
const conTitulo = (t, n) => /^\s*(lic|msc|mgs?|mag|ing|dra?|prof|phd|tlgo|tec)\b\.?/i.test(n || '') ? (n || '').trim() : [t, n].filter(x => (x || '').trim()).join(' ');
const nomLugarFecha = f => { const [y, m, d] = f.split('-').map(Number); return `D.M. de Quito a los ${d} día${d === 1 ? '' : 's'} del mes de ${MESES[m - 1]} del ${y}`; };
function nomDatos() {
  const s = nomEstado(), X = v => v ? 'X' : '';
  return { lugar_fecha: nomLugarFecha(s.fecha), anio_txt: anioLectivo(new Date(s.fecha + 'T12:00')).replace('-', ' – '), docente: conTitulo(s.titulo, D.perfil.nombre),
    filas: s.filas.map((f, i) => { const e = estudiante(f.est); return { n: i + 1, nombre: e?.nombre || '', curso: curso(e?.curso_id)?.nombre || '', asignatura: asignatura(f.asig)?.nombre || '', m_bajo: X(f.bajo), m_socio: X(f.socio), m_nee: X(f.nee), m_otros: (f.otros || '').trim() }; }) };
}
async function nomWord() {
  const s = nomEstado(); if (!s.filas.length) throw new Error('Agrega al menos un estudiante a la nómina.');
  await cargarWordLibs();
  const k = 'nom_' + instActual();
  if (!cppPlantillas[k]) { const r = await fetch(INST[instActual()].nomina, { cache: 'no-cache' }); if (!r.ok) throw new Error('No se pudo cargar el formato. Revisa tu internet.'); cppPlantillas[k] = bytesAb64(await r.arrayBuffer()); }
  return rellenarWord(cppPlantillas[k], nomDatos());
}
function vNomina() {
  const s = nomEstado(), cal = modulo('calificaciones');
  const ests = estDe(s.aCurso);
  const fila = f => { const e = estudiante(f.est);
    return `<tr><td><b>${esc(e?.nombre || '(eliminado)')}</b> ${chipG(e)}<br><small>${esc(curso(e?.curso_id)?.nombre || '')}</small></td><td>${esc(asignatura(f.asig)?.nombre || '—')}</td>
     <td class="num">${f.nota != null ? f2(f.nota) : '—'}</td>
     ${NOM_MOT.map(([m]) => `<td class="num"><input type="checkbox" data-nomchk="${esc(f.k)}|${m}" ${f[m] ? 'checked' : ''} aria-label="${m}"></td>`).join('')}
     <td><input data-nomotros="${esc(f.k)}" value="${esc(f.otros || '')}" placeholder="Especifique"></td>
     <td><button class="sm" data-nomquitar="${esc(f.k)}">Quitar</button></td></tr>`; };
  app.innerHTML = avisoLicencia() + plSelector() + cppSub() + `<div class="cpp">
  <div class="panel noprint">
   <h2>Nómina de estudiantes a refuerzo pedagógico</h2>
   <p class="sample">Formato de la ${esc(INST[instActual()].nombre)}, dirigido al Rector. ${cal ? `ZauLink busca en tus Calificaciones a los estudiantes con promedio menor a ${f2(umbral())} y los marca con «Bajo desempeño de aprendizaje».` : 'Agrega los estudiantes a mano.'} Tú agregas o quitas estudiantes y marcas los demás motivos.</p>
   ${cal ? `<div class="row">
    <label>Asignatura<select id="nom-asig"><option value="todas">Todas mis asignaturas</option>${D.asignaturas.map(a => `<option value="${a.id}" ${a.id === s.asig ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>
    <label>Trimestre<select id="nom-tri">${[1, 2, 3].map(n => `<option value="${n}" ${n === s.tri ? 'selected' : ''}>${n}.º trimestre</option>`).join('')}</select></label>
   </div>
   <div><b class="lbl">Cursos</b><div class="nom-cursos">${D.cursos.map(c => `<label class="chk"><input type="checkbox" data-nomcurso="${c.id}" ${s.cursos[c.id] ? 'checked' : ''}> ${esc(c.nombre)}</label>`).join('')}</div></div>
   <div class="acciones"><button class="pri" id="nom-buscar">Buscar estudiantes con promedio bajo ${f2(umbral())}</button></div>` : ''}
   <details ${!cal || s.buscado ? 'open' : ''}><summary>Agregar un estudiante a mano</summary>
    <div class="row">
     <label>Curso<select id="nom-acurso">${D.cursos.map(c => `<option value="${c.id}" ${c.id === s.aCurso ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
     <label>Estudiante<select id="nom-aest">${ests.map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label>
     <label>Asignatura<select id="nom-aasig">${D.asignaturas.map(a => `<option value="${a.id}">${esc(a.nombre)}</option>`).join('')}</select></label>
    </div>
    <button id="nom-agregar" class="sm" style="justify-self:start" ${ests.length ? '' : 'disabled'}>Agregar a la nómina</button>
   </details>
  </div>
  <div class="panel noprint">
   <h3>Estudiantes en la nómina (${s.filas.length})</h3>
   ${s.filas.length ? `<div class="tabla-scroll"><table class="nom-tabla"><thead><tr><th>Estudiante</th><th>Asignatura</th><th>Prom.</th><th>Bajo desempeño</th><th>Socioemocional / vulnerabilidad</th><th>NEE</th><th>Otros</th><th></th></tr></thead>
    <tbody>${s.filas.map(fila).join('')}</tbody></table></div>` : `<p class="vacio">Todavía no hay estudiantes. ${cal ? 'Usa «Buscar» o agrégalos a mano.' : 'Agrégalos a mano.'}</p>`}
   <div class="row">
    <label>Fecha del documento<input id="nom-fecha" type="date" value="${esc(s.fecha)}"></label>
    <label>Título del docente<input id="nom-titulo" value="${esc(s.titulo)}" placeholder="Lic., MSc., Ing."></label>
   </div>
   <p class="sample" style="margin:0"><b>Docente:</b> ${esc(D.perfil.nombre ? conTitulo(s.titulo, D.perfil.nombre) : '(pon tu nombre en Mi perfil)')} · <b>Año lectivo:</b> ${esc(anioLectivo(new Date(s.fecha + 'T12:00')))}</p>
   <div class="acciones">
    <button class="pri" id="nom-word" ${s.filas.length ? '' : 'disabled'}>Descargar Word</button>
    <button id="nom-imprimir" ${s.filas.length ? '' : 'disabled'}>Imprimir o guardar PDF</button>
    <button id="nom-ver" ${s.filas.length ? '' : 'disabled'}>Vista previa</button>
   </div>
  </div>
  <div id="cpp-vista"></div>
  </div>`;
}

function vNotas() {
  if (!modulo('calificaciones')) return vBloqueado('calificaciones');
  if (!D.cursos.length || !D.asignaturas.length) {
    app.innerHTML = avisoLicencia() + `<div class="panel"><h2>Calificaciones</h2><p>Para registrar notas necesitas al menos un curso con estudiantes y una asignatura. Créalos en <b>Cursos y estudiantes</b>.</p><button class="pri" data-tab="cursos" style="justify-self:start">Ir a Cursos y estudiantes</button></div>`;
    return;
  }
  if (!curso(U.nCurso)) U.nCurso = U.cursoId || D.cursos[0].id;
  if (!asignatura(U.nAsig)) U.nAsig = D.asignaturas.find(a => a.nombre === U.asig)?.id || D.asignaturas[0].id;
  if (!D.notas[U.nCurso]) {
    app.innerHTML = '<div class="cargando">Cargando calificaciones…</div>';
    cargarNotas(U.nCurso).then(() => U.tab === 'notas' && vNotas()).catch(() => {});
    return;
  }
  const c = U.nCurso, a = U.nAsig, t = U.nTri, ests = estDe(c), anual = t === 'A';
  const p = D.perfil, niv = nivelDe(c), F = formato();
  const sec = U.naSec || 1;
  const lado = `<div class="panel side">
   <h2>Calificaciones</h2>
   <div><b class="lbl">Curso / paralelo</b><div class="cursos">${D.cursos.map(x => `<button data-ncurso="${x.id}" aria-pressed="${x.id === c}">${esc(x.nombre)}</button>`).join('')}</div></div>
   <p class="sample">Básica Media, Básica Superior y Bachillerato. Nota del trimestre: formativa ${r2(pesoF() * 100)} % (primer y segundo parcial) y sumativa ${r2(100 - pesoF() * 100)} % (evaluaciones sumativas del período académico).</p>
   <label>Asignatura / módulo<select id="n-asig">${D.asignaturas.map(x => `<option value="${x.id}" ${x.id === a ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
   <div><b class="lbl">Trimestre</b><div class="cursos">${[1, 2, 3].map(n => `<button data-ntri="${n}" aria-pressed="${n === t}">${n}.º</button>`).join('')}<button data-ntri="A" aria-pressed="${anual}">Año y supletorio</button></div></div>
   <div class="herr">
    ${anual ? '' : `<details data-herr="insumo" ${herrAb('insumo', true)}><summary>${ico('mas1')}Nuevo insumo</summary><div class="herr-c"><form id="f-act" class="grid1">
    <div class="cursos secs">${[1, 2, 'S'].map(k => `<button type="button" data-nasec="${k}" aria-pressed="${String(sec) === String(k)}">${k === 'S' ? 'Sumativas del período' : SEC[k]}</button>`).join('')}</div>
    <input id="na-nombre" placeholder="${sec === 'S' ? 'Ej.: Proyecto interdisciplinar, Examen' : 'Ej.: Lección 1, Tarea 3, Taller'}" required>
    ${sec === 'S' ? `<div class="row chips"><button type="button" class="sm" data-nasug="Proyecto interdisciplinar">+ Proyecto interdisciplinar</button><button type="button" class="sm" data-nasug="Examen">+ Examen</button></div>` : ''}
    <div class="row"><input type="date" id="na-fecha" value="${iso(new Date())}" style="flex:1 1 150px"><button class="pri" style="flex:1 1 130px">Agregar columna</button></div>
   </form></div></details>`}
    ${panelMatriz()}
    <details data-herr="excel" ${herrAb('excel', !!U.pegar)}><summary>${ico('notas')}Excel: plantilla y pegar notas</summary><div class="herr-c">
     <button type="button" data-pegar="1" ${U.pegar ? 'aria-pressed="true"' : ''}>Pegar notas trimestrales desde mi Excel</button>
     ${anual ? '' : `    <button type="button" id="n-plantilla">Descargar plantilla de este trimestre</button>

    ${usaWord() ? '<button type="button" id="n-wordzip">Informes en Word de todo el curso (ZIP)</button>' : ''}
    <label class="subir">Subir plantilla con notas<input type="file" id="n-archivo" accept=".xlsx,.xls,.ods,.csv"></label>
    <p class="sample">La plantilla trae los estudiantes de ${esc(curso(c)?.nombre || '')} y los insumos de ${esc(asignatura(a)?.nombre || '')} (${t}.º trimestre). Llénala y súbela.</p>`}
    </div></details>
    ${anual ? '' : `<details data-herr="siee" ${herrAb('siee', false)}><summary>${ico('bajar')}Subir al SIEE</summary><div class="herr-c">
    <button type="button" class="pri" data-siee="tri">Copiar notas del ${t}.º trimestre para el SIEE</button>
    <p class="sample">Copia los promedios del trimestre y pégalos en el SIEE con el botón «ZauLink SIEE» de tu navegador: llena, guarda y acepta por ti. <a href="/siee" target="_blank" rel="noopener">Instalar el botón (una sola vez, en computadora)</a></p>
    </div></details>`}
    ${bloqueEntrega(c)}
   </div>
   <p class="sample">Nota mínima: <b>${f2(umbral())}</b> · Aviso automático: <b>${p.alerta_auto ? 'activado' : 'desactivado'}</b>. Puedes cambiarlo en Mi perfil.</p>
  </div>`;
  if (U.pegar) { app.innerHTML = avisoLicencia() + `<div class="notas">${lado}${panelPegar(c, a, ests)}</div>`; $('peg-txt')?.focus(); return; }
  if (anual) { app.innerHTML = avisoLicencia() + `<div class="notas">${lado}${vistaAnual(c, a, ests)}</div>`; return; }
  const acts = actsDe(c, a, t), grupos = [1, 2, 'S'].map(k => [k, acts.filter(x => secDe(x) === k)]).filter(([, v]) => v.length);
  const conF = niv === 'media' && grupos.some(([k]) => k !== 'S');
  const cab = x => `<th class="act${esRef(x) ? ' ref' : ''}"><span>${esc(x.nombre)}</span><small>${esc(fechaCorta(x.fecha))}</small><button class="sm x" data-delact="${x.id}" aria-label="Eliminar ${esc(x.nombre)}">${U.armado === 'act' + x.id ? '¿Borrar?' : '✕'}</button>${refModo() === 'insumo' && x.tipo !== 'sumativa' && !esRef(x) && !refDeInsumo(x) ? `<button class="sm refi" data-addrefi="${x.id}" title="Agregar el refuerzo de ${esc(x.nombre)}">+ Refuerzo</button>` : ''}</th>`;
  const celda = (x, e) => `<td class="cn"><input class="nota" data-act="${x.id}" data-est="${e.id}" inputmode="decimal" value="${f2(nota(c, x.id, e.id))}" aria-label="${esc(x.nombre)} de ${esc(e.nombre)}">${botonMejora(c, x, e.id)}</td>`;
  const pcol = k => k === 'S' ? 'ps' : 'pp' + k;
  const ptxt = k => k === 'S' ? (niv === 'media' ? `Prom. sumativa (${r2(100 - pesoF() * 100)} %)` : 'Prom. sumativas') : `${k === 1 ? '1.er' : '2.º'} parcial${acts.some(x => secDe(x) === k && esRef(x)) ? ' (final)' : ''}`;
  const fila1 = grupos.map(([k, v]) => `<th class="grp g${k}" colspan="${v.length + 1}">${esc(SEC[k])}${k !== 'S' && refModo() === 'parcial' && !v.some(x => esRef(x) && !baseDeRef(x)) ? ` <button class="sm refb" data-addref="${k}" title="Agregar la columna de refuerzo pedagógico a este parcial">+ Refuerzo pedagógico</button>` : ''}</th>`).join('') + (conF ? `<th class="grp gF" rowspan="2"><span>Formativa<br>(${r2(pesoF() * 100)} %)</span></th>` : '');
  const fila2 = grupos.map(([k, v]) => v.map(cab).join('') + `<th class="calc">${ptxt(k)}</th>`).join('');
  app.innerHTML = avisoLicencia() + `<div class="notas">
  ${lado}
  <div class="panel">
   <h2>${esc(asignatura(a)?.nombre || '')} · ${esc(curso(c)?.nombre || '')} · ${t}.º trimestre</h2>
   ${vistaNotasArchivo()}
   ${bloqueImportadas(c, a, t, ests, acts.length)}
   ${panelMejora()}
   ${leyendaGrupos(ests)}${acts.length ? `<div class="scroll cuadro"><table class="tnotas"><thead><tr><th class="fijo" rowspan="2">Estudiante</th>${fila1}<th class="calc" rowspan="2">Nota trimestre</th><th class="calc" rowspan="2">Escala</th><th rowspan="2"></th></tr><tr>${fila2}</tr></thead><tbody>
   ${ests.map(e => `<tr data-fila="${e.id}"><td class="fijo">${nombreG(e)}</td>${grupos.map(([k, v]) => v.map(x => celda(x, e)).join('') + `<td class="calc" data-${pcol(k)}="${e.id}"></td>`).join('')}${conF ? `<td class="calc" data-pf="${e.id}"></td>` : ''}<td class="calc fuerte" data-pt="${e.id}"></td><td class="calc letra" data-pl="${e.id}"></td><td><button class="sm" data-informe="${e.id}">Informe</button></td></tr>`).join('')}
   </tbody></table></div>
   <p class="sample">Escribe la nota y pasa a la siguiente con Enter. Se guarda sola. <b>Desde tu Excel:</b> copia la columna de notas (o varias columnas) y pégala en la casilla del primer estudiante; se reparte hacia abajo sola. Promedios truncados a dos decimales, sin redondeo. En rojo, los menores a ${f2(umbral())}.</p>
   <p class="sample">${refModo() === 'insumo' ? `<b>Refuerzo pedagógico por insumo</b>: con «+ Refuerzo» bajo una lección, tarea o taller se agrega su columna de refuerzo; esa nota se promedia con la del insumo${niv === 'media' ? ', hasta 7,00' : ''}. Llénala solo a quienes rindieron el refuerzo. (Se cambia en Mi perfil.)` : `<b>Refuerzo pedagógico</b> (Anexo 13): con «+ Refuerzo pedagógico» se agrega al parcial una columna más; la nota de refuerzo se promedia con las notas <b>menores a 7,00</b> del parcial${niv === 'media' ? ' (ese resultado llega hasta 7,00, marcado con ↓)' : ''} y luego con las demás notas del parcial. Llénala solo a quienes rindieron el refuerzo.`}<br>El botón <b>+</b> junto a la nota del examen registra la <b>mejora directa</b> (7,00 a 8,99, tope 9,00) o la <b>mejora con refuerzo pedagógico</b> (hasta 6,99, tope 7,00). El proyecto interdisciplinar no tiene mejora.</p>`
   : ests.some(e => notaImp(c, a, t, e.id) != null) ? '' : `<p class="vacio">Aún no hay insumos en este trimestre. Si ya tienes la nota final del trimestre en tu Excel, toca <b>Pegar notas trimestrales desde mi Excel</b>. Si no, agrega el primer insumo a la izquierda: elige <b>Primer parcial</b>, <b>Segundo parcial</b> o <b>Sumativas del período</b> y escribe su nombre (por ejemplo, «Lección 1»).</p>`}
  </div>
  <div class="panel riesgo" id="riesgo"></div>
  </div>`;
  const tr1 = app.querySelector('.tnotas thead tr'); if (tr1) tr1.closest('table').style.setProperty('--h1', tr1.getBoundingClientRect().height + 'px');
  ests.forEach(e => pintarFila(e.id));
  pintarRiesgo();
  if (U.mejAbierta) $('mej-nota')?.focus();
}

// Botón de mejora junto a cada nota (solo si corresponde según el instructivo)
function botonMejora(c, x, estId) {
  const n = nota(c, x.id, estId), mj = mejoraDe(c, x.id, estId);
  if (mj) return `<button class="mejb on" data-mej="${x.id}|${estId}" title="${esc(MEJ[mj.tipo]?.nombre || 'Mejora')}: ${f2(mj.m)}">↑ ${f2(notaEfectiva(n, mj))}</button>`;
  const tm = tipoMejora(x, n);
  return tm ? `<button class="mejb" data-mej="${x.id}|${estId}" title="Registrar ${esc(MEJ[tm].nombre.toLowerCase())}" aria-label="Registrar ${esc(MEJ[tm].nombre.toLowerCase())}">+</button>` : '';
}
function panelMejora() {
  if (!U.mejAbierta) return '';
  const [actId, estId] = U.mejAbierta.split('|'), c = U.nCurso, x = D.actividades.find(v => v.id === actId), e = estudiante(estId);
  if (!x || !e) { U.mejAbierta = null; return ''; }
  const n = nota(c, actId, estId), mj = mejoraDe(c, actId, estId), tipo = mj?.tipo || tipoMejora(x, n);
  if (n == null || !tipo) { U.mejAbierta = null; return ''; }
  const M = MEJ[tipo], u = usoMejoras(c, estId, x.asignatura_id, tipo, U.mejAbierta);
  const agotado = !mj && M.lim && (u.asig >= M.lim[0] || u.anio >= M.lim[1]);
  const regla = tipo === 'directa' ? 'Para notas de 7,00 a 8,99. La nueva nota es el promedio de ambas, con un máximo de 9,00.'
    : tipo === 'refuerzo' ? 'Para notas de 0,01 a 6,99, después del refuerzo pedagógico. La nueva nota es el promedio de ambas, con un máximo de 7,00.'
    : 'Según el Modelo Institucional de Evaluación Educativa (MIEE) de tu institución. La nueva nota es el promedio de ambas.';
  return `<div class="panel mejpanel" id="mejpanel">
   <h3>${esc(M.nombre)}</h3>
   <p style="margin:0"><b>${esc(e.nombre)}</b> · ${esc(x.nombre)} · nota original <b>${f2(n)}</b></p>
   <p class="sample" style="margin:0">${regla} Si la nota no sube, se mantiene la original.</p>
   ${M.lim ? `<p class="sample" style="margin:0">Oportunidades usadas: <b>${u.asig + (mj ? 1 : 0)} de ${M.lim[0]}</b> en ${esc(asignatura(x.asignatura_id)?.nombre || 'la asignatura')} · <b>${u.anio + (mj ? 1 : 0)} de ${M.lim[1]}</b> en el año lectivo.</p>` : ''}
   ${agotado ? `<p class="nota">Este estudiante ya usó ${u.asig >= M.lim[0] ? 'la' + (M.lim[0] > 1 ? 's' : '') + ' oportunidad' + (M.lim[0] > 1 ? 'es' : '') + ' de esta asignatura' : 'las ' + M.lim[1] + ' oportunidades del año'} para la ${esc(M.nombre.toLowerCase())}.</p>` : `
   <div class="row"><label style="flex:1 1 160px">Nota de la mejora<input id="mej-nota" inputmode="decimal" value="${mj ? f2(mj.m) : ''}" placeholder="0,00 a 10,00"></label>
    <div style="flex:1 1 160px"><b class="lbl">Nota final del insumo</b><div class="mejres" id="mej-res">${f2(notaEfectiva(n, mj))}</div></div></div>`}
   <div class="row">${agotado ? '' : `<button class="pri" id="mej-guardar" data-tipo="${tipo}">Guardar mejora</button>`}${mj ? '<button id="mej-quitar">Quitar mejora</button>' : ''}<button id="mej-cerrar">Cerrar</button></div>
  </div>`;
}
async function guardarMejora(quitar) {
  const [actId, estId] = U.mejAbierta.split('|'), c = U.nCurso, n = nota(c, actId, estId), x = D.actividades.find(v => v.id === actId);
  const k = actId + '|' + estId, tipo = mejoraDe(c, actId, estId)?.tipo || tipoMejora(x, n);
  let m = null;
  if (!quitar) {
    m = Number(String($('mej-nota')?.value || '').trim().replace(',', '.'));
    if (!$('mej-nota')?.value.trim() || !isFinite(m) || m < 0 || m > 10) { toast('Escribe la nota de la mejora (de 0 a 10)'); $('mej-nota')?.focus(); return; }
    m = r2(m);
  }
  try { await q(sb.from('calificaciones').update({ mejora: m, mejora_tipo: quitar ? null : tipo }).eq('actividad_id', actId).eq('estudiante_id', estId)); }
  catch (err) { toast(/mejora/i.test(String(err?.message)) ? 'Falta actualizar la base de datos: ejecuta supabase/12_instructivo_2026.sql en Supabase.' : errorTxt(err)); return; }
  if (quitar) D.mej[c].delete(k); else D.mej[c].set(k, { m, tipo });
  U.mejAbierta = null; toast(quitar ? 'Mejora quitada' : '✓ Mejora guardada'); vNotas();
  programarAlerta(estId, U.nAsig, U.nTri);
}

// Vista del año: promedio de los tres trimestres, supletorio, nota final y estado
function vistaAnual(c, a, ests) {
  const niv = nivelDe(c), F = formato();
  const filas = ests.map(e => ({ e, ts: [1, 2, 3].map(t => promTri(c, a, t, e.id)?.p ?? null), r: finalAsig(c, a, e.id) }));
  const cuenta = k => filas.filter(f => f.r?.estado === k).length;
  const celdaT = v => `<td class="calc ${v != null && v < umbral() ? 'bajo' : ''}">${v == null ? '—' : f2(v)}</td>`;
  return `<div class="panel">
   <h2>${esc(asignatura(a)?.nombre || '')} · ${esc(curso(c)?.nombre || '')} · año lectivo</h2>
   <p class="sample" style="margin:0">Promedio final: promedio simple de los tres trimestres, truncado a dos decimales. Con un promedio final de 4,01 a 6,99 el estudiante rinde la <b>evaluación supletoria</b>; si obtiene 7,00 o más, su nota final se registra como 7,00.</p>
   ${filas.some(f => f.r) ? `<p style="margin:0">Aprueban: <b>${cuenta('aprobado')}</b>${niv === 'media' ? ` · Rinden supletorio: <b>${cuenta('supletorio')}</b>` : ''} · No alcanzan: <b>${cuenta('noaprueba')}</b>${cuenta('curso') ? ` · Año en curso: <b>${cuenta('curso')}</b>` : ''}</p>` : ''}
   ${leyendaGrupos(ests)}<div class="scroll cuadro"><table class="tnotas"><thead><tr><th class="fijo">Estudiante</th><th class="calc">1.er trim.</th><th class="calc">2.º trim.</th><th class="calc">3.er trim.</th><th class="calc">Promedio final</th>${niv === 'media' ? '<th class="calc">Supletorio</th>' : ''}<th class="calc">Nota final</th><th class="calc">Escala</th><th>Estado</th><th></th></tr></thead><tbody>
   ${filas.map(({ e, ts, r }) => `<tr><td class="fijo">${nombreG(e)}</td>${ts.map(celdaT).join('')}${celdaT(r?.an)}
    ${niv === 'media' ? `<td class="cn">${r?.puedeSup ? `<input class="nota sup" data-sup="${e.id}" inputmode="decimal" value="${f2(r.sup)}" aria-label="Supletorio de ${esc(e.nombre)}">` : '<span class="sample">—</span>'}</td>` : ''}
    ${celdaT(r?.fin)}<td class="calc letra">${r ? esc(cualitativa(r.fin, F)?.sigla || '') : ''}</td>
    <td>${r ? `<span class="estado ${r.estado === 'aprobado' ? 'si' : r.estado === 'curso' ? '' : 'no'}">${ESTADO[r.estado]}</span>` : '—'}</td>
    <td><button class="sm" data-informe="${e.id}">Informe</button></td></tr>`).join('')}
   </tbody></table></div>
   <p><button class="sm" data-siee="sup">Copiar supletorios para el SIEE</button> <a class="sample" href="/siee" target="_blank" rel="noopener">¿Cómo se usa?</a></p>
   <p class="sample">«Año en curso»: aún faltan notas de algún trimestre. El supletorio solo se habilita cuando el promedio final está entre 4,01 y 6,99.</p>
  </div>`;
}
async function guardarSupletorio(el) {
  const c = U.nCurso, a = U.nAsig, estId = el.dataset.sup, txt = el.value.trim().replace(',', '.'), antes = supDe(c, a, estId);
  try {
    if (!txt) { if (antes == null) return; await q(sb.from('supletorios').delete().eq('estudiante_id', estId).eq('asignatura_id', a)); D.sup[c].delete(a + '|' + estId); }
    else {
      const v = Number(txt);
      if (!isFinite(v) || v < 0 || v > 10) { toast('La nota debe estar entre 0 y 10'); el.value = f2(antes); return; }
      await q(sb.from('supletorios').upsert({ estudiante_id: estId, asignatura_id: a, nota: r2(v) }, { onConflict: 'estudiante_id,asignatura_id' }));
      D.sup[c].set(a + '|' + estId, r2(v));
    }
  } catch (err) { toast(/supletorio/i.test(String(err?.message)) ? 'Falta actualizar la base de datos: ejecuta supabase/12_instructivo_2026.sql en Supabase.' : errorTxt(err)); el.value = f2(antes); return; }
  vNotas();
}
// ---------- NOTAS TRIMESTRALES DESDE EL EXCEL DEL DOCENTE ----------
function bloqueImportadas(c, a, t, ests, hayActs) {
  const n = ests.filter(e => notaImp(c, a, t, e.id) != null).length;
  if (!n) return '';
  return `<div class="impx">
   <h3>Notas del ${t}.º trimestre traídas de tu Excel</h3>
   <p class="sample" style="margin:0">${n} de ${ests.length} estudiantes tienen esta nota. ${hayActs ? '<b>Reemplaza al cálculo por insumos</b> de la tabla de abajo. ' : ''}Puedes corregir o completar una nota aquí; se guarda sola.</p>
   <div class="scroll"><table class="tnotas"><thead><tr><th class="fijo">Estudiante</th><th class="calc">Nota del trimestre</th><th class="calc">Escala</th></tr></thead><tbody>
   ${ests.map(e => { const v = notaImp(c, a, t, e.id); return `<tr><td class="fijo">${esc(e.nombre)}</td><td class="cn"><input class="nota nimp" data-imp="${e.id}" inputmode="decimal" value="${f2(v)}" aria-label="Nota del trimestre de ${esc(e.nombre)}"></td><td class="calc letra">${v == null ? '' : esc(cualitativa(v, formato())?.sigla || '')}</td></tr>`; }).join('')}
   </tbody></table></div>
   <p><button class="sm" data-quitarimp="1">${U.armado === 'imp' ? '¿Seguro? Toca otra vez para quitar' : 'Quitar las notas traídas de Excel de este trimestre'}</button></p>
  </div>`;
}
// Lee lo pegado (o el archivo) y adivina la columna de nombres y las de notas
function analizarPegado(filas) {
  filas = filas.map(r => r.map(x => String(x ?? '').trim())).filter(r => r.some(Boolean));
  if (!filas.length) return null;
  const ncol = Math.max(...filas.map(r => r.length));
  const num = v => /^\d{1,2}([.,]\d+)?$/.test(v) && Number(v.replace(',', '.')) <= 10;
  const letras = v => /[a-záéíóúñ]{3,}/i.test(v);
  const col = j => filas.map(r => r[j] || '');
  const nombres = [], notas = [];
  for (let j = 0; j < ncol; j++) {
    const v = col(j), conLetras = v.filter(letras).length, conNum = v.filter(num).length;
    const consecutivo = v.filter(num).every((x, i, arr) => i === 0 || Number(x) === Number(arr[i - 1]) + 1) && v.filter(num).length > 2 && v.filter(num).every(x => /^\d+$/.test(x));
    if (conLetras >= Math.max(1, v.length * 0.6)) nombres.push(j);
    else if (!consecutivo && conNum >= Math.max(1, (v.length - 1) * 0.5)) notas.push(j);
  }
  if (!nombres.length || !notas.length) return { error: 'No encuentro una columna con los nombres y otra con las notas. Copia desde tu Excel al menos dos columnas: apellidos y nombres, y la nota del trimestre.' };
  const cab = !notas.some(j => num(filas[0][j] || '')) ? filas[0] : null;
  const datos = (cab ? filas.slice(1) : filas).map(r => ({ nombre: nombres.map(j => r[j] || '').join(' ').trim(), vals: notas.map(j => r[j] || '') })).filter(r => r.nombre);
  const titulo = j => cab ? cab[j] : '';
  const adivina = (j, i) => { const h = norm(titulo(j)); return /3|terc/.test(h) ? 3 : /2|segund/.test(h) ? 2 : /1|primer/.test(h) ? 1 : notas.length === 1 ? (typeof U.nTri === 'number' ? U.nTri : 1) : i < 3 ? i + 1 : 0; };
  return { notas, titulos: notas.map(titulo), datos, mapa: notas.map(adivina) };
}
function emparejarEst(ests, nombre) {
  const lim = x => norm(x).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const k = lim(nombre); if (!k) return null;
  const exacto = ests.filter(e => lim(e.nombre) === k); if (exacto.length === 1) return exacto[0];
  const tk = k.split(' ');
  const parcial = ests.filter(e => { const te = lim(e.nombre).split(' '); if (te.length < 3 && tk.length < 3) return false;
    const [cor, lar] = te.length <= tk.length ? [te, new Set(tk)] : [tk, new Set(te)]; return cor.every(w => lar.has(w)); });
  return parcial.length === 1 ? parcial[0] : null;
}
function panelPegar(c, a, ests) {
  const R = U.pegData;
  let vista = '';
  if (R?.error) vista = `<p class="nota">${esc(R.error)}</p>`;
  else if (R) {
    const usados = new Set();
    const filas = R.datos.map(d => { const e = emparejarEst(ests, d.nombre); const ok = e && !usados.has(e.id); if (ok) usados.add(e.id); return { ...d, e: ok ? e : null }; });
    const faltan = ests.filter(e => !usados.has(e.id));
    const val = v => { const n = Number(String(v).replace(',', '.')); return String(v).trim() && isFinite(n) && n >= 0 && n <= 10 ? r2(n) : null; };
    const cuenta = filas.filter(f => f.e).reduce((s, f) => s + R.mapa.filter((m, i) => m && val(f.vals[i]) != null).length, 0);
    U.pegFilas = filas;
    vista = `<div class="row" style="gap:10px">${R.notas.map((_, i) => `<label style="flex:1 1 160px">Columna «${esc(R.titulos[i] || 'nota ' + (i + 1))}» es del<select data-pegmapa="${i}"><option value="0">No usar</option>${[1, 2, 3].map(n => `<option value="${n}" ${R.mapa[i] === n ? 'selected' : ''}>${n}.º trimestre</option>`).join('')}</select></label>`).join('')}</div>
     <p style="margin:6px 0">Emparejados: <b>${filas.filter(f => f.e).length}</b> de ${filas.length} filas de tu Excel · Notas que se guardarán: <b>${cuenta}</b></p>
     <div class="scroll cuadro"><table class="tnotas"><thead><tr><th class="fijo">En tu Excel</th><th>En ZauLink</th>${R.notas.map((_, i) => `<th class="calc">${R.mapa[i] ? R.mapa[i] + '.º trim.' : '—'}</th>`).join('')}</tr></thead><tbody>
     ${filas.map(f => `<tr><td class="fijo">${esc(f.nombre)}</td><td>${f.e ? esc(f.e.nombre) : '<span class="estado no">Sin pareja</span>'}</td>${f.vals.map((v, i) => `<td class="calc ${R.mapa[i] && val(v) == null && String(v).trim() ? 'bajo' : ''}">${val(v) == null ? esc(v) : f2(val(v))}</td>`).join('')}</tr>`).join('')}
     </tbody></table></div>
     ${faltan.length ? `<p class="sample">Estudiantes de ZauLink que no están en lo pegado (${faltan.length}): ${faltan.map(e => esc(e.nombre)).join(', ')}.</p>` : ''}
     <p class="sample">Las filas «Sin pareja» no se guardan: revisa que el nombre esté escrito igual en ZauLink. Las notas guardadas reemplazan al cálculo por insumos de ese trimestre.</p>
     <div class="row"><button class="pri" id="peg-guardar" ${cuenta ? '' : 'disabled'}>Guardar ${cuenta} notas</button><button data-pegar="0">Cancelar</button></div>`;
  }
  return `<div class="panel">
   <h2>Pegar notas trimestrales · ${esc(asignatura(a)?.nombre || '')} · ${esc(curso(c)?.nombre || '')}</h2>
   <p style="margin:0">En tu Excel selecciona las columnas de <b>apellidos y nombres</b> y de la <b>nota del trimestre</b> (puedes incluir los tres trimestres), cópialas con <b>Ctrl + C</b> y pégalas aquí con <b>Ctrl + V</b>.</p>
   <textarea id="peg-txt" rows="5" placeholder="Pega aquí desde tu Excel">${esc(U.pegTxt || '')}</textarea>
   <label class="subir">O sube tu archivo de Excel<input type="file" id="peg-archivo" accept=".xlsx,.xls,.ods,.csv"></label>
   ${vista}
   ${R ? '' : '<div class="row"><button data-pegar="0">Cancelar</button></div>'}
  </div>`;
}
async function guardarPegado() {
  const R = U.pegData, c = U.nCurso, a = U.nAsig;
  const val = v => { const n = Number(String(v).replace(',', '.')); return String(v).trim() && isFinite(n) && n >= 0 && n <= 10 ? r2(n) : null; };
  const filas = [];
  (U.pegFilas || []).filter(f => f.e).forEach(f => R.mapa.forEach((t, i) => { const v = val(f.vals[i]); if (t && v != null) filas.push({ estudiante_id: f.e.id, asignatura_id: a, trimestre: t, nota: v }); }));
  if (!filas.length) return;
  try { for (let i = 0; i < filas.length; i += 200) await q(sb.from('notas_trimestre').upsert(filas.slice(i, i + 200), { onConflict: 'estudiante_id,asignatura_id,trimestre' })); }
  catch (err) { toast(/notas_trimestre/i.test(String(err?.message)) ? 'Falta actualizar la base de datos: ejecuta supabase/13_notas_trimestre.sql en Supabase.' : errorTxt(err)); return; }
  filas.forEach(f => D.ntri[c].set(a + '|' + f.trimestre + '|' + f.estudiante_id, f.nota));
  const ts = [...new Set(filas.map(f => f.trimestre))].sort();
  U.pegar = false; U.pegData = null; U.pegTxt = ''; U.nTri = ts[0];
  toast(`✓ Guardadas ${filas.length} notas (${ts.map(t => t + '.º').join(', ')} trimestre)`);
  vNotas(); // los avisos a representantes se envían desde «Estudiantes en riesgo» (no automáticos al pegar)
}
async function guardarImportada(el) {
  const c = U.nCurso, a = U.nAsig, t = U.nTri, estId = el.dataset.imp, txt = el.value.trim().replace(',', '.'), k = a + '|' + t + '|' + estId, antes = D.ntri[c]?.get(k) ?? null;
  try {
    if (!txt) { if (antes == null) return; await q(sb.from('notas_trimestre').delete().eq('estudiante_id', estId).eq('asignatura_id', a).eq('trimestre', t)); D.ntri[c].delete(k); }
    else { const v = Number(txt); if (!isFinite(v) || v < 0 || v > 10) { toast('La nota debe estar entre 0 y 10'); el.value = f2(antes); return; }
      await q(sb.from('notas_trimestre').upsert({ estudiante_id: estId, asignatura_id: a, trimestre: t, nota: r2(v) }, { onConflict: 'estudiante_id,asignatura_id,trimestre' })); D.ntri[c].set(k, r2(v)); }
  } catch (err) { toast(/notas_trimestre/i.test(String(err?.message)) ? 'Falta actualizar la base de datos: ejecuta supabase/13_notas_trimestre.sql en Supabase.' : errorTxt(err)); el.value = f2(antes); return; }
  const fila = el.closest('tr'); const l = fila?.querySelector('.letra'); const v = D.ntri[c].get(k);
  if (l) l.textContent = v == null ? '' : cualitativa(v, formato())?.sigla || '';
  el.value = f2(v); pintarFila(estId); pintarRiesgo();
}

// ---------- SIEE del Ministerio: código con las notas para el botón de autollenado ----------
async function copiarSIEE(modo) {
  const c = U.nCurso, a = U.nAsig, t = U.nTri;
  const e = estDe(c).map(x => {
    const v = modo === 'sup' ? finalAsig(c, a, x.id)?.sup : promTri(c, a, t, x.id)?.p;
    return v == null ? null : { n: x.nombre, v: r2(v).toFixed(2) };
  }).filter(Boolean);
  if (!e.length) { toast(modo === 'sup' ? 'No hay notas de supletorio para copiar' : 'Este trimestre aún no tiene notas'); return; }
  const json = JSON.stringify({ t: modo === 'sup' ? 0 : t, s: modo, a: asignatura(a)?.nombre || '', c: curso(c)?.nombre || '', e });
  const cod = 'ZAULINK-SIEE:' + btoa(unescape(encodeURIComponent(json)));
  try { await navigator.clipboard.writeText(cod); toast(`✓ Copiadas ${e.length} notas. Abre el SIEE y toca «ZauLink SIEE».`); }
  catch { window.prompt('Copia este código (Ctrl + C) y pégalo en el SIEE:', cod); }
}

// Inserta insumos; si la base aún no tiene la columna «parcial», los guarda sin ella
async function insertarActs(filas) {
  try { return await q(sb.from('actividades').insert(filas).select()); }
  catch (err) {
    if (!/parcial|refuerzo/i.test(String(err?.message))) throw err;
    toast('Para separar el primer y segundo parcial, ejecuta supabase/12_instructivo_2026.sql en Supabase.');
    return await q(sb.from('actividades').insert(filas.map(({ parcial, refuerzo, refuerzo_de, ...r }) => r)).select());
  }
}

// ---------- NOTAS DESDE EXCEL ----------
const limpiaNombreArchivo = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim();
// Portabilidad: el docente descarga su nómina completa (incluye contactos y grupo de atención)
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-nomxls]'); if (!b) return;
  const c = curso(b.dataset.nomxls); if (!c) return;
  b.disabled = true;
  try {
    await cargarXLSX();
    const filas = estDe(c.id).map((e, i) => ({ 'N.º': i + 1, Estudiante: e.nombre, Representante: e.representante || '', Correo: e.correo || '', 'Teléfono': e.telefono || '', 'Grupo de atención': grupoDe(e)?.n || '' }));
    const ws = XLSX.utils.json_to_sheet(filas); ws['!cols'] = [{ wch: 5 }, { wch: 38 }, { wch: 32 }, { wch: 30 }, { wch: 14 }, { wch: 24 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Nómina');
    await guardarExcel(limpiaNombreArchivo(`Nómina ${c.nombre}`) + '.xlsx', wb);
  } catch (e) { toast(errorTxt(e)); } finally { b.disabled = false; }
});
// ---------- MATRIZ INSTITUCIONAL DE NOTAS (U.E. Sucre) ----------
// Se usa la matriz de la institución solo como formato: ZauLink escribe en sus casilleros las notas y los
// promedios ya calculados según el Instructivo (las hojas de trimestre, informes y resumen final no llevan
// fórmulas de notas). El resto de hojas, el formato y las macros quedan como el original.
const MATRIZ_SUCRE = '/formatos/sucre-matriz-notas.xlsm';
const MZ_CAMPOS = [['D5', 'Nivel / subnivel', 'Bachillerato General Unificado'], ['D7', 'Área', ''], ['D8', 'Director/a de área', ''], ['D12', 'Figura profesional', ''], ['D14', 'Docente tutor/a', ''], ['D16', 'Vicerrector/a', '']];
const escalaDA = v => v == null ? '' : v <= 4 ? 'NA' : v < 7 ? 'PA' : v < 9 ? 'AA' : 'DA';
const colNum = s => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const colLet = n => (n > 26 ? colLet(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);
// Escribe valores en una hoja (XML): número, texto o vacío. Conserva el estilo de cada celda.
function mzEscribir(xml, valores) {
  const pend = new Map(valores);
  const celda = (ref, attrs, v) => {
    attrs = attrs.replace(/\s(t|cm|vm)="[^"]*"/g, '');
    if (v == null || v === '') return `<c r="${ref}"${attrs}/>`;
    if (typeof v === 'number') return `<c r="${ref}"${attrs}><v>${Math.round(v * 100) / 100}</v></c>`;
    return `<c r="${ref}"${attrs} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  };
  xml = xml.replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g, (m, ref, attrs) => { if (!pend.has(ref)) return m; const v = pend.get(ref); pend.delete(ref); return celda(ref, attrs, v); });
  // Celdas que no existían en la plantilla: se insertan en su fila, en orden
  for (const [ref, v] of pend) {
    if (v == null || v === '') continue;
    const [, cl, rs] = ref.match(/([A-Z]+)(\d+)/), r = Number(rs), nueva = celda(ref, '', v);
    const reFila = new RegExp(`<row r="${r}"([^>]*?)(?:/>|>([\\s\\S]*?)</row>)`);
    if (reFila.test(xml)) xml = xml.replace(reFila, (m, at, cuerpo = '') => {
      const partes = cuerpo.match(/<c r="[A-Z]+\d+"[\s\S]*?(?:\/>|<\/c>)/g) || [];
      const i = partes.findIndex(p => colNum(p.match(/r="([A-Z]+)/)[1]) > colNum(cl));
      if (i < 0) partes.push(nueva); else partes.splice(i, 0, nueva);
      return `<row r="${r}"${at}>${partes.join('')}</row>`;
    });
    else xml = xml.replace(/<sheetData>([\s\S]*?)<\/sheetData>|<sheetData\/>/, (m, filas = '') => {
      const lista = filas.match(/<row [\s\S]*?(?:<\/row>|\/>)/g) || [];
      const i = lista.findIndex(f => Number(f.match(/r="(\d+)"/)[1]) > r), nf = `<row r="${r}">${nueva}</row>`;
      if (i < 0) lista.push(nf); else lista.splice(i, 0, nf);
      return `<sheetData>${lista.join('')}</sheetData>`;
    });
  }
  return xml;
}
function mzHojas(zip) {
  const wb = zip.file('xl/workbook.xml').asText(), rels = zip.file('xl/_rels/workbook.xml.rels').asText(), out = {};
  for (const m of wb.matchAll(/<sheet [^>]*?name="([^"]+)"[^>]*?r:id="(rId\d+)"/g)) {
    const t = rels.match(new RegExp(`<Relationship [^>]*?Id="${m[2]}"[^>]*?Target="([^"]+)"`)) || rels.match(new RegExp(`<Relationship [^>]*?Target="([^"]+)"[^>]*?Id="${m[2]}"`));
    if (t) out[m[1]] = 'xl/' + t[1].replace(/^\/?xl\//, '');
  }
  return out;
}
// Valores de una hoja de trimestre para un estudiante (fila r), con el cálculo de ZauLink
function mzTrimestre(c, a, t, e, r, v, avisos) {
  const acts = actsDe(c, a, t), res = promTri(c, a, t, e.id);
  const base = k => acts.filter(x => secDe(x) === k && !esRef(x));
  const refP = k => acts.find(x => secDe(x) === k && esRef(x) && !baseDeRef(x));
  const n = x => { const y = nota(c, x.id, e.id); return y == null ? null : Number(y); };
  const r2v = arr => { const ok = arr.filter(y => y != null); return ok.length ? r2(prom(ok)) : null; };
  if (!res) return;
  if (res.imp) { v.set(`AG${r}`, res.p); v.set(`AH${r}`, escalaDA(res.p)); return; }
  [[1, 'C', 'H', 'I', 'J', res.P1], [2, 'K', 'P', 'Q', 'R', res.P2]].forEach(([k, c0, cH, cI, cJ, Pk]) => {
    const b = base(k), ini = colNum(c0);
    if (b.length > 5) avisos.add(`${t}.º trimestre, parcial ${k}: tiene ${b.length} aportes y la matriz solo tiene 5 casilleros (van los 5 primeros; el promedio sí incluye todos).`);
    b.slice(0, 5).forEach((x, i) => v.set(`${colLet(ini + i)}${r}`, n(x)));
    v.set(`${cH}${r}`, r2v(b.map(n))); const rf = refP(k); v.set(`${cI}${r}`, rf ? n(rf) : null); v.set(`${cJ}${r}`, Pk);
  });
  v.set(`S${r}`, res.F); v.set(`T${r}`, res.F == null ? null : r2(res.F * pesoF()));
  const sum = base('S'), proy = sum.filter(esProyecto), otros = sum.filter(x => !esProyecto(x));
  if (proy.length > 2) avisos.add(`${t}.º trimestre: hay ${proy.length} notas de proyecto y la matriz tiene 2 casilleros.`);
  if (otros.length > 1) avisos.add(`${t}.º trimestre: hay ${otros.length} evaluaciones sumativas además del proyecto; en «Examen» va la primera (el promedio sí incluye todas).`);
  proy.slice(0, 2).forEach((x, i) => v.set(`${['U', 'V'][i]}${r}`, n(x)));
  v.set(`X${r}`, r2v(proy.map(n)));
  const ex = otros[0];
  if (ex) {
    v.set(`Y${r}`, n(ex));
    const mj = mejoraDe(c, ex.id, e.id);
    if (mj?.tipo === 'directa') v.set(`AA${r}`, mj.m); else if (mj?.tipo === 'refuerzo') v.set(`AC${r}`, mj.m);
    v.set(`AD${r}`, notaE(c, ex, e.id));
  }
  v.set(`Z${r}`, r2v(sum.map(n)));
  v.set(`AE${r}`, res.S); v.set(`AF${r}`, res.S == null ? null : r2(res.S * (1 - pesoF())));
  v.set(`AG${r}`, res.p); v.set(`AH${r}`, escalaDA(res.p));
}
// Asistencia en la matriz: lee el calendario de la hoja (mes en la fila 16, día en la fila 19) y escribe
// por estudiante (filas 20 a 69) el código del día: horas asistidas (1 o 2), 0 = falta, J = justificada.
const MESES_MZ = { ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12 };
function mzTextos(zip) {
  const f = zip.file('xl/sharedStrings.xml'); if (!f) return [];
  return (f.asText().match(/<si>[\s\S]*?<\/si>/g) || []).map(si => (si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''));
}
function mzCalendario(xml, sst) {
  const valor = (row, col) => { const m = xml.match(new RegExp(`<c r="${col}${row}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`)); if (!m || !m[2]) return null;
    const v = (m[2].match(/<v>([\s\S]*?)<\/v>/) || [])[1]; if (v == null) return (m[2].match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] ?? null;
    return / t="s"/.test(m[1]) ? sst[Number(v)] : v; };
  const mesDeCol = {};
  const fila16 = [...xml.matchAll(/<c r="([A-Z]+)16"/g)].map(m => m[1]);
  const merges = Object.fromEntries([...xml.matchAll(/<mergeCell ref="([A-Z]+)16:([A-Z]+)16"\/>/g)].map(m => [m[1], m[2]]));
  for (const col of fila16) {
    const mes = MESES_MZ[norm(String(valor(16, col) || '')).toUpperCase().trim()]; if (!mes) continue;
    const fin = merges[col] || col; for (let k = colNum(col); k <= colNum(fin); k++) mesDeCol[colLet(k)] = mes;
  }
  const [y1, y2] = anioLectivo().split('-').map(Number), out = {};
  for (const [col, mes] of Object.entries(mesDeCol)) {
    const d = parseInt(valor(19, col), 10); if (!d) continue;
    out[`${mes >= 8 ? y1 : y2}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = col;
  }
  return out;
}
function mzAsistencia(xml, sst, c, a, L, avisos) {
  if (!D.asisOk) return xml;
  const cal = mzCalendario(xml, sst); if (!Object.keys(cal).length) return xml;
  const ses = D.asSes.filter(s => s.curso_id === c && s.asignatura_id === a), porDia = {};
  ses.forEach(s => (porDia[s.fecha] ||= []).push(s));
  const v = new Map(); let fuera = 0, mas2 = false;
  for (const [fecha, lista] of Object.entries(porDia)) {
    const col = cal[fecha]; if (!col) { fuera++; continue; }
    const horas = lista.reduce((t, s) => t + (s.horas || 1), 0), ids = new Set(lista.map(s => s.id));
    if (horas > 2) mas2 = true;
    L.forEach((e, i) => {
      const regs = D.asis.filter(r => ids.has(r.sesion_id) && r.estudiante_id === e.id);
      let cod;
      if (regs.some(r => r.estado === 'J')) cod = 'J';
      else { const falta = regs.reduce((t, r) => t + horasFalta(r, lista.find(s => s.id === r.sesion_id)), 0); cod = Math.min(2, Math.max(0, horas - falta)); }
      v.set(`${col}${20 + i}`, cod);
    });
  }
  if (fuera) avisos.add(`Asistencia: ${fuera} día${fuera > 1 ? 's' : ''} con lista en ZauLink no ${fuera > 1 ? 'están' : 'está'} en el calendario de la matriz (feriados o fines de semana); no se ${fuera > 1 ? 'pasaron' : 'pasó'}.`);
  if (mas2) avisos.add('Asistencia: hay días con más de 2 horas de clase; la matriz solo admite 1 o 2 por día, así que se registró 2.');
  return v.size ? mzEscribir(xml, v) : xml;
}
async function descargarMatrizSucre(c, a) {
  const ests = estDe(c), cu = curso(c), as = asignatura(a); if (!cu || !as) return;
  await cargarWordLibs(); await cargarNotas(c); await cargarAsis();
  const r = await fetch(MATRIZ_SUCRE, { cache: 'no-cache' }); if (!r.ok) throw new Error('No se pudo cargar la matriz. Revisa tu internet.');
  const zip = new PizZip(await r.arrayBuffer()), H = mzHojas(zip), avisos = new Set();
  const hoja = (nombre, valores) => { const p = H[nombre]; if (p && zip.file(p)) zip.file(p, mzEscribir(zip.file(p).asText(), valores)); };
  if (ests.length > 50) avisos.add(`El curso tiene ${ests.length} estudiantes y la matriz tiene 50 filas: van los 50 primeros.`);
  const L = ests.slice(0, 50), extra = JSON.parse(lsGet('mz_' + c, '{}') || '{}');
  // Datos
  const dat = new Map([['D6', jornadaDoc().charAt(0) + jornadaDoc().slice(1).toLowerCase()], ['D9', as.nombre], ['D10', D.perfil.nombre || ''], ['D11', cu.nombre]]);
  MZ_CAMPOS.forEach(([ref, , def]) => dat.set(ref, extra[ref] ?? def));
  hoja('Datos', dat);
  // Nómina (50 filas: 6 a 55)
  const nom = new Map();
  for (let i = 0; i < 50; i++) { const e = L[i]; nom.set(`C${6 + i}`, e ? e.nombre : null); nom.set(`D${6 + i}`, e?.correo || null); nom.set(`E${6 + i}`, e?.telefono || null); }
  hoja('Nómina', nom);
  // Trimestres
  const NOM_T = { 1: 'PrimerTrimestre', 2: 'SegundoTrimestre', 3: 'TercerTrimestre' }, INF_T = { 1: 'InformeT1', 2: 'InformeT2', 3: 'InformeT3' };
  for (const t of [1, 2, 3]) {
    const v = new Map(), acts = actsDe(c, a, t);
    [[1, 'C'], [2, 'K']].forEach(([k, c0]) => acts.filter(x => secDe(x) === k && !esRef(x)).slice(0, 5).forEach((x, i) => v.set(`${colLet(colNum(c0) + i)}8`, x.nombre)));
    L.forEach((e, i) => mzTrimestre(c, a, t, e, 9 + i, v, avisos));
    hoja(NOM_T[t], v);
    // Informe del trimestre: estudiantes con promedio menor a 7, en filas seguidas (18 a 35)
    const bajos = L.map(e => [e, promTri(c, a, t, e.id)?.p]).filter(([, p]) => p != null && p < 7);
    const paso = 1, cap = Math.floor((35 - 18) / paso) + 1, vi = new Map();
    for (let i = 0; i <= 17; i++) { vi.set(`A${18 + i}`, null); vi.set(`B${18 + i}`, null); }
    bajos.slice(0, cap).forEach(([e, p], i) => { vi.set(`A${18 + i * paso}`, e.nombre); vi.set(`B${18 + i * paso}`, p); });
    if (bajos.length > cap) avisos.add(`Informe del ${t}.º trimestre: hay ${bajos.length} estudiantes con nota menor a 7 y el formato tiene espacio para ${cap}.`);
    hoja(INF_T[t], vi);
  }
  // Resumen final (filas 10 a 59) e informe final
  const rf = new Map(), EST = { aprobado: 'APROBADO', supletorio: 'SUPLETORIO', noaprueba: 'NO APRUEBA', curso: '' }, bajosF = [];
  L.forEach((e, i) => {
    const fila = 10 + i, fa = finalAsig(c, a, e.id);
    [1, 2, 3].forEach((t, k) => rf.set(`${'CDE'[k]}${fila}`, promTri(c, a, t, e.id)?.p ?? null));
    rf.set(`F${fila}`, fa?.an ?? null); rf.set(`G${fila}`, fa?.sup ?? null); rf.set(`H${fila}`, fa?.fin ?? null);
    rf.set(`I${fila}`, fa ? EST[fa.estado] : null); rf.set(`J${fila}`, fa ? escalaDA(fa.fin) : null);
    if (fa?.fin != null && fa.nt === 3 && fa.fin < 7) bajosF.push([e, fa.fin]);
  });
  hoja('ResumenFinal', rf);
  const vf = new Map(); for (let i = 0; i <= 17; i++) { vf.set(`A${18 + i}`, null); vf.set(`B${18 + i}`, null); }
  bajosF.slice(0, 18).forEach(([e, p], i) => { vf.set(`A${18 + i}`, e.nombre); vf.set(`B${18 + i}`, p); });
  if (bajosF.length > 18) avisos.add(`Informe final: hay ${bajosF.length} estudiantes con nota final menor a 7 y el formato tiene espacio para 18.`);
  hoja('InformeFinal', vf);
  // Asistencia (con las listas tomadas en ZauLink)
  if (H.Asistencia && zip.file(H.Asistencia)) zip.file(H.Asistencia, mzAsistencia(zip.file(H.Asistencia).asText(), mzTextos(zip), c, a, L, avisos));
  const b64 = zip.generate({ type: 'base64', compression: 'DEFLATE' });
  await descargarB64(limpiaNombreArchivo(`Matriz ${cu.nombre} ${as.nombre} ${anioLectivo()}`) + '.xlsm', b64, 'application/vnd.ms-excel.sheet.macroEnabled.12');
  return [...avisos];
}
function panelMatriz() {
  if (!formatosHab().includes('sucre')) return '';
  const c = U.nCurso, extra = JSON.parse(lsGet('mz_' + c, '{}') || '{}');
  return `<details data-herr="matriz" ${herrAb('matriz', false)}><summary>${ico('notas')}Matriz institucional (U.E. Sucre)</summary><div class="herr-c">
   <p class="sample" style="margin:0">Descarga la matriz de la institución con este curso y esta asignatura ya llenos: nómina, notas de los tres trimestres, informes, resumen final y asistencia (con las listas que tomas en ZauLink). Las notas y promedios son los que calcula ZauLink según el Instructivo.</p>
   <form id="f-matriz" class="mz-campos">${MZ_CAMPOS.map(([ref, l, def]) => `<label>${l}<input data-mz="${ref}" value="${esc(extra[ref] ?? def)}" maxlength="120"></label>`).join('')}
    <button class="pri" id="mz-bajar">Descargar matriz llena</button></form>
   ${U.mzAvisos?.length ? `<div class="aviso"><span>${U.mzAvisos.map(esc).join('<br>')}</span></div>` : ''}
  </div></details>`;
}
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'f-matriz') return; ev.preventDefault(); ev.stopImmediatePropagation();
  const c = U.nCurso, a = U.nAsig, extra = {}; ev.target.querySelectorAll('[data-mz]').forEach(i => { extra[i.dataset.mz] = i.value.trim(); });
  lsSet('mz_' + c, JSON.stringify(extra));
  const b = $('mz-bajar'); b.disabled = true; b.textContent = 'Preparando la matriz…';
  try { U.mzAvisos = await descargarMatrizSucre(c, a); if (U.mzAvisos?.length) vNotas(); }
  catch (e) { toast(errorTxt(e)); }
  finally { const bb = $('mz-bajar'); if (bb) { bb.disabled = false; bb.textContent = 'Descargar matriz llena'; } }
}, true);

async function guardarExcel(nombre, wb) {
  const b64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (window.ZauLinkApp?.guardarArchivo) { window.ZauLinkApp.guardarArchivo(nombre, b64, mime); return; }
  if (EN_APP) { toast('Actualiza la app de ZauLink para descargar archivos, o descárgala desde la computadora.'); return; }
  const bin = atob(b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: mime })), a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Plantilla descargada: ' + nombre);
}
async function descargarPlantillaNotas() {
  await cargarXLSX();
  const c = U.nCurso, a = U.nAsig, t = U.nTri, ests = estDe(c);
  let acts = actsDe(c, a, t);
  const ejemplo = !acts.length;
  const cols = ejemplo ? [{ nombre: 'Lección 1', tipo: 'formativa', parcial: 1 }, { nombre: 'Tarea 1', tipo: 'formativa', parcial: 2 }, { nombre: 'Proyecto interdisciplinar', tipo: 'sumativa' }, { nombre: 'Examen', tipo: 'sumativa' }] : acts;
  const tipoTxt = x => secDe(x) === 'S' ? 'sumativa' : 'parcial ' + secDe(x);
  const filas = [['Estudiante', ...cols.map(x => x.nombre)], ['Tipo (parcial 1, parcial 2 o sumativa)', ...cols.map(tipoTxt)],
    ...ests.map(e => [e.nombre, ...cols.map(x => ejemplo ? '' : (nota(c, x.id, e.id) ?? ''))])];
  const ws = XLSX.utils.aoa_to_sheet(filas);
  ws['!cols'] = [{ wch: 42 }, ...cols.map(() => ({ wch: 14 }))];
  ws['!freeze'] = { xSplit: 1, ySplit: 2 };
  const ins = XLSX.utils.aoa_to_sheet([
    ['Cómo usar esta plantilla de notas de ZauLink'], [''],
    [`Curso: ${curso(c)?.nombre || ''} · Asignatura: ${asignatura(a)?.nombre || ''} · ${t}.º trimestre`], [''],
    ['1. Escribe las notas (de 0 a 10) debajo de cada actividad. Puedes usar coma o punto para los decimales.'],
    ['2. No cambies los nombres de los estudiantes: así ZauLink los reconoce.'],
    ['3. Para agregar un insumo, escribe su nombre en la fila 1 de una columna nueva y en la fila 2 escribe «parcial 1», «parcial 2» o «sumativa» (evaluaciones sumativas del período académico: proyecto interdisciplinar, examen…).'],
    ['4. Las casillas vacías no se cambian. Si una actividad ya existe en ZauLink, su nota se actualiza.'],
    ['5. Guarda el archivo y súbelo en ZauLink → Calificaciones → «Subir plantilla con notas».'],
  ]);
  ins['!cols'] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Notas');
  XLSX.utils.book_append_sheet(wb, ins, 'Instrucciones');
  await guardarExcel(limpiaNombreArchivo(`Notas ${curso(c)?.nombre || ''} ${asignatura(a)?.nombre || ''} T${t}`) + '.xlsx', wb);
}

// Lee el archivo: busca la fila con «Estudiante», la fila opcional «Tipo» y las columnas de actividades
function leerNotas(filas) {
  let h = -1, colE = -1;
  for (let i = 0; i < Math.min(filas.length, 15) && h < 0; i++) (filas[i] || []).forEach((v, j) => { if (h < 0 && /^(estudiante|estudiantes|alumno|nombre|nombres|apellidos y nombres)/.test(norm(v))) { h = i; colE = j; } });
  if (h < 0) return { error: 'No encontré la columna «Estudiante». Usa la plantilla de ZauLink.' };
  const cab = filas[h] || [], filaTipo = /^tipo/.test(norm(filas[h + 1]?.[colE])) ? filas[h + 1] : null;
  const ignorar = /^(promedio|prom|nota trimestre|nota final|total|observacion|n\.?|no\.?|#)/;
  const actsArch = [];
  cab.forEach((v, j) => {
    const nombre = String(v ?? '').trim();
    if (j <= colE || !nombre || ignorar.test(norm(nombre))) return;
    const tt = norm(filaTipo?.[j] || '') + ' ' + norm(nombre);
    const tipo = /sumativ|\[s\]|\(s\)/.test(tt) ? 'sumativa' : 'formativa';
    const parcial = tipo === 'sumativa' ? null : /parcial\s*2|segundo|\b2\b|\bp2\b/.test(norm(filaTipo?.[j] || '')) ? 2 : 1;
    actsArch.push({ col: j, nombre: nombre.replace(/\s*[\[(][fs][\])]\s*$/i, '').trim(), tipo, parcial });
  });
  const porNombre = new Map(estDe(U.nCurso).map(e => [norm(e.nombre), e]));
  const existentes = actsDe(U.nCurso, U.nAsig, U.nTri);
  actsArch.forEach(x => { x.existente = existentes.find(a => norm(a.nombre) === norm(x.nombre)) || null; });
  const notas = [], noEncontrados = [], invalidas = [];
  for (let i = h + (filaTipo ? 2 : 1); i < filas.length; i++) {
    const f = filas[i] || [], nombre = String(f[colE] ?? '').trim();
    if (!nombre) continue;
    const e = porNombre.get(norm(nombre));
    const tiene = actsArch.some(x => String(f[x.col] ?? '').trim() !== '');
    if (!e) { if (tiene) noEncontrados.push(nombre); continue; }
    actsArch.forEach((x, k) => {
      const txt = String(f[x.col] ?? '').trim().replace(',', '.'); if (!txt) return;
      const v = Number(txt);
      if (!isFinite(v) || v < 0 || v > 10) invalidas.push(`${nombre} · ${x.nombre}: «${String(f[x.col]).trim()}»`);
      else notas.push({ estId: e.id, k, v: r2(v) });
    });
  }
  return { acts: actsArch, notas, noEncontrados, invalidas };
}
function vistaNotasArchivo() {
  const A = U.nArchivo; if (!A) return '';
  const r = leerNotas(A.hojas[A.hoja] || []);
  const hojas = Object.keys(A.hojas);
  const nuevas = r.acts ? r.acts.filter(x => !x.existente) : [];
  return `<div class="panel" style="background:var(--card);border:0">
   <b>${esc(A.nombre)}</b>
   ${hojas.length > 1 ? `<label>Hoja del archivo<select id="n-hoja">${hojas.map(h => `<option ${h === A.hoja ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>` : ''}
   ${r.error ? `<p class="nota">${esc(r.error)}</p>` : `
   <p style="margin:0">Se van a guardar <b>${r.notas.length} notas</b> en ${r.acts.length} actividad${r.acts.length === 1 ? '' : 'es'} de <b>${esc(asignatura(U.nAsig)?.nombre || '')}</b>, ${U.nTri}.º trimestre${nuevas.length ? ` (nuevas: ${nuevas.map(x => esc(x.nombre) + ' · ' + SEC_CORTO[secDe(x)]).join(', ')})` : ''}.</p>
   ${r.noEncontrados.length ? `<p class="nota">No encontré en ${esc(curso(U.nCurso)?.nombre || 'el curso')} a: ${r.noEncontrados.slice(0, 8).map(esc).join(', ')}${r.noEncontrados.length > 8 ? '…' : ''}. Sus notas no se guardarán; revisa que el nombre sea igual al de la nómina.</p>` : ''}
   ${r.invalidas.length ? `<p class="nota">Notas que no son válidas (deben estar entre 0 y 10) y no se guardarán: ${r.invalidas.slice(0, 6).map(esc).join('; ')}${r.invalidas.length > 6 ? '…' : ''}</p>` : ''}
   <div class="row"><button class="pri" id="n-importar" ${r.notas.length && licenciaOk() ? '' : 'disabled'}>Guardar ${r.notas.length} notas</button><button id="n-cancelar">Cancelar</button></div>`}
  </div>`;
}
async function importarNotas() {
  const A = U.nArchivo, r = leerNotas(A.hojas[A.hoja] || []), c = U.nCurso;
  if (r.error || !r.notas.length) return;
  const nuevas = r.acts.filter(x => !x.existente && r.notas.some(n => r.acts[n.k] === x));
  if (nuevas.length) {
    const base = actsDe(c, U.nAsig, U.nTri).length;
    const creadas = await insertarActs(nuevas.map((x, i) => ({ curso_id: c, asignatura_id: U.nAsig, trimestre: U.nTri, tipo: x.tipo, parcial: x.parcial, nombre: x.nombre, fecha: iso(new Date()), orden: base + i + 1 })));
    D.actividades.push(...creadas);
    nuevas.forEach((x, i) => { x.existente = creadas[i]; });
  }
  const filas = r.notas.filter(n => r.acts[n.k].existente).map(n => ({ actividad_id: r.acts[n.k].existente.id, estudiante_id: n.estId, nota: n.v }));
  for (let i = 0; i < filas.length; i += 400) await q(sb.from('calificaciones').upsert(filas.slice(i, i + 400), { onConflict: 'actividad_id,estudiante_id' }));
  filas.forEach(f => D.notas[c].set(f.actividad_id + '|' + f.estudiante_id, f.nota));
  U.nArchivo = null;
  toast(`✓ ${filas.length} notas guardadas`);
  vNotas();
  [...new Set(filas.map(f => f.estudiante_id))].forEach(id => programarAlerta(id, U.nAsig, U.nTri));
}

function pintarFila(estId) {
  const r = promTri(U.nCurso, U.nAsig, U.nTri, estId), bajo = v => v != null && v < umbral();
  const set = (sel, v) => { const el = app.querySelector(sel); if (el) { el.textContent = f2(v); el.classList.toggle('bajo', bajo(v)); } };
  set(`[data-pf="${estId}"]`, r?.F); set(`[data-ps="${estId}"]`, r?.S); set(`[data-pt="${estId}"]`, r?.p);
  set(`[data-pp1="${estId}"]`, r?.P1); set(`[data-pp2="${estId}"]`, r?.P2);
  [1, 2].forEach(k => { const el = app.querySelector(`[data-pp${k}="${estId}"]`); if (el && r?.['R' + k]) { el.textContent += ' ↓'; el.title = 'Con refuerzo pedagógico: el promedio de las notas bajas con el refuerzo llegó al tope de 7,00'; } });
  const l = app.querySelector(`[data-pl="${estId}"]`); if (l) l.textContent = r ? cualitativa(r.p, formato())?.sigla || '' : '';
  // Resultado del refuerzo por insumo, debajo de su casilla
  app.querySelectorAll(`tr[data-fila="${estId}"] input.nota`).forEach(inp => {
    const x = D.actividades.find(v => v.id === inp.dataset.act), bs = x && baseDeRef(x); if (!bs) return;
    const n = nota(U.nCurso, bs.id, estId), rv = nota(U.nCurso, x.id, estId);
    let m = n != null && rv != null ? r2((n + rv) / 2) : null; if (m != null && nivelDe(U.nCurso) === 'media') m = Math.min(7, m);
    let sm = inp.parentElement.querySelector('.refres'); if (!sm) { inp.insertAdjacentHTML('afterend', '<small class="refres"></small>'); sm = inp.parentElement.querySelector('.refres'); }
    sm.textContent = m == null ? '' : '= ' + f2(m); sm.title = `Nota de ${bs.nombre} con refuerzo`;
  });
  // Botones de mejora de la fila (dependen de la nota original)
  app.querySelectorAll(`tr[data-fila="${estId}"] input.nota`).forEach(inp => {
    const x = D.actividades.find(v => v.id === inp.dataset.act); if (!x) return;
    if (baseDeRef(x)) return; inp.nextElementSibling?.remove(); inp.insertAdjacentHTML('afterend', botonMejora(U.nCurso, x, estId));
  });
}

function pintarRiesgo() {
  const box = $('riesgo'); if (!box) return;
  const lista = enRiesgo(U.nCurso, U.nTri);
  box.innerHTML = `<h2>Estudiantes en riesgo · ${U.nTri}.º trimestre</h2>
   <p style="margin:0">${lista.length ? `${lista.length} caso${lista.length > 1 ? 's' : ''} con promedio menor a ${f2(umbral())} en ${esc(curso(U.nCurso)?.nombre || '')}.` : '¡Ningún estudiante bajo la nota mínima en este trimestre!'}</p>
   ${lista.map(({ e, a, t, r }) => {
     const al = alertaDe(e.id, a.id, t), M = mensajeAlerta(e, a.id, t);
     const est = al ? `✓ Aviso enviado por ${al.canal === 'whatsapp' ? 'WhatsApp' : 'correo'}${al.automatica ? ' (automático)' : ''} el ${esc(fechaCorta(iso(new Date(al.creado))))}` : (M.correo || M.tel ? 'Aviso pendiente' : 'Sin correo ni teléfono del representante');
     return `<div class="rfila"><div><b>${esc(e.nombre)}</b><br><small>${esc(a.nombre)} · promedio <span class="bajo">${f2(r.p)}</span> · ${est}</small></div>
      <div class="acciones"><button class="sm pri" data-alerta="${e.id}|${a.id}|${t}" ${M.correo && licenciaOk() ? '' : 'disabled'}>${al ? 'Reenviar correo' : 'Enviar aviso'}</button>
      <a class="btn sm wa" data-alertawa="${e.id}|${a.id}|${t}" href="${esc(M.wa || '#')}" target="_blank" rel="noopener" aria-disabled="${!(M.wa && licenciaOk())}">WhatsApp</a>
      <button class="sm" data-informe="${e.id}">Informe</button></div></div>`;
   }).join('')}`;
}

async function guardarNota(el) {
  const actId = el.dataset.act, estId = el.dataset.est, c = U.nCurso;
  const txt = el.value.trim().replace(',', '.');
  const antes = nota(c, actId, estId);
  if (txt === '') {
    if (antes == null) return;
    try { await q(sb.from('calificaciones').delete().eq('actividad_id', actId).eq('estudiante_id', estId)); D.notas[c].delete(actId + '|' + estId); D.mej[c]?.delete(actId + '|' + estId); marcar(el, true); }
    catch { el.value = f2(antes); }
  } else {
    const v = Number(txt);
    if (!isFinite(v) || v < 0 || v > 10) { toast('La nota debe estar entre 0 y 10'); el.value = f2(antes); el.focus(); return; }
    if (antes != null && r2(v) === r2(antes)) { el.value = f2(antes); return; }
    try {
      await q(sb.from('calificaciones').upsert({ actividad_id: actId, estudiante_id: estId, nota: r2(v) }, { onConflict: 'actividad_id,estudiante_id' }));
      D.notas[c].set(actId + '|' + estId, r2(v)); el.value = f2(v); marcar(el, true);
    } catch { el.value = f2(antes); return; }
  }
  pintarFila(estId); pintarRiesgo();
  programarAlerta(estId, U.nAsig, U.nTri);
}
// Pegar desde Excel una columna (o un bloque) de notas: se reparte hacia abajo por estudiante
// y hacia la derecha por insumo, empezando en la casilla donde se pega.
async function pegarNotas(el, texto) {
  const lineas = String(texto).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(l => l.split('\t'));
  const filas = [...el.closest('tbody').querySelectorAll('tr[data-fila]')];
  const fi = filas.indexOf(el.closest('tr')), cols0 = [...filas[fi].querySelectorAll('input.nota')], ci = cols0.indexOf(el);
  const c = U.nCurso, cambios = [], malas = [];
  lineas.forEach((cel, k) => {
    const tr = filas[fi + k]; if (!tr) return;
    const ins = [...tr.querySelectorAll('input.nota')];
    cel.forEach((v, t) => {
      const inp = ins[ci + t]; if (!inp) return;
      const txt = v.trim().replace(/\s/g, '').replace(',', '.'); if (txt === '') return;
      const n = Number(txt);
      if (!isFinite(n) || n < 0 || n > 10) { malas.push(inp); return; }
      inp.value = f2(n); cambios.push({ inp, fila: { actividad_id: inp.dataset.act, estudiante_id: inp.dataset.est, nota: r2(n) } });
    });
  });
  const sobran = Math.max(0, lineas.length - (filas.length - fi));
  malas.forEach(i => marcar(i, false));
  if (!cambios.length) { toast(malas.length ? 'Las notas pegadas deben estar entre 0 y 10' : 'No había notas para pegar'); return; }
  try {
    for (let i = 0; i < cambios.length; i += 300) await q(sb.from('calificaciones').upsert(cambios.slice(i, i + 300).map(x => x.fila), { onConflict: 'actividad_id,estudiante_id' }));
  } catch (e) { toast(errorTxt(e)); cambios.forEach(({ inp }) => { const a = nota(c, inp.dataset.act, inp.dataset.est); inp.value = f2(a); marcar(inp, false); }); return; }
  const ests = new Set();
  cambios.forEach(({ inp, fila }) => { D.notas[c].set(fila.actividad_id + '|' + fila.estudiante_id, fila.nota); marcar(inp, true); ests.add(fila.estudiante_id); });
  ests.forEach(id => { pintarFila(id); programarAlerta(id, U.nAsig, U.nTri); }); pintarRiesgo();
  toast(`Se pegaron ${cambios.length} nota${cambios.length > 1 ? 's' : ''}${malas.length ? ` · ${malas.length} fuera de 0 a 10 (en rojo)` : ''}${sobran ? ` · sobraron ${sobran} fila${sobran > 1 ? 's' : ''}: revisa que el orden de estudiantes sea el mismo` : ''}`);
}
document.addEventListener('paste', ev => {
  const el = ev.target; if (!el.classList?.contains('nota') || !el.dataset.act) return;
  const t = ev.clipboardData?.getData('text/plain') || '';
  if (!/[\n\t]/.test(t.replace(/\r?\n$/, ''))) { if (/\n$/.test(t)) { ev.preventDefault(); el.value = t.trim(); guardarNota(el); } return; }
  ev.preventDefault(); pegarNotas(el, t);
});
function marcar(el, ok) { el.style.borderColor = ok ? '#1fbf6b' : '#e5484d'; setTimeout(() => el.style.borderColor = '', 900); }

// ---------- INFORME POR ESTUDIANTE ----------
async function abrirInforme(estId) {
  U.infEst = estId; U.infVolver = U.tab === 'informe' ? U.infVolver : U.tab; U.tab = 'informe';
  const e = estudiante(estId); if (!e) return;
  app.innerHTML = '<div class="cargando">Preparando informe…</div>';
  try { await cargarNotas(e.curso_id); } catch { return; }
  render(); scrollTo(0, 0);
}
// ---------- FORMATO DEL INFORME (cada docente define el suyo) ----------
// Escala cualitativa del Instructivo de evaluación estudiantil 2026 (Básica Media, Superior y Bachillerato)
const ESCALA_2026 = () => [
  { min: 10, sigla: 'A+', texto: 'Destreza o aprendizaje alcanzado' },
  { min: 9, sigla: 'A-', texto: 'Destreza o aprendizaje alcanzado' },
  { min: 8, sigla: 'B+', texto: 'Alcanza los aprendizajes' },
  { min: 7, sigla: 'B-', texto: 'Alcanza los aprendizajes' },
  { min: 6, sigla: 'C+', texto: 'Está próximo a alcanzar los aprendizajes' },
  { min: 5, sigla: 'C-', texto: 'Está próximo a alcanzar los aprendizajes' },
  { min: 4.01, sigla: 'D+', texto: 'Está próximo a alcanzar los aprendizajes' },
  { min: 3, sigla: 'D-', texto: 'No alcanza los aprendizajes' },
  { min: 2, sigla: 'E+', texto: 'No alcanza los aprendizajes' },
  { min: 0, sigla: 'E-', texto: 'No alcanza los aprendizajes' },
];
const FORMATO_BASE = () => ({
  titulo: 'Informe académico',
  periodo: '',
  lineas: '',
  logo: '', logo2: '',
  intro: '',
  cierre: '',
  mostrar: { cualitativa: true, detalle: true, comunicados: true, observaciones: true, metodo: true, marca: true },
  escala: ESCALA_2026(),
  firmas: [{ nombre: '{docente}', cargo: 'Docente' }, { nombre: '', cargo: 'Representante legal' }],
});
const MOSTRAR = { cualitativa: 'Escala cualitativa (A+, B-…)', detalle: 'Detalle de actividades', comunicados: 'Comunicados enviados', observaciones: 'Observaciones', metodo: 'Nota sobre cómo se calcula', marca: 'Marca ZauLink' };
const VARS_INF = ['estudiante', 'curso', 'representante', 'docente', 'institucion', 'periodo', 'fecha_emision'];
function mezclarFormato(f) {
  const b = FORMATO_BASE(); f = f || {};
  // La escala anterior de ZauLink (DAR, AAR, PAAR, NAAR) se cambia sola por la del instructivo 2026
  const vieja = Array.isArray(f.escala) && f.escala.map(x => x.sigla).join() === 'DAR,AAR,PAAR,NAAR';
  return { ...b, ...f, mostrar: { ...b.mostrar, ...(f.mostrar || {}) }, escala: Array.isArray(f.escala) && f.escala.length && !vieja ? f.escala : b.escala, firmas: Array.isArray(f.firmas) ? f.firmas : b.firmas };
}
const formato = () => mezclarFormato(D.perfil?.formato_informe);
const cualitativa = (v, F) => v == null ? null : [...F.escala].sort((a, b) => Number(b.min) - Number(a.min)).find(x => v >= Number(x.min)) || null;

// Datos del informe a partir de las calificaciones reales
function datosInforme(e) {
  const c = e.curso_id;
  return {
    estudiante: e.nombre, representante: e.representante || '', curso: curso(c)?.nombre || '', nivel: nivelDe(c),
    filas: asigsDelCurso(c).map(a => { const fa = finalAsig(c, a.id, e.id); return {
      nombre: a.nombre, ts: [1, 2, 3].map(t => promTri(c, a.id, t, e.id)?.p ?? null), an: fa?.fin ?? null, sup: fa?.sup ?? null, estado: fa?.estado || '',
      det: [1, 2, 3].map(t => ({ t, r: promTri(c, a.id, t, e.id) })).filter(x => x.r).map(({ t, r }) => ({ t, p: r.p, notas: r.notas.map(([x, v]) => ({ nombre: x.nombre, tipo: SEC_CORTO[secDe(x)] + (mejoraDe(c, x.id, e.id) ? ', con mejora' : ''), fecha: x.fecha, v })) })),
    }; }),
    coms: D.coms.filter(x => x.estudiante_id === e.id).map(h => ({ nombre: tipo(h.tipo_id)?.nombre || h.tipo_nombre || 'Comunicado', canal: h.canal, creado: h.creado })),
  };
}
// Datos de ejemplo para la vista previa del formato
function datosEjemplo() {
  const hoy = iso(new Date());
  const fila = (nombre, ts) => ({ nombre, ts, an: r2(prom(ts.filter(v => v != null))), det: [{ t: 1, p: ts[0], notas: [{ nombre: 'Lección 1', tipo: 'formativa', fecha: hoy, v: ts[0] }, { nombre: 'Prueba', tipo: 'sumativa', fecha: hoy, v: ts[0] }] }] });
  return { estudiante: 'APELLIDO APELLIDO NOMBRE (ejemplo)', representante: 'Nombre del representante', curso: curso(U.cursoId)?.nombre || '1ro Bachillerato A',
    filas: [fila(D.asignaturas[0]?.nombre || 'Matemática', [9.2, 8.75, null]), fila(D.asignaturas[1]?.nombre || 'Física', [6.4, 7.1, null]), fila(D.asignaturas[2]?.nombre || 'Lengua y Literatura', [3.8, 5.2, null])],
    coms: [{ nombre: 'Aviso de bajo rendimiento', canal: 'correo', creado: new Date().toISOString() }] };
}
function varsInforme(d, F) {
  const p = D.perfil;
  return { estudiante: d.estudiante, curso: d.curso, representante: d.representante || 'Representante legal', docente: p.nombre || '', institucion: p.institucion || '', periodo: F.periodo || '', fecha_emision: fechaLarga() };
}
const multilinea = s => esc(s).replace(/\n/g, '<br>');
// Leyenda de la escala agrupada por descripción: «A+ · A- Destreza o aprendizaje alcanzado (desde 9,00)»
function leyendaEscala(F) {
  const g = [];
  [...F.escala].sort((a, b) => Number(b.min) - Number(a.min)).forEach(x => { const u = g[g.length - 1]; if (u && u.texto === x.texto) { u.siglas.push(x.sigla); u.min = x.min; } else g.push({ texto: x.texto, siglas: [x.sigla], min: x.min }); });
  return g.map(x => `<b>${x.siglas.map(esc).join(' · ')}</b> ${esc(x.texto)} (desde ${f2(Number(x.min))})`).join(' · ');
}

function htmlInforme(d, F, opciones = {}) {
  const p = D.perfil, v = varsInforme(d, F), M = F.mostrar;
  const celda = x => `<td class="n ${x != null && x < umbral() ? 'bajo' : ''}">${x == null ? '—' : f2(x)}</td>`;
  const cual = x => { const c = cualitativa(x, F); return c ? `<span class="sigla" title="${esc(c.texto)}">${esc(c.sigla)}</span>` : '—'; };
  const firmas = (F.firmas || []).filter(f => f.nombre || f.cargo);
  return `<article class="informe">
   <header class="inf-cab">
    ${F.logo ? `<img class="inf-logo" src="${esc(F.logo)}" alt="">` : ''}
    <div class="inf-centro">
     ${p.institucion ? `<div class="inf-inst">${esc(p.institucion)}</div>` : ''}
     ${F.lineas ? `<div class="inf-lineas">${multilinea(llenar(F.lineas, v))}</div>` : ''}
     <h1>${esc(llenar(F.titulo || 'Informe académico', v))}</h1>
     <div class="sample">${F.periodo ? 'Año lectivo ' + esc(F.periodo) + ' · ' : ''}Emitido el ${esc(fechaLarga())}</div>
    </div>
    ${F.logo2 ? `<img class="inf-logo" src="${esc(F.logo2)}" alt="">` : (M.marca && !F.logo ? '<div class="marca">Zau<span>Link</span></div>' : '')}
   </header>
   <dl class="inf-datos"><div><dt>Estudiante</dt><dd>${esc(d.estudiante)}</dd></div><div><dt>Curso</dt><dd>${esc(d.curso)}</dd></div><div><dt>Representante</dt><dd>${esc(d.representante || '—')}</dd></div><div><dt>Docente</dt><dd>${esc(p.nombre || '')}</dd></div></dl>
   ${F.intro ? `<p class="inf-texto">${multilinea(llenar(F.intro, v))}</p>` : ''}
   <h2>Calificaciones</h2>
   ${d.filas.length ? `<div class="scroll"><table><thead><tr><th>Asignatura</th><th>1.º trim.</th><th>2.º trim.</th><th>3.º trim.</th><th>Promedio</th>${M.cualitativa ? '<th>Escala</th>' : ''}<th>Estado</th></tr></thead><tbody>
   ${d.filas.map(f => `<tr><td>${esc(f.nombre)}</td>${f.ts.map(celda).join('')}${celda(f.an)}${M.cualitativa ? `<td>${cual(f.an)}</td>` : ''}<td>${f.an == null ? '—' : f.an < umbral() ? '<span class="estado no">En riesgo</span>' : '<span class="estado si">Alcanza</span>'}</td></tr>`).join('')}
   </tbody></table></div>
   ${M.cualitativa ? `<p class="sample inf-escala">${leyendaEscala(F)}</p>` : ''}
   ${d.filas.some(f => f.sup != null) ? `<p class="sample">Incluye evaluación supletoria: ${d.filas.filter(f => f.sup != null).map(f => `${esc(f.nombre)} (${f2(f.sup)})`).join(', ')}. Con 7,00 o más en la supletoria, la nota final se registra como 7,00.</p>` : ''}
   ${M.metodo ? `<p class="sample">${`Nota trimestral: evaluación formativa (primer y segundo parcial) ${r2(pesoF() * 100)} % y evaluaciones sumativas del período académico ${r2(100 - pesoF() * 100)} %.`} Promedio: media de los trimestres con notas. Valores truncados a dos decimales, sin redondeo. Nota mínima: ${f2(umbral())}/10.</p>` : ''}
   ${M.detalle ? d.filas.map(f => f.det.map(x => `<details class="inf-det"><summary>${esc(f.nombre)} · ${x.t}.º trimestre · ${f2(x.p)}</summary><ul>${x.notas.map(n => `<li>${esc(n.nombre)} <small>(${n.tipo}, ${esc(fechaCorta(n.fecha))})</small>: <b>${f2(n.v)}</b></li>`).join('')}</ul></details>`).join('')).join('') : ''}`
   : '<p class="vacio">Aún no hay calificaciones registradas para este curso.</p>'}
   ${M.comunicados ? `<h2>Comunicados enviados al representante (${d.coms.length})</h2>
   ${d.coms.length ? `<ul class="hist">${d.coms.slice(0, 40).map(h => { const dt = new Date(h.creado); return `<li><span>${esc(h.nombre)}</span><small>${h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo'} · ${dt.getDate()} ${MESES[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}</small></li>`; }).join('')}</ul>` : '<p class="vacio">Ninguno.</p>'}` : ''}
   ${M.observaciones ? `<h2>Observaciones</h2>${opciones.obsEditable ? `<textarea id="inf-obs" rows="4" placeholder="Escribe aquí recomendaciones o compromisos (opcional)">${esc(opciones.obs || '')}</textarea>` : `<div class="inf-obs-ej">${esc(opciones.obs || 'Aquí el docente escribe sus recomendaciones.')}</div>`}` : ''}
   ${F.cierre ? `<p class="inf-texto">${multilinea(llenar(F.cierre, v))}</p>` : ''}
   ${firmas.length ? `<div class="inf-firmas">${firmas.map(f => `<div class="inf-firma"><div class="linea"></div><div><b>${multilinea(llenar(f.nombre || '', v)) || '&nbsp;'}</b></div><div class="sample">${esc(llenar(f.cargo || '', v))}</div></div>`).join('')}</div>` : ''}
  </article>`;
}

function textoInforme(e) {
  const F = formato(), d = datosInforme(e), v = varsInforme(d, F), M = F.mostrar, p = D.perfil, lin = [];
  if (p.institucion) lin.push(p.institucion);
  if (F.lineas) lin.push(llenar(F.lineas, v));
  lin.push(llenar(F.titulo || 'Informe académico', v).toUpperCase());
  if (F.periodo) lin.push('Año lectivo: ' + F.periodo);
  lin.push(`Fecha de emisión: ${fechaLarga()}`, '', `Estudiante: ${d.estudiante}`, `Curso: ${d.curso}`, `Representante: ${d.representante}`, '');
  if (F.intro) lin.push(llenar(F.intro, v), '');
  for (const f of d.filas) {
    const c = M.cualitativa ? cualitativa(f.an, F) : null;
    lin.push(`${f.nombre}: T1 ${f2(f.ts[0]) || '—'} · T2 ${f2(f.ts[1]) || '—'} · T3 ${f2(f.ts[2]) || '—'} · Promedio ${f2(f.an) || '—'}${c ? ' (' + c.sigla + ')' : ''}${f.an != null && f.an < umbral() ? ' – bajo la nota mínima' : ''}`);
  }
  const obs = $('inf-obs')?.value.trim();
  if (M.observaciones && obs) lin.push('', 'Observaciones:', obs);
  if (F.cierre) lin.push('', llenar(F.cierre, v));
  lin.push('', 'Atentamente,', p.firma || p.nombre || '');
  return lin.join('\n');
}

function vInforme() {
  if (!modulo('calificaciones')) return vBloqueado('calificaciones');
  const e = estudiante(U.infEst);
  if (!e || !D.notas[e.curso_id]) { U.tab = U.infVolver || 'notas'; return render(); }
  const tel = telefono(e.telefono);
  app.innerHTML = `<div class="noprint row" style="margin-bottom:14px"><button data-volver="1">← Volver</button><button class="pri" id="inf-imprimir">Imprimir o guardar PDF</button><button id="inf-correo" ${correoOk(e.correo) && licenciaOk() ? '' : 'disabled'}>Enviar al representante por correo</button><a class="btn wa" id="inf-wa" href="#" target="_blank" rel="noopener" aria-disabled="${!(tel && licenciaOk())}">WhatsApp</a>${usaWord() ? '<button id="inf-word">Descargar Word (formato institucional)</button>' : ''}<button data-plinforme="1" class="sm" style="margin-inline-start:auto">Cambiar formato</button></div>
  ${htmlInforme(datosInforme(e), formato(), { obsEditable: true, obs: U.infObs?.[e.id] || '' })}`;
  actualizarWaInforme();
}

// Editor del formato (en la pestaña Plantillas)
function vFormatoInforme() {
  if (!modulo('calificaciones')) { vBloqueado('calificaciones'); app.insertAdjacentHTML('afterbegin', plSelector()); return; }
  if (!U.fmt) U.fmt = JSON.parse(JSON.stringify(formato()));
  const F = U.fmt;
  const logoCtl = (k, l) => `<div class="logo-ctl"><b class="lbl">${l}</b>${F[k] ? `<img src="${esc(F[k])}" alt=""><button type="button" class="sm" data-quitarlogo="${k}">Quitar</button>` : ''}<input type="file" accept="image/*" data-logo="${k}"></div>`;
  app.innerHTML = avisoLicencia() + plSelector() + `<div class="fmt">
  <form class="panel side" id="f-formato">
   <h2>Formato del informe</h2>
   <a class="solo-movil" href="#fmt-vista">Ver vista previa ↓</a>
   ${seccionWord()}
   ${usaWord() ? '<p class="sample">Tu Word define el diseño. Aquí solo ajustas el año lectivo y la escala cualitativa que se ponen en tu Word.</p>' : ''}
   <label>Año lectivo<input data-fmt="periodo" value="${esc(F.periodo)}" placeholder="Ej.: 2026-2027"></label>
   ${usaWord() ? '' : `
   <label>Título<input data-fmt="titulo" value="${esc(F.titulo)}"></label>
   <label>Líneas del encabezado (debajo de la institución)<textarea data-fmt="lineas" rows="3" placeholder="Ej.: Coordinación Zonal 9 · Distrito 17D06&#10;Bachillerato Técnico">${esc(F.lineas)}</textarea></label>
   <div class="row">${logoCtl('logo', 'Logo izquierdo')}${logoCtl('logo2', 'Logo derecho')}</div>
   <label>Texto al inicio (opcional)<textarea data-fmt="intro" rows="3" placeholder="Ej.: Se pone en conocimiento del representante de {estudiante} el siguiente reporte…">${esc(F.intro)}</textarea></label>
   <label>Texto al final (opcional)<textarea data-fmt="cierre" rows="3">${esc(F.cierre)}</textarea></label>
   <div><b class="lbl">Insertar dato (en el último texto que tocaste)</b><div class="vars">${VARS_INF.map(x => `<button type="button" data-varinf="${x}">{${x}}</button>`).join('')}</div></div>
   <div><b class="lbl">Secciones que se muestran</b><div class="checks">${Object.entries(MOSTRAR).map(([k, l]) => `<label><input type="checkbox" data-mostrar="${k}" ${F.mostrar[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
   `}
   <div><b class="lbl">Escala cualitativa (de mayor a menor)</b>
    <table class="mini"><thead><tr><th>Desde</th><th>Sigla</th><th>Descripción</th><th></th></tr></thead><tbody>
    ${F.escala.map((x, i) => `<tr><td><input data-esc="${i}" data-k="min" inputmode="decimal" value="${esc(x.min)}"></td><td><input data-esc="${i}" data-k="sigla" value="${esc(x.sigla)}"></td><td><input data-esc="${i}" data-k="texto" value="${esc(x.texto)}"></td><td><button type="button" class="sm" data-quitaresc="${i}" aria-label="Quitar">✕</button></td></tr>`).join('')}
    </tbody></table><div class="row"><button type="button" class="sm" data-agregaresc="1">Agregar nivel</button><button type="button" class="sm" data-esc2026="1">Usar la escala del instructivo 2026</button></div></div>
   ${usaWord() ? '' : `
   <div><b class="lbl">Firmas</b>
    ${F.firmas.map((x, i) => `<div class="row firma-fila"><input data-fir="${i}" data-k="nombre" value="${esc(x.nombre)}" placeholder="Nombre (puede ser {docente})"><input data-fir="${i}" data-k="cargo" value="${esc(x.cargo)}" placeholder="Cargo (Docente, Rector…)"><button type="button" class="sm" data-quitarfir="${i}" aria-label="Quitar firma">✕</button></div>`).join('')}
    ${F.firmas.length < 4 ? '<button type="button" class="sm" data-agregarfir="1">Agregar firma</button>' : ''}</div>
   `}
   <div class="row"><button class="pri">Guardar formato</button><button type="button" id="fmt-base">${U.armado === 'fmt' ? '¿Seguro? Toca otra vez' : 'Volver al formato original'}</button></div>
   ${U.fmtCambios ? '<p class="nota">Tienes cambios sin guardar.</p>' : ''}
  </form>
  <div class="vista"><p class="sample noprint">${usaWord() ? 'Vista previa de tu Word con datos de ejemplo' : 'Vista previa con datos de ejemplo'}</p><div id="fmt-vista">${usaWord() ? '' : htmlInforme(datosEjemplo(), F)}</div></div>
  </div>`;
  if (usaWord()) vistaWord();
}
function refrescarVista() { const v = $('fmt-vista'); if (!v || !U.fmt) return; if (usaWord()) { clearTimeout(U.tWord); U.tWord = setTimeout(vistaWord, 600); return; } v.innerHTML = htmlInforme(datosEjemplo(), U.fmt); }
const plSelector = () => `<div class="cursos noprint" style="margin-bottom:14px"><button data-pltab="comunicados" aria-pressed="${U.plTab !== 'informe' && U.plTab !== 'cpp'}">Comunicados</button><button data-pltab="informe" aria-pressed="${U.plTab === 'informe'}">Formato del informe${modulo('calificaciones') ? '' : ' ' + CANDADO}</button>${formatosHab().map(k => `<button data-pltab="cpp" data-inst="${k}" aria-pressed="${U.plTab === 'cpp' && instActual() === k}">${esc(INST[k].boton)}</button>`).join('')}</div>`;

// Reduce el logo para que pese poco (se guarda junto al formato)
function leerLogo(file) {
  return new Promise((ok, mal) => {
    if (!file || !/^image\//.test(file.type)) return mal(new Error('Elige una imagen (PNG o JPG)'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 360 / img.width, 180 / img.height), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let d = cv.toDataURL('image/png'); if (d.length > 160000) d = cv.toDataURL('image/jpeg', 0.85);
      ok(d);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });
}

function actualizarWaInforme() {
  const e = estudiante(U.infEst), a = $('inf-wa'), tel = telefono(e?.telefono);
  if (a && tel) a.href = `https://wa.me/${tel}?text=${encodeURIComponent(textoInforme(e))}`;
}

// ---------- INFORME CON EL WORD DE LA INSTITUCIÓN ----------
const LIBS = {
  pizzip: 'https://cdn.jsdelivr.net/npm/pizzip@3.3.0/dist/pizzip.min.js',
  docxtemplater: 'https://cdn.jsdelivr.net/npm/docxtemplater@3.71.1/build/docxtemplater.min.js',
  jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
  docxpreview: 'https://cdn.jsdelivr.net/npm/docx-preview@0.4.1/dist/docx-preview.min.js',
};
const cargado = {};
const cargarScript = url => cargado[url] || (cargado[url] = new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = url; sc.onload = ok; sc.onerror = () => { delete cargado[url]; mal(new Error('No se pudo cargar una librería. Revisa tu internet.')); }; document.head.appendChild(sc); }));
const cargarWordLibs = async vista => { await cargarScript(LIBS.pizzip); await cargarScript(LIBS.docxtemplater); if (vista) { await cargarScript(LIBS.jszip); await cargarScript(LIBS.docxpreview); } };
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MARCADORES = [
  ['{institucion}', 'Nombre de la institución (de Mi perfil)'], ['{periodo}', 'Año lectivo (del formato del informe)'], ['{fecha}', 'Fecha de emisión'],
  ['{estudiante}', 'Apellidos y nombres del estudiante'], ['{curso}', 'Curso o paralelo'], ['{representante}', 'Representante legal'],
  ['{docente}', 'Tu nombre'], ['{firma}', 'Tu firma (de Mi perfil)'], ['{observaciones}', 'Observaciones escritas en el informe'],
  ['{promedio_general}', 'Promedio de todas las asignaturas'], ['{nota_minima}', 'Nota mínima para aprobar'],
  ['{#notas} … {/notas}', 'Repite la fila por cada asignatura. Dentro: {asignatura} {t1} {t2} {t3} {promedio} {escala} {escala_texto} {estado}'],
  ['{#comunicados} … {/comunicados}', 'Repite por cada comunicado. Dentro: {fecha} {tipo} {medio}'], ['{total_comunicados}', 'Cantidad de comunicados'],
];

function datosWord(d, obs, F = formato()) {
  const p = D.perfil;
  const ans = d.filas.map(f => f.an).filter(v => v != null);
  return {
    institucion: p.institucion || '', periodo: F.periodo || '', fecha: fechaLarga(), docente: p.nombre || '', firma: p.firma || p.nombre || '',
    estudiante: d.estudiante, curso: d.curso, representante: d.representante || '', observaciones: obs || '',
    nota_minima: f2(umbral()), promedio_general: ans.length ? f2(r2(prom(ans))) : '',
    notas: d.filas.map(f => { const c = cualitativa(f.an, F); return { asignatura: f.nombre, t1: f2(f.ts[0]), t2: f2(f.ts[1]), t3: f2(f.ts[2]), promedio: f2(f.an), escala: c?.sigla || '', escala_texto: c?.texto || '', estado: f.an == null ? '' : f.an < umbral() ? 'En riesgo' : 'Alcanza' }; }),
    comunicados: d.coms.map(h => { const dt = new Date(h.creado); return { fecha: `${dt.getDate()} ${MESES[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}`, tipo: h.nombre, medio: h.canal === 'whatsapp' ? 'WhatsApp' : 'Correo' }; }),
    total_comunicados: String(d.coms.length),
  };
}
const b64aBytes = b64 => { const bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
const bytesAb64 = bytes => { let s = ''; const a = new Uint8Array(bytes); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };

// Rellena la plantilla y devuelve el .docx en base64 (lanza un error claro si la plantilla tiene marcadores mal escritos)
function rellenarWord(b64, datos) {
  try {
    const doc = new window.docxtemplater(new PizZip(b64aBytes(b64)), { paragraphLoop: true, linebreaks: true, nullGetter: () => '' });
    doc.render(datos);
    return doc.getZip().generate({ type: 'base64', mimeType: MIME_DOCX, compression: 'DEFLATE' });
  } catch (e) {
    const errs = e?.properties?.errors || [e];
    const es = x => { const t = String(x.properties?.xtag ?? '').trim(), id = x.properties?.id;
      return ({ unclosed_tag: `el marcador «{${t}» no está cerrado (falta «}»)`, unopened_tag: `hay un «}» de más cerca de «${t}»`,
        unclosed_loop: `la repetición «{#${t}}» no tiene su cierre «{/${t}}»`, unopened_loop: `hay un cierre «{/${t}}» sin su inicio «{#${t}}»`,
        closing_tag_does_not_match_opening_tag: `un cierre no coincide con su inicio «{#${x.properties?.openingtag || t}}»`,
        duplicate_open_tag: `hay llaves dobles «{{» cerca de «${t}»`, duplicate_close_tag: `hay llaves dobles «}}» cerca de «${t}»` })[id] || x.properties?.explanation || x.message || 'error desconocido'; };
    throw new Error('Tu Word tiene marcadores con problemas: ' + errs.slice(0, 3).map(es).join(' · ') + '. Corrígelo en Word y súbelo de nuevo.');
  }
}
async function plantillaWordB64() {
  if (!D.word) return null;
  if (!D.word.archivo) { const r = await q(sb.from('plantillas_word').select('archivo').eq('id', D.word.id).single()); D.word.archivo = r.archivo; }
  return D.word.archivo;
}
const usaWord = () => false;   // opción «Usar el Word de mi institución» retirada

async function descargarB64(nombre, b64, mime) {
  if (window.ZauLinkApp?.guardarArchivo) { window.ZauLinkApp.guardarArchivo(nombre, b64, mime); return; }
  if (EN_APP) { toast('Actualiza la app de ZauLink para descargar archivos, o descárgalo desde la computadora.'); return; }
  const url = URL.createObjectURL(new Blob([b64aBytes(b64)], { type: mime })), a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Descargado: ' + nombre);
}
async function wordDeEstudiante(e) {
  await cargarWordLibs(); await cargarNotas(e.curso_id);
  const b64 = await plantillaWordB64();
  await descargarB64(limpiaNombreArchivo('Informe ' + e.nombre) + '.docx', rellenarWord(b64, datosWord(datosInforme(e), U.infObs?.[e.id] || $('inf-obs')?.value || '')), MIME_DOCX);
}
async function wordDelCurso(cursoId) {
  await cargarWordLibs(); await cargarNotas(cursoId);
  const b64 = await plantillaWordB64(), zip = new PizZip(), ests = estDe(cursoId);
  ests.forEach((e, i) => zip.file(String(i + 1).padStart(2, '0') + ' ' + limpiaNombreArchivo(e.nombre) + '.docx', rellenarWord(b64, datosWord(datosInforme(e), U.infObs?.[e.id] || '')), { base64: true }));
  await descargarB64(limpiaNombreArchivo('Informes ' + (curso(cursoId)?.nombre || '')) + '.zip', zip.generate({ type: 'base64', compression: 'DEFLATE' }), 'application/zip');
}
async function vistaWord() {
  const box = $('fmt-vista'); if (!box || !usaWord()) return;
  box.innerHTML = '<p class="sample">Preparando la vista previa de tu Word…</p>';
  try {
    await cargarWordLibs(true);
    const salida = rellenarWord(await plantillaWordB64(), datosWord(datosEjemplo(), 'Aquí van las observaciones del docente.', U.fmt ? mezclarFormato(U.fmt) : formato()));
    box.innerHTML = '<div id="word-vista" class="word-vista"></div>';
    await window.docx.renderAsync(new Blob([b64aBytes(salida)], { type: MIME_DOCX }), $('word-vista'), null, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true });
  } catch (e) { box.innerHTML = `<p class="nota">${esc(e.message)}</p>`; }
}
async function subirWord(file) {
  if (!/\.docx$/i.test(file.name)) throw new Error('Sube un archivo de Word moderno (.docx). Si tienes .doc, ábrelo en Word y usa «Guardar como» .docx.');
  if (file.size > 3 * 1024 * 1024) throw new Error('El archivo pesa más de 3 MB. Reduce el tamaño de los logos o imágenes.');
  await cargarWordLibs();
  const b64 = bytesAb64(await file.arrayBuffer());
  rellenarWord(b64, datosWord(datosEjemplo(), 'Prueba'));   // valida antes de guardar
  const fila = { nombre: file.name, archivo: b64, activa: true };
  const r = D.word ? await q(sb.from('plantillas_word').update(fila).eq('id', D.word.id).select('id,nombre,activa,creado').single())
                   : await q(sb.from('plantillas_word').insert(fila).select('id,nombre,activa,creado').single());
  D.word = { ...r, archivo: b64 };
}
function seccionWord() {
  return '';
}
function seccionWordAnterior() {
  const W = D.word;
  return `<div class="word-box">
   <b class="lbl">Usar el Word de mi institución</b>
   ${W ? `<p style="margin:0">✓ Archivo: <b>${esc(W.nombre)}</b></p>
     <label class="check"><input type="checkbox" id="w-activa" ${W.activa ? 'checked' : ''}> Usar este Word en los informes</label>
     <div class="row"><label class="subir" style="flex:1 1 200px">Cambiar archivo<input type="file" id="w-archivo" accept=".docx"></label><button type="button" class="sm" id="w-quitar">${U.armado === 'word' ? '¿Seguro? Toca otra vez' : 'Quitar'}</button></div>`
   : `<p class="sample" style="margin:0">Abre el Word oficial de tu institución, escribe los marcadores donde va cada dato y súbelo. ZauLink generará los informes en ese mismo formato.</p>
     <label class="subir">Subir mi Word (.docx)<input type="file" id="w-archivo" accept=".docx"></label>`}
   <div class="row"><a class="btn sm" href="/plantilla-informe-zaulink.docx" download>Descargar Word de ejemplo</a></div>
   <details><summary>Ver la lista de marcadores</summary><table class="mini marcadores"><tbody>${MARCADORES.map(([m, t]) => `<tr><td><code>${esc(m)}</code></td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>
   <p class="sample">Para la tabla de notas: en la primera celda de la fila escribe {#notas}{asignatura} y en la última celda {estado}{/notas}. ZauLink repite esa fila por cada asignatura.</p></details>
  </div>`;
}

// ---------- eventos ----------
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  const armados = ['c-borrar', 't-borrar', 't-reset', 'fmt-base', 'w-quitar'];
  if (U.armado && !armados.includes(b.id) && !d.dele && !d.delact && !d.delasig && !d.convanular && !d.quitarimp && !d.iedel && !d.icdel && !d.idquitar && b.id !== 'gm-desconectar') U.armado = '';
  if (b.id === 'salir') { await sb?.auth.signOut(); Object.assign(U, { estId: null, ex: {}, enviados: {}, ultimo: null, admin: null, tab: 'panel' }); colaWa.length = 0; pintarColaWa(); vLogin(); return; }
  if (b.id === 'reintentar') { cargarTodo(); return; }
  if (b.id === 'mas-abrir') { U.mas = !U.mas; $('mas').hidden = !U.mas; b.setAttribute('aria-expanded', U.mas); if (U.mas) $('mas').querySelector('button')?.focus(); return; }
  if (d.tab) { U.tab = d.tab; U.claveNueva = null; if (d.tab === 'admin') U.admin = null; render(); scrollTo(0, 0); return; }

  // Panel
  if (d.resvista) { U.resVista = d.resvista; vResumen(); return; }
  if (d.resfiltro) { U.resFiltro = d.resfiltro; vResumen(); return; }
  if (d.resorden) { U.resOrden = d.resorden; vResumen(); return; }
  if (d.resnuevo) { const e = estudiante(d.resnuevo); U.tab = 'panel'; U.cursoId = e.curso_id; U.estId = e.id; U.ultimo = null; render(); scrollTo(0, 0); return; }
  if (d.cursel) { U.cursoId = d.cursel; U.estId = null; U.ultimo = null; vPanel(); return; }
  if (d.send) { enviarCorreo(tipo(d.send)); return; }
  if (d.altri) { U.alTri = Number(d.altri); vPanel(); return; }
  if (d.alsend) {
    const [eid, aid, t] = d.alsend.split('|'); U.enviando = 'alerta'; vPanel();
    try { await enviarAlerta(estudiante(eid), aid, Number(t), false); U.ultimo = 'alerta'; U.ultimoTxt = 'Aviso enviado por correo.' + (telefono(estudiante(eid)?.telefono) ? ' Toca WhatsApp para enviarlo también por ahí.' : ''); }
    catch (err) { toast(errorTxt(err)); }
    U.enviando = null; vPanel(); return;
  }
  if (d.wa) { if (b.getAttribute('aria-disabled') === 'true') { ev.preventDefault(); return; } registrarWa(tipo(d.wa)); return; }
  if (d.ver) { U.ver = U.ver === d.ver ? null : d.ver; vPanel(); return; }
  if (d.dia && d.t) { exDe(d.t).fecha_reunion = diaRapido(d.dia); vPanel(); return; }
  if (d.hora && d.t) { const x = exDe(d.t); x.horas = HORAS.filter(h => h === d.hora ? !x.horas.includes(h) : x.horas.includes(h)); vPanel(); return; }

  // Calificaciones
  if (b.id === 'n-plantilla') { b.disabled = true; try { await descargarPlantillaNotas(); } catch (e) { toast(e.message || 'No se pudo crear la plantilla'); } b.disabled = false; return; }
  if (b.id === 'n-importar') { b.disabled = true; try { await importarNotas(); } catch (e) { toast(errorTxt(e)); b.disabled = false; } return; }
  if (b.id === 'n-cancelar') { U.nArchivo = null; vNotas(); return; }
  if (d.ncurso) { U.nCurso = d.ncurso; U.nArchivo = null; U.mejAbierta = null; U.pegData = null; U.pegTxt = ''; vNotas(); return; }
  if (d.ntri) { U.nTri = d.ntri === 'A' ? 'A' : Number(d.ntri); U.mejAbierta = null; if (U.nTri === 'A') U.nArchivo = null; vNotas(); return; } // el archivo elegido se aplica al trimestre visible
  if (d.nasec) { U.naSec = d.nasec === 'S' ? 'S' : Number(d.nasec); const v = $('na-nombre')?.value; vNotas(); if ($('na-nombre')) { $('na-nombre').value = v || ''; $('na-nombre').focus(); } return; }
  if (d.nasug) { const n = $('na-nombre'); if (n) { const ya = actsDe(U.nCurso, U.nAsig, U.nTri).filter(x => norm(x.nombre).startsWith(norm(d.nasug))).length; n.value = d.nasug + (ya ? ' ' + (ya + 1) : ''); n.focus(); } return; }
  if (d.addref) {
    const k = Number(d.addref), base = actsDe(U.nCurso, U.nAsig, U.nTri);
    const [x] = await insertarActs([{ curso_id: U.nCurso, asignatura_id: U.nAsig, trimestre: U.nTri, tipo: 'formativa', parcial: k, refuerzo: true, nombre: 'Refuerzo pedagógico', fecha: iso(new Date()), orden: Math.max(0, ...base.filter(a => secDe(a) === k).map(a => a.orden || 0)) + 1 }]);
    D.actividades.push(x); vNotas(); return;
  }
  if (d.addrefi) {
    const bs = D.actividades.find(a => a.id === d.addrefi); if (!bs) return;
    const [x] = await insertarActs([{ curso_id: bs.curso_id, asignatura_id: bs.asignatura_id, trimestre: bs.trimestre, tipo: 'formativa', parcial: secDe(bs), refuerzo: true, refuerzo_de: bs.id, nombre: nombreRefDe(bs), fecha: iso(new Date()), orden: bs.orden }]);
    D.actividades.push(x); vNotas(); return;
  }
  if (d.siee) { await copiarSIEE(d.siee); return; }
  if (d.cita) { const [id, est] = d.cita.split('|'); if (est === 'asistio') { U.citaAc = id; render(); setTimeout(() => $('cita-acuerdos')?.focus(), 30); return; } b.disabled = true; await marcarCita(id, est); render(); return; }
  if (d.citaok) { b.disabled = true; await marcarCita(d.citaok, 'asistio', $('cita-acuerdos')?.value.trim() || ''); U.citaAc = null; render(); return; }
  if (d.citacancel) { U.citaAc = null; render(); return; }
  if (d.reprog) {
    const c = D.citas.find(x => x.id === d.reprog), e = c && estudiante(c.estudiante_id); if (!e) return;
    U.reprog = { id: c.id, est: e.id }; U.tab = 'panel'; U.cursoId = e.curso_id; U.estId = e.id; if (c.asignatura) U.asig = c.asignatura;
    render(); const t = D.tipos.find(x => x.nombre === c.motivo); setTimeout(() => document.querySelector(`[data-send="${t?.id}"]`)?.scrollIntoView({ block: 'center' }), 50);
    toast('Elige la nueva fecha y hora y envía la convocatoria: la cita anterior quedará como reprogramada.'); return;
  }
  if (d.atimportar) { b.disabled = true; b.textContent = 'Trayendo…'; try { await importarConvocatorias(); } catch (err) { toast(errorTxt(err)); } vAtencion(); return; }
  if (d.atnuevo) { U.atNuevo = d.atnuevo === '1'; render(); return; }
  if (d.atdoc) { if (!esPro()) { vBloqueado('atencion'); scrollTo(0, 0); return; } U.atDoc = d.atdoc; render(); scrollTo(0, 0); return; }
  if (d.atvolver) { U.atDoc = null; render(); return; }
  if (d.atimprimir) { setTimeout(() => { if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); }, 100); return; }
  if (d.atinst) { const e = estudiante(d.atinst); if (!e) return; const s0 = cppEstado(); s0.curso = e.curso_id; s0.est = e.id; U.tab = 'plantillas'; U.plTab = 'cpp'; U.cppSub = null; try { await cppAutollenar(); } catch {} render(); scrollTo(0, 0); return; }
  if (d.pegar) { U.pegar = d.pegar === '1' && !U.pegar; U.pegData = null; U.pegTxt = ''; U.mejAbierta = null; vNotas(); return; }
  if (b.id === 'peg-guardar') { b.disabled = true; await guardarPegado(); return; }
  if (d.quitarimp) {
    if (U.armado !== 'imp') { U.armado = 'imp'; vNotas(); setTimeout(() => { if (U.armado === 'imp') { U.armado = null; } }, 6000); return; }
    U.armado = null;
    try { await q(sb.from('notas_trimestre').delete().in('estudiante_id', estDe(U.nCurso).map(e => e.id)).eq('asignatura_id', U.nAsig).eq('trimestre', U.nTri)); }
    catch (err) { toast(errorTxt(err)); return; }
    [...D.ntri[U.nCurso].keys()].filter(k => k.startsWith(U.nAsig + '|' + U.nTri + '|')).forEach(k => D.ntri[U.nCurso].delete(k));
    toast('Notas traídas de Excel quitadas'); vNotas(); return;
  }
  if (d.mej) { U.mejAbierta = U.mejAbierta === d.mej ? null : d.mej; vNotas(); $('mejpanel')?.scrollIntoView({ block: 'nearest' }); return; }
  if (b.id === 'mej-guardar') { b.disabled = true; await guardarMejora(false); return; }
  if (b.id === 'mej-quitar') { b.disabled = true; await guardarMejora(true); return; }
  if (b.id === 'mej-cerrar') { U.mejAbierta = null; vNotas(); return; }
  if (d.delact) {
    if (U.armado !== 'act' + d.delact) { U.armado = 'act' + d.delact; vNotas(); return; }
    const refI = D.actividades.find(x => x.id === d.delact) && refDeInsumo(D.actividades.find(x => x.id === d.delact));
    if (refI) { await q(sb.from('actividades').delete().eq('id', refI.id)); D.actividades = D.actividades.filter(x => x.id !== refI.id); }
    await q(sb.from('actividades').delete().eq('id', d.delact));
    D.actividades = D.actividades.filter(x => x.id !== d.delact); for (const k of [...(D.notas[U.nCurso]?.keys() || [])]) if (k.startsWith(d.delact + '|')) D.notas[U.nCurso].delete(k);
    U.armado = ''; toast('Actividad eliminada'); vNotas(); return;
  }
  if (d.alerta) { const [eid, aid, t] = d.alerta.split('|'); b.disabled = true; try { await enviarAlerta(estudiante(eid), aid, Number(t), false); } catch (err) { toast(errorTxt(err)); } pintarRiesgo(); return; }
  if (d.alertawa) { if (b.getAttribute('aria-disabled') === 'true') { ev.preventDefault(); return; } const [eid, aid, t] = d.alertawa.split('|'); alertaWa(estudiante(eid), aid, Number(t)); return; }
  if (d.informe) { abrirInforme(d.informe); return; }
  if (b.id === 'inf-word' || b.id === 'n-wordzip') {
    b.disabled = true; const txt = b.textContent; b.textContent = 'Generando…';
    try { if (b.id === 'inf-word') await wordDeEstudiante(estudiante(U.infEst)); else await wordDelCurso(U.nCurso); } catch (e) { toast(e.message || 'No se pudo generar el Word'); }
    b.disabled = false; b.textContent = txt; return;
  }
  if (b.id === 'w-quitar') {
    if (U.armado !== 'word') { U.armado = 'word'; vFormatoInforme(); return; }
    await q(sb.from('plantillas_word').delete().eq('id', D.word.id)); D.word = null; U.armado = ''; toast('Se quitó tu Word; se usará el formato de ZauLink'); vFormatoInforme(); return;
  }
  if (b.id === 'rep-todos' && !modulo('reportes')) { U.volverPl = 'resumen'; vBloqueado('reportes'); scrollTo(0, 0); return; }
  if (d.vermsg) {
    U.abiertos = U.abiertos || {}; U.abiertos[d.vermsg] = !U.abiertos[d.vermsg]; vResumen();
    if (U.abiertos[d.vermsg]) { try { await cargarTextos([d.vermsg]); } catch (e) { toast(errorTxt(e)); } if (U.tab === 'resumen') vResumen(); }
    return;
  }
  if (d.repest || b.id === 'rep-todos') {
    U.repDesde = $('rep-desde')?.value || ''; U.repHasta = $('rep-hasta')?.value || '';
    U.repTextos = !!$('rep-textos')?.checked;
    if (U.repTextos) {
      const c = curso(U.resCurso), ests = d.repest ? [d.repest] : estDe(c?.id).map(x => x.id);
      b.disabled = true; toast('Preparando los mensajes…');
      try { await cargarTextos(D.coms.filter(h => ests.includes(h.estudiante_id)).map(h => h.id)); } catch (e) { toast(errorTxt(e)); }
      b.disabled = false;
    }
    if (U.repDesde && U.repHasta && U.repDesde > U.repHasta) { toast('La fecha «Desde» debe ser anterior a «Hasta»'); return; }
    U.repModo = d.repest ? 'estudiante' : 'todos'; U.repEst = d.repest || null; U.tab = 'reporte'; render(); scrollTo(0, 0); return;
  }
  if (b.id === 'rep-generar') { U.repModo = 'curso'; U.repDesde = $('rep-desde').value; U.repHasta = $('rep-hasta').value; if (U.repDesde && U.repHasta && U.repDesde > U.repHasta) { toast('La fecha «Desde» debe ser anterior a «Hasta»'); return; } U.tab = 'reporte'; render(); scrollTo(0, 0); return; }
  if (d.volverres) { U.tab = 'resumen'; render(); return; }
  if (b.id === 'rep-imprimir') { if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); return; }
  if (d.colawa) { const x = colaWa.shift(); if (x) alertaWa(estudiante(x.estId), x.a, x.t); setTimeout(pintarColaWa, 0); return; }
  if (d.colaomitir) { colaWa.shift(); pintarColaWa(); return; }

  // Formato del informe
  if (d.pltab) { U.plTab = d.pltab; if (d.inst && d.inst !== instActual()) { U.inst = d.inst; U.cpp = null; U.convSel = {}; } vPlantillas(); scrollTo(0, 0); return; }
  if (b.id === 'gm-conectar') {
    b.disabled = true; b.textContent = 'Abriendo Google…';
    try { const r = await api('/api/gmail', { accion: 'conectar', app: EN_APP }); location.href = r.url; } catch (e) { toast(errorTxt(e)); b.disabled = false; b.textContent = 'Conectar mi Gmail'; }
    return;
  }
  if (b.id === 'gm-desconectar') {
    if (U.armado !== 'gm') { U.armado = 'gm'; b.textContent = '¿Seguro? Toca otra vez'; return; }
    U.armado = '';
    try { await api('/api/gmail', { accion: 'desconectar' }); await cargarCorreo(); toast('Gmail desconectado'); } catch (e) { toast(errorTxt(e)); }
    vPerfil(); return;
  }
  if (b.id === 'pf-quitarfirma') { if (await guardarFirma({ firma_img: null, usar_firma: false })) toast('Firma quitada'); vPerfil(); return; }
  if (d.cppsub) { U.cppSub = d.cppsub; U.convOtra = null; vCPP(); return; }
  if (d.convir) { const f = fmtDe(convPendientes()[0]); if (f !== instActual()) { U.inst = f; U.cpp = null; } U.tab = 'plantillas'; U.plTab = 'cpp'; U.cppSub = 'conv'; U.convOtra = null; render(); scrollTo(0, 0); return; }
  if (d.convadd) { await agregarConv(tipo(d.convadd), alumno()); vPanel(); return; }
  if (d.convanular) {
    if (U.armado !== 'anular' + d.convanular) { U.armado = 'anular' + d.convanular; b.textContent = '¿Seguro? Toca otra vez'; return; }
    U.armado = '';
    try { await q(sb.from('convocatorias').update({ token: null }).eq('id', d.convanular)); const c = D.convs.find(x => x.id === d.convanular); if (c) c.token = null; toast('Enlace anulado: ya no se puede abrir'); } catch (e) { toast(errorTxt(e)); }
    vConvocatorias(); return;
  }
  if (d.convdel) { try { await q(sb.from('convocatorias').delete().eq('id', d.convdel)); D.convs = D.convs.filter(c => c.id !== d.convdel); } catch (e) { toast(errorTxt(e)); } vConvocatorias(); return; }
  if (d.convotra) { U.convOtra = D.convs.find(c => c.id === d.convotra); U.convPreguntar = false; vConvocatorias(); imprimirConv(); return; }
  if (b.id === 'conv-imprimir') { U.convOtra = null; U.convPreguntar = true; vConvocatorias(); imprimirConv(); return; }
  if (b.id === 'conv-nomarcar') { U.convPreguntar = false; vConvocatorias(); return; }
  if (b.id === 'conv-marcar') {
    const ids = convDeInst(convPendientes()).filter(c => U.convSel[c.id]).map(c => c.id);
    try { if (ids.length) await q(sb.from('convocatorias').update({ impresa: true }).in('id', ids)); D.convs.forEach(c => { if (ids.includes(c.id)) c.impresa = true; }); toast('Listo: ' + ids.length + ' marcada(s) como impresas'); } catch (e) { toast(errorTxt(e)); }
    U.convPreguntar = false; vConvocatorias(); return;
  }
  if (d.cppaddf) {
    const m = d.cppaddf, f = $('cppf-' + m)?.value, h = $('cpph-' + m)?.value || '';
    if (!f) { toast('Elige la fecha'); return; }
    const l = (U.cpp.fechas = U.cpp.fechas || {})[m] = U.cpp.fechas[m] || [];
    if (!l.some(x => x.f === f && x.h === h)) l.push({ f, h });
    l.sort((x, y) => (x.f + x.h).localeCompare(y.f + y.h)); vCPP(); return;
  }
  if (d.cppdelf) { const [m, i] = d.cppdelf.split('|'); U.cpp.fechas[m].splice(Number(i), 1); vCPP(); return; }
  if (d.cppquitar != null && U.cpp?.fotos) { U.cpp.fotos.splice(Number(d.cppquitar), 1); cppActualizarLineaFotos(); vCPP(); return; }
  if (d.cppcurso) { U.cpp.curso = d.cppcurso; U.cpp.est = ''; U.cpp.fotos = []; vCPP(); return; }
  if (b.id === 'cpp-auto') { await cppAutollenar(); vCPP(); toast('Textos generados de nuevo'); return; }
  if (b.id === 'cpp-ver') { cppVista(false); return; }
  if (b.id === 'nom-buscar') { b.disabled = true; b.textContent = 'Buscando…'; await nomBuscar(); vNomina(); return; }
  if (b.id === 'nom-agregar') {
    const s = nomEstado(), est = $('nom-aest')?.value, asig = $('nom-aasig')?.value || '';
    if (!est) { toast('Elige el estudiante'); return; }
    const k = nomClave(est, asig);
    if (s.filas.some(f => f.k === k)) { toast('Ya está en la nómina con esa asignatura'); return; }
    const e = estudiante(est); let nota = null;
    if (modulo('calificaciones')) { try { await cargarNotas(e.curso_id); nota = promTri(e.curso_id, asig, s.tri, est)?.p ?? null; } catch {} }
    const gn = grupoDe(e)?.n || '';
    s.filas.push({ k, est, asig, nota, bajo: nota != null && nota < umbral(), socio: /vulnerab|socioemoc/i.test(gn), nee: !!gn && !/vulnerab|socioemoc/i.test(gn), otros: '' }); nomOrdenar(); vNomina(); toast('Agregado: ' + e.nombre); return;
  }
  if (d.nomquitar) { U.nom.filas = U.nom.filas.filter(f => f.k !== d.nomquitar); vNomina(); return; }
  if (b.id === 'nom-ver') { cppVista(false, nomWord); return; }
  if (b.id === 'nom-imprimir') { cppVista(true, nomWord); return; }
  if (b.id === 'nom-word') { try { await descargarB64(limpiaNombreArchivo('Nómina refuerzo pedagógico ' + nomEstado().fecha) + '.docx', await nomWord(), MIME_DOCX); } catch (e) { toast(e.message || 'No se pudo generar el Word'); } return; }
  if (b.id === 'cpp-imprimir') { cppVista(true); return; }
  if (b.id === 'cpp-word') {
    try { const e = estudiante(U.cpp.est); await descargarB64(limpiaNombreArchivo((esSucre() ? 'Informe de novedad ' : 'Reporte al tutor ') + e.nombre) + '.docx', await cppWord(), MIME_DOCX); } catch (e) { toast(e.message || 'No se pudo generar el Word'); }
    return;
  }
  if (d.plinforme) { U.tab = 'plantillas'; U.plTab = 'informe'; render(); scrollTo(0, 0); return; }
  if (U.fmt && (d.quitarlogo || d.agregaresc || d.esc2026 || d.quitaresc || d.agregarfir || d.quitarfir || d.varinf || b.id === 'fmt-base')) {
    const F = U.fmt;
    if (d.quitarlogo) F[d.quitarlogo] = '';
    if (d.agregaresc) F.escala.push({ min: 0, sigla: '', texto: '' });
    if (d.esc2026) F.escala = ESCALA_2026();
    if (d.quitaresc) F.escala.splice(Number(d.quitaresc), 1);
    if (d.agregarfir) F.firmas.push({ nombre: '', cargo: '' });
    if (d.quitarfir) F.firmas.splice(Number(d.quitarfir), 1);
    if (d.varinf) {
      const ta = app.querySelector(`textarea[data-fmt="${U.fmtFoco}"]`) || app.querySelector('textarea[data-fmt="intro"]'), ins = `{${d.varinf}}`, s0 = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, s0) + ins + ta.value.slice(ta.selectionEnd ?? s0); F[ta.dataset.fmt] = ta.value; ta.focus(); ta.selectionStart = ta.selectionEnd = s0 + ins.length;
      U.fmtCambios = true; refrescarVista(); return;
    }
    if (b.id === 'fmt-base') { if (U.armado !== 'fmt') { U.armado = 'fmt'; vFormatoInforme(); return; } U.fmt = FORMATO_BASE(); U.armado = ''; }
    U.fmtCambios = true; vFormatoInforme(); return;
  }
  if (d.volver) { U.tab = U.infVolver || 'notas'; render(); return; }
  if (b.id === 'inf-imprimir') { app.querySelectorAll('details.inf-det').forEach(x => x.open = true); if (window.ZauLinkApp?.imprimir) window.ZauLinkApp.imprimir(); else window.print(); return; }
  if (b.id === 'inf-correo') {
    const e = estudiante(U.infEst); b.disabled = true;
    try { const r = await api('/api/enviar', { estudiante_id: e.id, tipo_nombre: 'Informe académico', asunto: `Informe académico - ${e.nombre} (${curso(e.curso_id)?.nombre || ''})`, cuerpo: textoInforme(e) });
      if (!r.repetido) D.coms.unshift({ id: r.id || 'tmp' + Date.now(), estudiante_id: e.id, curso_id: e.curso_id, tipo_id: null, tipo_nombre: 'Informe académico', canal: 'correo', destino: r.destino, creado: new Date().toISOString() });
      toast(r.repetido ? 'Este informe ya se envió hace poco' : 'Informe enviado a ' + r.destino); } catch (err) { toast(errorTxt(err)); }
    b.disabled = false; return;
  }
  if (b.id === 'inf-wa') {
    if (b.getAttribute('aria-disabled') === 'true') { ev.preventDefault(); return; }
    actualizarWaInforme(); const e = estudiante(U.infEst);
    sb.from('comunicados').insert({ estudiante_id: e.id, curso_id: e.curso_id, tipo_nombre: 'Informe académico', asunto: 'Informe académico', cuerpo: textoInforme(e), canal: 'whatsapp', destino: '+' + telefono(e.telefono) }).select('id,estudiante_id,curso_id,tipo_id,tipo_nombre,canal,destino,creado').single().then(({ data }) => data && D.coms.unshift(data));
    return;
  }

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
  if (b.id === 'c-subir') {
    b.disabled = true;
    try { await importar(leerNomina(U.archivo.hojas[U.archivo.hoja]).estudiantes); U.archivo = null; vCursos(); } catch { b.disabled = false; }
    return;
  }
  if (b.id === 'c-cancelar') { U.archivo = null; vCursos(); return; }
  if (d.delasig) {
    if (U.armado !== 'a' + d.delasig) { U.armado = 'a' + d.delasig; toast('Toca ✕ otra vez para eliminar la asignatura y todas sus calificaciones'); return; }
    await q(sb.from('asignaturas').delete().eq('id', d.delasig)); D.asignaturas = D.asignaturas.filter(a => a.id !== d.delasig);
    D.actividades = D.actividades.filter(x => x.asignatura_id !== d.delasig); D.notas = {}; U.armado = ''; vCursos(); return;
  }

  // Plantillas
  if (d.ted) { U.tipoEd = d.ted; vPlantillas(); return; }
  if (b.id === 't-nuevo' && tiposPropios() >= limiteTipos()) {
    if (esPro()) { toast(`Llegaste al máximo de ${limiteTipos()} plantillas propias. Edita o elimina alguna para crear otra.`); return; }
    toast(`Llegaste a tus ${limiteTipos()} plantillas propias del plan Básico. Con el plan Pro creas las que necesites.`); U.volverPl = true; vBloqueado('tipos'); scrollTo(0, 0); return;
  }
  if (d.verpro) { U.volverPl = false; vBloqueado('calificaciones'); $('app').querySelector('h2').textContent = 'Plan Pro'; scrollTo(0, 0); return; }
  if (d.volverpl) { const a = U.volverPl; U.volverPl = false; if (a === 'resumen') vResumen(); else vPlantillas(); return; }
  if (b.id === 't-nuevo') {
    const t = await q(sb.from('tipos_comunicado').insert({ nombre: 'Nuevo comunicado', asunto: 'Comunicado - {estudiante} ({curso})', cuerpo: 'Estimado/a {representante}:\n\nReciba un cordial saludo.\n\n\n\nAtentamente,\n{firma}', campos: [], orden: D.tipos.length + 1 }).select().single());
    D.tipos.push(t); U.tipoEd = t.id; vPlantillas(); $('t-nombre').select(); return;
  }
  if (b.id === 't-guardar') {
    const t = tipo(U.tipoEd);
    const cambios = { nombre: $('t-nombre').value.trim() || 'Sin nombre', asunto: $('t-asunto').value, cuerpo: $('t-cuerpo').value };
    cambios.campos = [...new Set([...[...app.querySelectorAll('[data-campo]')].filter(x => x.checked).map(x => x.dataset.campo), ...usados(cambios)])];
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
  if (d.var) { const ta = $('t-cuerpo'), ins = `{${d.var}}`, s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + ins + ta.value.slice(ta.selectionEnd ?? s); ta.focus(); ta.selectionStart = ta.selectionEnd = s + ins.length; ta.dispatchEvent(new Event('input', { bubbles: true })); return; }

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
    if (f.id === 'f-est') {
      const nombre = $('ne-nombre').value.trim().replace(/\s+/g, ' ').toUpperCase();
      if (nombre.length < 3) { toast('Escribe los apellidos y nombres del estudiante'); $('ne-nombre').focus(); return; }
      if (estDe(U.curEd).some(e => norm(e.nombre) === norm(nombre))) { toast('Ese estudiante ya está en este curso'); $('ne-nombre').focus(); return; }
      const correo = $('ne-correo').value.trim();
      if (correo && !correoOk(correo)) { toast('Revisa el correo: no parece válido'); $('ne-correo').focus(); return; }
      const e = await q(sb.from('estudiantes').insert({ curso_id: U.curEd, nombre, representante: $('ne-rep').value.trim(), correo, telefono: $('ne-tel').value.trim() }).select().single());
      D.estudiantes.push(e); toast('✓ ' + nombre + ' guardado'); vCursos();
      const ok = app.querySelector(`[data-ok="${e.id}"]`); if (ok) { ok.textContent = '✓ Guardado'; app.querySelector(`tr[data-e="${e.id}"]`)?.classList.add('recien'); }
      $('ne-nombre')?.focus(); return;
    }
    if (f.id === 'f-formato') {
      const F = JSON.parse(JSON.stringify(U.fmt));
      F.escala = F.escala.map(x => ({ min: Number(String(x.min).replace(',', '.')), sigla: String(x.sigla || '').trim(), texto: String(x.texto || '').trim() })).filter(x => isFinite(x.min) && (x.sigla || x.texto)).sort((a, b) => b.min - a.min);
      F.firmas = F.firmas.map(x => ({ nombre: String(x.nombre || '').trim(), cargo: String(x.cargo || '').trim() })).filter(x => x.nombre || x.cargo);
      await q(sb.from('perfiles').update({ formato_informe: F }).eq('id', D.perfil.id));
      D.perfil.formato_informe = F; U.fmt = JSON.parse(JSON.stringify(mezclarFormato(F))); U.fmtCambios = false; toast('Formato del informe guardado'); vFormatoInforme(); return;
    }
    if (f.id === 'f-atencion') {
      const est = $('at-est').value; if (!est) { toast('Elige el estudiante'); return; }
      const fila = await q(sb.from('citas').insert({ estudiante_id: est, fecha: $('at-fecha').value || iso(new Date()), hora: $('at-hora').value || '', motivo: $('at-motivo').value.trim(), acuerdos: $('at-acuerdos').value.trim(), estado: 'asistio', origen: 'manual' }).select().single());
      D.citas.unshift(fila); U.atNuevo = false; toast('✓ Atención registrada'); vAtencion(); return;
    }
    if (f.id === 'f-act') {
      const nombre = $('na-nombre').value.trim(); if (!nombre) return;
      const sec = U.naSec || 1;
      const [a] = await insertarActs([{ curso_id: U.nCurso, asignatura_id: U.nAsig, trimestre: U.nTri, tipo: sec === 'S' ? 'sumativa' : 'formativa', parcial: sec === 'S' ? null : sec, nombre, fecha: $('na-fecha').value || iso(new Date()), orden: actsDe(U.nCurso, U.nAsig, U.nTri).length + 1 }]);
      D.actividades.push(a); vNotas(); app.querySelector(`input.nota[data-act="${a.id}"]`)?.focus(); return;
    }
    if (f.id === 'f-asig') {
      const n = $('nueva-asig').value.trim(); if (!n) return;
      const a = await q(sb.from('asignaturas').insert({ nombre: n, orden: D.asignaturas.length + 1 }).select().single());
      D.asignaturas.push(a); vCursos(); $('nueva-asig').focus();
    }
    if (f.id === 'f-perfil') {
      const cambios = {}; ['nombre', 'firma', 'institucion', 'lugar', 'correo_respuesta', 'pais'].forEach(k => cambios[k] = $('pf-' + k).value.trim());
      if ($('pf-telefono') && 'telefono' in D.perfil) cambios.telefono = $('pf-telefono').value.trim();
      if ($('pf-jornada')) { lsSet('jornada', $('pf-jornada').value); if ('jornada' in D.perfil) cambios.jornada = $('pf-jornada').value; if (U.cpp) U.cpp.jornada = $('pf-jornada').value; }
      const num = (k, min, max, def) => { const v = Number(String($('pf-' + k).value).replace(',', '.')); return isFinite(v) && v >= min && v <= max ? v : def; };
      if ($('pf-umbral')) { cambios.umbral = num('umbral', 1, 10, 7); if (!$('pf-peso_formativa').disabled) cambios.peso_formativa = num('peso_formativa', 0, 100, 70); if ($('pf-fiscal')) { cambios.fiscal = $('pf-fiscal').checked; if ($('pf-refuerzo_modo')) cambios.refuerzo_modo = $('pf-refuerzo_modo').value; } cambios.alerta_min_notas = Math.round(num('alerta_min_notas', 1, 20, 2)); cambios.alerta_auto = $('pf-alerta_auto').checked; }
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
  if (id === 'pf-fiscal') { const w = $('pf-peso_formativa'); if (w) { w.disabled = el.checked; if (el.checked) w.value = 70; } return; }
  if (id === 'p-est') { U.estId = el.value || null; U.ultimo = null; U.ver = null; vPanel(); return; }
  if (id === 'p-asig') { U.asig = el.value; vPanel(); return; }
  if (id === 'cpp-est') { U.cpp.fotos = []; U.cpp.est = el.value; U.cpp.edad = el.value ? lsGet('edad_' + el.value) : ''; if (el.value) await cppAutollenar(); vCPP(); return; }
  if (id === 'cpp-asig') { U.cpp.asig = el.value; if (U.cpp.est) await cppAutollenar(); vCPP(); return; }
  if (id === 'cpp-archivos' && el.files?.length) {
    const s = U.cpp; s.fotos = s.fotos || [];
    const libres = CPP_MAX_FOTOS - s.fotos.length, files = [...el.files].slice(0, libres);
    if (el.files.length > libres) toast(`Solo se agregaron ${libres} foto(s): el máximo es ${CPP_MAX_FOTOS}.`);
    toast('Preparando fotos…');
    for (const f of files) { try { s.fotos.push(await reducirFoto(f)); } catch (e) { toast(e.message); } }
    cppActualizarLineaFotos(); vCPP(); return;
  }
  if (id === 'pf-firmaimg' && el.files?.[0]) {
    toast('Preparando tu firma…');
    try { const img = await procesarFirma(el.files[0]); if (await guardarFirma({ firma_img: img, usar_firma: true })) toast('Firma guardada'); } catch (e) { toast(e.message); }
    vPerfil(); return;
  }
  if (id === 'gm-activo') { try { await api('/api/gmail', { accion: 'pausar', activo: el.checked }); U.correo.activo = el.checked; toast(el.checked ? 'Tus correos saldrán desde tu Gmail' : 'En pausa: los correos salen desde ZauLink'); } catch (e) { toast(errorTxt(e)); } vPerfil(); return; }
  if (id === 'pf-usarfirma') { await guardarFirma({ usar_firma: el.checked }); vPerfil(); return; }
  if (id === 'nom-asig') { U.nom.asig = el.value; return; }
  if (id === 'nom-tri') { U.nom.tri = Number(el.value); return; }
  if (id === 'nom-fecha') { U.nom.fecha = el.value || iso(new Date()); vNomina(); return; }
  if (id === 'nom-titulo') { U.nom.titulo = el.value.trim(); lsSet('titulo_nom', U.nom.titulo); vNomina(); return; }
  if (id === 'nom-acurso') { U.nom.aCurso = el.value; vNomina(); return; }
  if (el.dataset?.nomcurso) { U.nom.cursos[el.dataset.nomcurso] = el.checked; return; }
  if (el.dataset?.nomchk) { const [k, m] = el.dataset.nomchk.split(/\|(?=[a-z]+$)/); const f = U.nom.filas.find(x => x.k === k); if (f) f[m] = el.checked; return; }
  if (id === 'cpp-jornada') { U.cpp.jornada = el.value; return; }
  if (id === 'cpp-fecha') { U.cpp.fecha = el.value || iso(new Date()); return; }
  if (el.dataset.convsel) { U.convSel[el.dataset.convsel] = el.checked; vConvocatorias(); return; }
  if (el.dataset.cppm) { cppMarcar(el.dataset.cppm, el.checked); vCPP(); return; }
  if (el.dataset.cppa) {
    const k = el.dataset.cppa, linea = `• ${k}.`; U.cpp.acciones[k] = el.checked;
    const lineas = U.cpp.accTxt ? U.cpp.accTxt.split('\n') : [];
    U.cpp.accTxt = el.checked ? (lineas.includes(linea) ? lineas : [linea, ...lineas]).join('\n') : lineas.filter(x => x !== linea).join('\n');
    if ($('cpp-acc')) $('cpp-acc').value = U.cpp.accTxt; return;
  }
  if (el.dataset.k && el.dataset.t) { exDe(el.dataset.t)[el.dataset.k] = el.value; vPanel(); return; }
  if (id === 'rep-textos') { U.repTextos = el.checked; return; }
  if (id === 'res-curso') { U.resCurso = el.value; U.resEst = null; U.resAb = null; vResumen(); return; }
  if (id === 'res-est') { U.resEst = el.value || null; U.resAb = el.value || null; vResumen(); return; }
  if (id === 'n-asig') { U.nAsig = el.value; U.mejAbierta = null; vNotas(); return; }
  if (id === 'w-archivo' && el.files?.[0]) {
    toast('Revisando tu Word…');
    try { await subirWord(el.files[0]); toast('✓ Word guardado. Revisa la vista previa.'); } catch (e) { toast(e.message || 'No se pudo usar ese Word'); }
    vFormatoInforme(); return;
  }
  if (id === 'w-activa') { await q(sb.from('plantillas_word').update({ activa: el.checked }).eq('id', D.word.id)); D.word.activa = el.checked; vFormatoInforme(); return; }
  if (id === 'n-hoja') { U.nArchivo.hoja = el.value; vNotas(); return; }
  if (id === 'n-archivo' && el.files?.[0]) {
    const f = el.files[0];
    try {
      await cargarXLSX();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const hojas = {}; wb.SheetNames.forEach(n => hojas[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }));
      const hoja = wb.SheetNames.find(n => !leerNotas(hojas[n]).error) || wb.SheetNames[0];
      U.nArchivo = { nombre: f.name, hojas, hoja }; vNotas(); app.querySelector('#n-importar,#n-cancelar')?.scrollIntoView({ block: 'center' });
    } catch (e) { toast(e.message || 'No pude leer ese archivo'); }
    return;
  }
  if (el.dataset?.logo && el.files?.[0]) { try { U.fmt[el.dataset.logo] = await leerLogo(el.files[0]); U.fmtCambios = true; vFormatoInforme(); } catch (e) { toast(e.message); } return; }
  if (el.dataset?.sup) { guardarSupletorio(el); return; }
  if (id === 'atf-curso') { U.atF.curso = el.value; U.atF.est = ''; vAtencion(); return; }
  if (id === 'atf-est') { U.atF.est = el.value; vAtencion(); return; }
  if (id === 'atf-estado') { U.atF.estado = el.value; vAtencion(); return; }
  if (id === 'at-curso') { U.atCur = el.value; vAtencion(); return; }
  if (el.dataset?.imp) { guardarImportada(el); return; }
  if (el.dataset?.pegmapa != null && U.pegData) { U.pegData.mapa[Number(el.dataset.pegmapa)] = Number(el.value); vNotas(); return; }
  if (id === 'peg-archivo' && el.files?.[0]) {
    try { await cargarXLSX(); const wb = XLSX.read(await el.files[0].arrayBuffer(), { type: 'array' });
      const hoja = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' })).find(h => analizarPegado(h) && !analizarPegado(h).error) || XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
      U.pegTxt = ''; U.pegData = analizarPegado(hoja) || { error: 'El archivo está vacío.' }; }
    catch (e) { U.pegData = { error: e.message || 'No se pudo leer el archivo' }; }
    vNotas(); return;
  }
  if (el.classList?.contains('nota')) { guardarNota(el); return; }
  if (id === 'n-nivel') {
    const cu = curso(U.nCurso), antes = cu?.nivel;
    try { await q(sb.from('cursos').update({ nivel: el.value }).eq('id', U.nCurso)); cu.nivel = el.value; toast('Nivel del curso guardado'); }
    catch (err) { toast(/nivel/i.test(String(err?.message)) ? 'Falta actualizar la base de datos: ejecuta supabase/12_instructivo_2026.sql en Supabase.' : errorTxt(err)); if (cu) cu.nivel = antes; }
    vNotas(); return;
  }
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
    const ok = app.querySelector(`[data-ok="${eid}"]`);
    if (campo === 'correo' && val && !correoOk(val)) { toast('Revisa el correo: no parece válido'); el.value = e[campo]; return; }
    if (campo === 'nombre' && val.length < 3) { toast('El nombre no puede quedar vacío'); el.value = e[campo]; return; }
    if (ok) ok.textContent = 'Guardando…';
    try { await q(sb.from('estudiantes').update({ [campo]: val }).eq('id', eid)); e[campo] = val; el.style.borderColor = '#1fbf6b'; setTimeout(() => el.style.borderColor = '', 900);
      if (ok) { ok.textContent = '✓ Guardado'; clearTimeout(ok.t); ok.t = setTimeout(() => ok.textContent = '', 3000); } }
    catch { el.value = e[campo]; if (ok) ok.textContent = ''; }
    return;
  }
  if (el.dataset.adm) {
    const did = el.closest('tr').dataset.doc, doc = U.admin.find(x => x.id === did);
    let campo = el.dataset.adm, val = el.type === 'checkbox' ? el.checked : (el.value || null);
    if (campo.startsWith('mod_')) { const m = campo.slice(4); val = [...new Set([...(doc.modulos || []).filter(x => x !== m), ...(el.checked ? [m] : [])])]; campo = 'modulos'; }
    try { await api('/api/admin', { accion: 'actualizar', id: did, [campo]: val }); Object.assign(doc, { [campo]: val }); if (campo === 'plan') doc.modulos = (doc.modulos || []).filter(x => x in INST); toast(campo === 'plan' ? 'Plan cambiado a ' + (NOMBRE_PLAN[val] || val) : 'Guardado'); vAdmin(); } catch (e) { toast(e.message); }
  }
});

document.addEventListener('keydown', ev => {
  const el = ev.target;
  if (ev.key === 'Enter' && el.dataset?.f && el.closest('table.nomina')) { ev.preventDefault(); el.blur(); return; }
  if (ev.key === 'Enter' && el.id === 'mej-nota') { ev.preventDefault(); $('mej-guardar')?.click(); return; }
  if (ev.key === 'Enter' && el.classList?.contains('nota')) {
    ev.preventDefault();
    const sig = el.dataset.imp ? el.closest('tr')?.nextElementSibling?.querySelector('input.nimp') : el.dataset.sup ? (() => { let tr = el.closest('tr')?.nextElementSibling; while (tr && !tr.querySelector('input.sup')) tr = tr.nextElementSibling; return tr?.querySelector('input.sup'); })()
      : el.closest('tr')?.nextElementSibling?.querySelector(`input.nota[data-act="${el.dataset.act}"]`);
    if (sig) { sig.focus(); sig.select(); } else el.blur();
  }
});
document.addEventListener('input', ev => {
  if (ev.target.dataset?.nomotros && U.nom) { const f = U.nom.filas.find(x => x.k === ev.target.dataset.nomotros); if (f) f.otros = ev.target.value; return; }
  if (ev.target.id === 'peg-txt') {
    clearTimeout(U.pegT); U.pegT = setTimeout(() => {
      U.pegTxt = ev.target.value; const filas = U.pegTxt.split(/\r?\n/).map(l => l.split(/\t|;/));
      U.pegData = U.pegTxt.trim() ? analizarPegado(filas) : null; vNotas(); const t = $('peg-txt'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    }, 350);
  }
  if (ev.target.id === 'mej-nota' && U.mejAbierta) {
    const [actId, estId] = U.mejAbierta.split('|'), n = nota(U.nCurso, actId, estId), x = D.actividades.find(v => v.id === actId);
    const m = Number(ev.target.value.trim().replace(',', '.')), tipo = mejoraDe(U.nCurso, actId, estId)?.tipo || tipoMejora(x, n);
    const r = ev.target.value.trim() && isFinite(m) && m >= 0 && m <= 10 ? notaEfectiva(n, { m: r2(m), tipo }) : n;
    if ($('mej-res')) $('mej-res').textContent = f2(r) + (r === n && ev.target.value.trim() ? ' (se mantiene la original)' : '');
  }
  const el = ev.target, dd = el.dataset || {};
  if (dd.cpptxt && U.cpp) { (U.cpp.textos = U.cpp.textos || {})[dd.cpptxt] = el.value; return; }
  if (dd.cppfoto != null && U.cpp?.fotos?.[dd.cppfoto]) { U.cpp.fotos[dd.cppfoto].desc = el.value; return; }
  if (el.id?.startsWith('cpp-') && U.cpp) {
    const k = { 'cpp-edad': 'edad', 'cpp-cursotxt': 'cursoTxt', 'cpp-paralelo': 'paralelo', 'cpp-tutor': 'tutor', 'cpp-extra': 'extra', 'cpp-asunto': 'asunto', 'cpp-acc': 'accTxt', 'cpp-anexos': 'anexos' }[el.id];
    if (k) { U.cpp[k] = el.value; if (k === 'tutor') lsSet('tutor_' + U.cpp.curso, el.value); if (k === 'edad' && U.cpp.est) lsSet('edad_' + U.cpp.est, el.value); }
    return;
  }
  if ((el.id === 't-cuerpo' || el.id === 't-asunto') && $('t-campos')) {
    const marcados = [...app.querySelectorAll('[data-campo]')].filter(x => x.checked && !x.disabled).map(x => x.dataset.campo);
    $('t-campos').innerHTML = casillasCampos({ asunto: $('t-asunto').value, cuerpo: $('t-cuerpo').value }, marcados);
  }
  if (U.fmt && (dd.fmt || dd.esc || dd.fir || dd.mostrar)) {
    if (dd.fmt) U.fmt[dd.fmt] = el.value;
    if (dd.esc) U.fmt.escala[Number(dd.esc)][dd.k] = el.value;
    if (dd.fir) U.fmt.firmas[Number(dd.fir)][dd.k] = el.value;
    if (dd.mostrar) U.fmt.mostrar[dd.mostrar] = el.checked;
    if (!U.fmtCambios) { U.fmtCambios = true; const f = $('f-formato'); if (f && !f.querySelector('.nota')) f.insertAdjacentHTML('beforeend', '<p class="nota">Tienes cambios sin guardar.</p>'); }
    clearTimeout(U.tVista); U.tVista = setTimeout(refrescarVista, 200); return;
  }
  if (ev.target.id === 'inf-obs') { U.infObs[U.infEst] = ev.target.value; clearTimeout(U.tObs); U.tObs = setTimeout(actualizarWaInforme, 300); }
});
document.addEventListener('focusin', ev => { if (ev.target.classList?.contains('nota')) ev.target.select(); if (ev.target.dataset?.fmt && ev.target.tagName === 'TEXTAREA') U.fmtFoco = ev.target.dataset.fmt; });

document.addEventListener('click', ev => { const el = ev.target; if (el.matches?.('input[type=date]')) { try { el.showPicker(); } catch {} } });

iniciar();
})();
