// Página pública de una citación (zaulink.com/c/CODIGO). Solo funciona con el código secreto
// del enlace y hasta su fecha de vencimiento. No muestra nada más del docente ni del curso.
import { adminClient, responder, leerCuerpo } from './_lib.js';

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const partes = s => String(s || '').split('-').map(Number);
const fechaLarga = s => { const [y, m, d] = partes(s); return `${d} de ${MESES[m - 1]} de ${y}`; };
const diaReunion = s => { if (!s) return ''; const [y, m, d] = partes(s); return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} de ${MESES[m - 1]}`; };
const partirCurso = n => { const m = String(n || '').trim().match(/^(.*?)[\s\-"“]+"?([A-Za-z]{1,2})"?”?$/); return m && m[1] ? [m[1].trim(), m[2].toUpperCase()] : [String(n || ''), '']; };
const anioLectivo = s => { const [y, m] = partes(s); return m >= 9 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const fechaHoraEc = s => { const d = new Date(new Date(s).getTime() - 5 * 3600e3); return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()} a las ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const CANAL = { whatsapp: 'WhatsApp', correo: 'correo electrónico' };
// Recuadro para que el representante confirme que recibió la convocatoria
function bloqueRecibido(c, t) {
  if (!('recibido_en' in c)) return '';
  const tk = JSON.stringify(t);
  // Al abrir la página se registra la recepción (salvo robots y quien tenga sesión de ZauLink en este navegador: el docente)
  const apertura = `<script>(function(){var yo='';try{if(/[?&]d=1(&|$)/.test(location.search))return;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){try{var o=JSON.parse(localStorage.getItem(k));yo=(o&&(o.user||(o.currentSession||{}).user)||{}).id||'';}catch(e){}}}}catch(e){}
setTimeout(function(){var canal=/[?&]v=correo(&|$)/.test(location.search)?'correo':'whatsapp';fetch('/api/citacion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({t:${tk},canal:canal,tipo:'apertura',yo:yo})}).then(function(r){return r.json()}).then(function(j){
if(j&&j.propio){var d=document.createElement('p');d.className='propia';d.textContent='Estás viendo tu propia convocatoria (tienes ZauLink abierto en este navegador): esta visita no cuenta como recepción. Para probar, abre el enlace en una ventana de incógnito o en otro celular.';var r=document.getElementById('rec');if(r)r.parentNode.insertBefore(d,r);}}).catch(function(){});},1200);})();</script>`;
  if (c.recibido_en && c.recibido_por !== 'apertura') return `<div class="rec"><div><p class="ok">✓ Recepción confirmada</p><p>Usted confirmó que recibió esta convocatoria el ${esc(fechaHoraEc(c.recibido_en))}. Gracias.</p></div></div>`;
  return `<div class="rec" id="rec"><div><p>Por favor, confirme al docente que recibió esta convocatoria.</p>
  <button class="btnok" id="btnok" type="button">Confirmo que recibí esta convocatoria</button>
  <p style="font-size:12.5px;color:#555">Al abrir este enlace se registra la fecha y la hora en que usted recibió la convocatoria.</p></div></div>
${c.recibido_en ? '' : apertura}<script>document.getElementById('btnok').onclick=async function(){var b=this;b.disabled=true;b.textContent='Registrando…';
var canal=/[?&]v=correo(&|$)/.test(location.search)?'correo':'whatsapp';
try{var r=await fetch('/api/citacion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({t:${tk},canal:canal,tipo:'confirmacion'})});var j=await r.json();
if(!r.ok)throw new Error(j.error||'No se pudo registrar');document.getElementById('rec').innerHTML='<div><p class="ok">✓ Recepción confirmada</p><p>Gracias. El docente ya puede ver que usted recibió la convocatoria ('+j.fecha+').</p></div>';setTimeout(function(){location.reload();},1800);}
catch(e){b.disabled=false;b.textContent='Confirmo que recibí esta convocatoria';alert(e.message||'No se pudo registrar. Intente de nuevo.');}};</script>`;
}
const esRobot = ua => /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|curl|wget|python|headless/i.test(String(ua || ''));
const hoyEc = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);

function pagina(titulo, cuerpo) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${esc(titulo)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#eef7f1;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0b0b0b}
.top{max-width:760px;margin:0 auto;padding:16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.top b{font-size:20px}.btn{border:0;background:#0b0b0b;color:#fff;font-weight:600;font-size:16px;padding:12px 18px;border-radius:10px;cursor:pointer}
.hoja{display:flex;justify-content:center;padding:0 12px 30px}.msg{max-width:520px;margin:60px auto;background:#fff;padding:24px;border-radius:14px;text-align:center}
.esq{width:100%;max-width:560px;background:#fff;border:1px solid #000;padding:14px 18px;font:15px/1.55 Calibri,Carlito,Arial,sans-serif;display:flex;flex-direction:column;gap:10px}
.esq p{margin:0}.esq u{text-decoration:none;border-bottom:1px solid #000;padding:0 3px}.cab{display:flex;gap:12px;align-items:center;font:bold 15px/1.25 Arial,sans-serif}.cab img{height:52px}
.cab.sucre>div{flex:1;display:grid;justify-items:center;text-align:center;font:13px/1.25 Arial,sans-serif;color:#1f3a68}.cab.sucre b{font-size:16px}.cab.sucre i{font-weight:bold;font-size:12px}
.lerbc>div{flex:1;display:grid;justify-items:center;text-align:center}.lerbc b{color:#c0392b;font-size:14px}.lerbc span{color:#2f6fb3;font-weight:bold;font-size:13px}
.amzc>div{flex:1;display:grid;justify-items:center;text-align:center;font-family:'Times New Roman',serif}.amzc b{font-size:16px}.amz{font-family:Arial,sans-serif;font-size:14px}.ops{display:grid;grid-template-columns:1fr 1fr;column-gap:18px;font-size:12.5px}.ops span{display:flex;justify-content:space-between}.ops b{font-weight:normal}.firmas3{width:100%;border-collapse:collapse;font-size:11px}.firmas3 td{border:1px solid #000;height:44px;text-align:center;vertical-align:bottom}.firmas3 td img{max-height:40px;max-width:95%}.firmas3 th{border:1px solid #000;padding:3px}.firmas3 small{font-weight:normal}
.txt{text-align:justify}.pie{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:14px}
.firma{display:grid;font-size:13px;position:relative}.rub{position:absolute;left:6px;bottom:34px;height:56px;max-width:170px;object-fit:contain}.firma span{width:170px;border-bottom:1px solid #000;height:30px;margin-bottom:4px}
table{border-collapse:collapse;font-size:11px}td{border:1px solid #000;padding:3px 8px;height:22px}td.x{width:22px;text-align:center;font-weight:bold}
.nota{max-width:560px;margin:0 auto;padding:0 12px 24px;color:#555;font-size:13px;text-align:center}
.rec{max-width:560px;margin:0 auto 14px;padding:0 12px}.rec>div{background:#fff;border:2px solid #1e8e4f;border-radius:14px;padding:16px;text-align:center;display:grid;gap:10px}
.rec p{margin:0;font-size:15px}.rec .ok{color:#1e6b3b;font-weight:700;font-size:17px}.btnok{border:0;background:#1e8e4f;color:#fff;font-weight:700;font-size:18px;padding:16px 18px;border-radius:12px;cursor:pointer;width:100%}
.btnok[disabled]{opacity:.6}
.sello.abrio{color:#1d4ed8;border-top-color:#1d4ed8}
.propia{max-width:560px;margin:0 auto 12px;padding:10px 14px;background:#fff7d6;border:1px solid #e0b100;border-radius:10px;font-size:14px;color:#5c4a00}
.sello{margin-top:6px!important;padding-top:6px;border-top:1px dashed #1e6b3b;color:#1e6b3b;font:bold 12px/1.3 Arial,sans-serif;text-align:center}
@media print{@page{size:A5 landscape;margin:8mm}body{background:#fff}.top,.nota,.rec{display:none}.hoja{padding:0}.esq{max-width:none;font-size:12.5px}}
</style></head><body>${cuerpo}</body></html>`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'POST') {
    try {
      const b = await leerCuerpo(req);
      const tk = String(b.t || '').trim(), canal = b.canal === 'correo' ? 'correo' : 'whatsapp', apertura = b.tipo === 'apertura';
      // La apertura la envía el código de la página (las vistas previas y los robots no lo ejecutan).
      // Ojo: el navegador interno de WhatsApp dice «WhatsApp» en su identificación y SÍ es una persona.
      if (apertura && /bot|crawler|spider|headless|curl|wget|python/i.test(String(req.headers?.['user-agent'] || ''))) return responder(res, 200, { ok: true });
      if (!/^[A-Za-z0-9]{16,40}$/.test(tk)) return responder(res, 400, { error: 'Enlace no válido' });
      const admin = adminClient();
      let { data: c, error: e0 } = await admin.from('convocatorias').select('id,vence,recibido_en,recibido_por,abierto_en,docente_id').eq('token', tk).maybeSingle();
      const conPor = !e0;   // ¿existe la columna recibido_por? (SQL 27)
      if (e0) ({ data: c } = await admin.from('convocatorias').select('id,vence,recibido_en,abierto_en,docente_id').eq('token', tk).maybeSingle());
      if (!c) return responder(res, 404, { error: 'El enlace no es válido o fue anulado.' });
      if (c.vence && c.vence < hoyEc()) return responder(res, 410, { error: 'El enlace ya venció.' });
      const ahora = new Date().toISOString();
      if (apertura) {   // abrió el enlace: queda como recibida (si ya estaba, no cambia nada)
        if (b.yo && /^[0-9a-f-]{36}$/i.test(String(b.yo)) && b.yo === c.docente_id) return responder(res, 200, { ok: true, propio: true });   // lo abrió el mismo docente
        if ('abierto_en' in c && !c.abierto_en) await admin.from('convocatorias').update({ abierto_en: ahora }).eq('id', c.id).is('abierto_en', null);
        if (conPor && !c.recibido_en) await admin.from('convocatorias').update({ recibido_en: ahora, recibido_canal: canal, recibido_por: 'apertura' }).eq('id', c.id).is('recibido_en', null);
        return responder(res, 200, { ok: true });
      }
      if (c.recibido_en && c.recibido_por !== 'apertura') return responder(res, 200, { ok: true, fecha: fechaHoraEc(c.recibido_en) });
      if (c.recibido_en) {   // ya la había abierto: ahora además confirma
        const { error } = await admin.from('convocatorias').update({ recibido_por: 'confirmacion' }).eq('id', c.id);
        if (error) { console.error(error); return responder(res, 500, { error: 'No se pudo registrar. Intente más tarde.' }); }
        return responder(res, 200, { ok: true, fecha: fechaHoraEc(ahora) });
      }
      const { error } = await admin.from('convocatorias').update({ recibido_en: ahora, recibido_canal: canal, ...(conPor ? { recibido_por: 'confirmacion' } : {}) }).eq('id', c.id).is('recibido_en', null);
      if (error) { console.error(error); return responder(res, 500, { error: 'No se pudo registrar. Intente más tarde.' }); }
      return responder(res, 200, { ok: true, fecha: fechaHoraEc(ahora) });
    } catch (err) { console.error(err); return responder(res, 500, { error: 'No se pudo registrar. Intente más tarde.' }); }
  }
  const t = String(req.query?.t || '').trim();
  let extra = '', sello = '';
  const html = (code, titulo, cuerpo) => { if (code === 200 && extra) cuerpo = cuerpo.replace('<div class="hoja">', extra + '<div class="hoja">');
    if (code === 200 && sello) cuerpo = cuerpo.replace(/<\/div><\/div>\s*<p class="nota">/, m => sello + m); res.statusCode = code; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pagina(titulo, cuerpo)); };
  const noValido = txt => html(404, 'Enlace no disponible', `<div class="msg"><h2>Enlace no disponible</h2><p>${txt}</p><p>Si necesita la citación, comuníquese con el docente o la institución.</p></div>`);
  if (!/^[A-Za-z0-9]{16,40}$/.test(t)) return noValido('El enlace no es válido.');
  try {
    const admin = adminClient();
    const { data: c } = await admin.from('convocatorias').select('*').eq('token', t).maybeSingle();
    if (!c) return noValido('El enlace no es válido o fue anulado.');
    if (c.vence && c.vence < hoyEc()) return noValido('El enlace ya venció.');
    extra = bloqueRecibido(c, t);
    if (c.recibido_en) sello = c.recibido_por === 'apertura'
      ? `<p class="sello abrio">Convocatoria electrónica abierta por el representante el ${esc(fechaHoraEc(c.recibido_en))} (${esc(CANAL[c.recibido_canal] || 'enlace')}) · ZauLink</p>`
      : `<p class="sello">✓ Recepción electrónica confirmada por el representante el ${esc(fechaHoraEc(c.recibido_en))} (${esc(CANAL[c.recibido_canal] || 'enlace')}) · ZauLink</p>`;
    const [{ data: e }, { data: p }] = await Promise.all([
      admin.from('estudiantes').select('nombre,curso_id,representante').eq('id', c.estudiante_id).maybeSingle(),
      admin.from('perfiles').select('nombre,firma_img,usar_firma,jornada').eq('id', c.docente_id).maybeSingle()
        .then(r => r.error ? admin.from('perfiles').select('nombre,firma_img,usar_firma').eq('id', c.docente_id).maybeSingle() : r)
        .then(r => r.error ? admin.from('perfiles').select('nombre').eq('id', c.docente_id).maybeSingle() : r),
    ]);
    if (!e) return noValido('El enlace ya no está disponible.');
    const { data: cu } = await admin.from('cursos').select('nombre').eq('id', e.curso_id).maybeSingle();
    const [cur, par] = partirCurso(cu?.nombre);
    const X = k => c.motivo === k ? 'X' : '';
    const firmaOk = p?.usar_firma && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p?.firma_img || '');
    if (c.formato === 'bolanos') {
      const { count } = await admin.from('convocatorias').select('id', { count: 'exact', head: true }).eq('docente_id', c.docente_id).eq('formato', 'bolanos').lte('creado', c.creado);
      const { data: tp } = c.tipo_id ? await admin.from('tipos_comunicado').select('nombre').eq('id', c.tipo_id).maybeSingle() : { data: null };
      const mot = [tp?.nombre || 'Convocatoria', c.asignatura].filter(Boolean).join(' · ');
      return html(200, 'Citación · U.E. Luis Enrique Raza Bolaños', `
<div class="top"><b>Citación a representante</b><button class="btn" onclick="print()">Imprimir o guardar PDF</button></div>
<div class="hoja"><div class="esq">
 <div class="cab lerbc"><img src="/formatos/bolanos-logo.png" alt=""><div><b>UNIDAD EDUCATIVA “LUIS ENRIQUE RAZA BOLAÑOS”</b><span>AÑO ESCOLAR ${esc(anioLectivo(c.emitida))}</span></div></div>
 <p style="display:flex;justify-content:space-between"><span>Fecha: <u>${esc(fechaLarga(c.emitida))}</u></span><span>Nº <b>${String(count || 1).padStart(3, '0')}</b></span></p>
 <p>Estudiante: <u>${esc(e.nombre)}</u></p>
 <p>Año/Curso: <u>${esc(cur)}</u> Paralelo: <u>${esc(par || '—')}</u> Jornada M <u style="display:inline-block;min-width:22px;text-align:center"><b>${/^M/.test(p?.jornada || '') ? 'X' : '&nbsp;'}</b></u> V <u style="display:inline-block;min-width:22px;text-align:center"><b>${/^V/.test(p?.jornada || '') ? 'X' : '&nbsp;'}</b></u></p>
 <p>Fecha a presentarse al DECE: <u>${esc(diaReunion(c.fecha_reunion))}</u> Hora: <u>${esc(c.hora_reunion || '')}</u></p>
 <p>Motivo: <u>${esc(mot)}</u></p>
 <p style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">Reporta: <u>${esc(p?.nombre || '')}</u> <span>Firma: <u style="display:inline-block;min-width:150px;height:44px;text-align:center;vertical-align:bottom">${firmaOk ? `<img src="${p.firma_img}" alt="" style="max-height:44px;max-width:150px">` : ''}</u></span></p>
 <p>Recibido por: <u style="display:inline-block;min-width:240px">&nbsp;</u></p>
</div></div>
<p class="nota">Enlace personal y temporal${c.vence ? `, válido hasta el ${esc(fechaLarga(c.vence))}` : ''}. Enviado mediante ZauLink.</p>`);
    }
    if (c.formato === 'amazonas') {
      const { count } = await admin.from('convocatorias').select('id', { count: 'exact', head: true }).eq('docente_id', c.docente_id).eq('formato', 'amazonas').lte('creado', c.creado);
      const { data: tp } = c.tipo_id ? await admin.from('tipos_comunicado').select('clave').eq('id', c.tipo_id).maybeSingle() : { data: null };
      const mot = { faltas: '10', tareas: '2', indisciplina: '3', celular: '3', conducta: '3', actividades: '4', rendimiento: '11', alerta_notas: '11' }[tp?.clave] || '12';
      const ops = [['1', 'Falta a clases'], ['2', 'No cumple tareas'], ['3', 'Faltas disciplinarias'], ['4', 'No trabaja en clase'], ['5', 'No trae material'], ['6', 'No presenta recuperación'], ['8', 'Resultados de aprendizaje'], ['9', 'Atrasos recurrentes'], ['10', 'Faltas injustificadas'], ['11', 'Bajo rendimiento'], ['12', 'Otros']];
      const [yy, mm, dd] = partes(c.emitida);
      return html(200, 'Convocatoria · Institución Educativa Fiscal Amazonas', `
<div class="top"><b>Convocatoria a representante</b><button class="btn" onclick="print()">Imprimir o guardar PDF</button></div>
<div class="hoja"><div class="esq amz">
 <div class="cab amzc"><img src="/formatos/amazonas-logo.jpg" alt=""><div><b>INSTITUCIÓN EDUCATIVA FISCAL “AMAZONAS”</b><span>CONVOCATORIA Nº ${String(count || 1).padStart(4, '0')}</span></div></div>
 <p style="text-align:right">Quito, <u>${dd}</u> de <u>${MESES[mm - 1]}</u> del <u>${yy}</u></p>
 <p class="txt"><u>${esc(p?.nombre || '')}</u> docente de <u>${esc(c.asignatura || '—')}</u> solicita de la manera más comedida asistir al/la Sr.(a) <u>${esc(e.representante || '')}</u> el día <u>${esc(diaReunion(c.fecha_reunion))}</u> a las <u>${esc(c.hora_reunion)}</u>, en calidad de representante legal de <u>${esc(e.nombre)}</u>, del curso <u>${esc(cu?.nombre || '')}</u>.</p>
 <div class="ops">${ops.map(([n, t]) => `<span>${n}. ${esc(t)}<b>${n === mot ? '☒' : '☐'}</b></span>`).join('')}</div>
 <table class="firmas3"><tr><td></td><td></td><td>${firmaOk ? `<img src="${p.firma_img}" alt="">` : ''}</td></tr><tr><th>ESTUDIANTE</th><th>REPRESENTANTE<br><small>CI:</small></th><th>DOCENTE<br><small>${esc(p?.nombre || '')}</small></th></tr></table>
 <p style="font-size:11px;text-align:justify"><b>LOEI, Art. 20, Obligaciones, literal c:</b> <i>“Involucrarse activamente y desde la corresponsabilidad en los procesos educativos de sus representados; atender los llamados y requerimientos de las y los profesores y autoridades de los planteles”.</i></p>
</div></div>
<p class="nota">Enlace personal y temporal${c.vence ? `, válido hasta el ${esc(fechaLarga(c.vence))}` : ''}. Enviado mediante ZauLink.</p>`);
    }
    return html(200, c.formato === 'sucre' ? 'Citación · Unidad Educativa Sucre' : 'Citación · U.E. Consejo Provincial de Pichincha', `
<div class="top"><b>Citación a representante</b><button class="btn" onclick="print()">Imprimir o guardar PDF</button></div>
<div class="hoja"><div class="esq">
 ${c.formato === 'sucre'
  ? `<div class="cab sucre"><img src="/formatos/sucre-logo.jpg" alt=""><div><b>UNIDAD EDUCATIVA “SUCRE”</b><span>Año lectivo ${esc(anioLectivo(c.emitida))}</span><span>Quito – Ecuador</span><i>“Sucre: Donde la educación se convierte en innovación”</i></div></div>`
  : `<div class="cab"><img src="/formatos/cpp-logo.jpg" alt=""><div>U.E. “CONSEJO PROVINCIAL DE PICHINCHA”<br>“CITA ATENCIÓN A PADRES DE FAMILIA”</div></div>`}
 <p>Quito, <u>${esc(fechaLarga(c.emitida))}</u></p>
 <p class="txt">Estimado/a representante del Sr / Srta: <u>${esc(e.nombre)}</u>, estudiante del curso <u>${esc(cur)}</u> paralelo <u>${esc(par || '—')}</u>, en atención a lo que determina el Art. 13, lit. C de la LOEI <b><i>“Apoyar y hacer seguimiento al aprendizaje de sus representados y atender los llamados y requerimientos de los profesores y autoridades de los planteles”</i></b>, se requiere su presencia en la institución el día: <u>${esc(diaReunion(c.fecha_reunion))}</u> del presente año a las <u>${esc(c.hora_reunion)}</u> para tratar asuntos relacionados con la asignatura de: <u>${esc(c.asignatura || '—')}</u>.</p>
 <p>Agradecemos su presencia.</p>
 <div class="pie"><div class="firma">${firmaOk ? `<img class="rub" src="${p.firma_img}" alt="">` : ''}<span></span><b>DOCENTE</b><small>${esc(p?.nombre || '')}</small></div>
  <table><tr><td class="x">${X('disciplina')}</td><td>DISCIPLINA</td><td class="x">${X('academico')}</td><td>ACADÉMICO</td></tr><tr><td class="x">${X('otros')}</td><td>OTROS</td><td colspan="2"></td></tr></table></div>
</div></div>
<p class="nota">Enlace personal y temporal${c.vence ? `, válido hasta el ${esc(fechaLarga(c.vence))}` : ''}. Enviado mediante ZauLink.</p>`);
  } catch (err) {
    console.error(err);
    return html(500, 'Error', '<div class="msg"><h2>No se pudo abrir la citación</h2><p>Inténtelo de nuevo en unos minutos.</p></div>');
  }
}
