// ZauLink → SIEE: autollenado de calificaciones trimestrales en la pantalla del docente.
// Se ejecuta como favorito del navegador (bookmarklet) dentro de la sesión del propio docente.
// No lee ni envía contraseñas; no envía datos a ningún servidor.
(() => {
  if (window.__zlSiee) { window.__zlSiee.mostrar(); return; }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const visible = el => !!el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
  const texto = el => (el.innerText || el.textContent || '').trim();
  const botonCon = (re, raiz = document) => [...raiz.querySelectorAll('button, a, input[type=button], input[type=submit]')]
    .find(b => visible(b) && re.test(texto(b) || b.value || ''));

  // ---------- Lectura de la pantalla del SIEE ----------
  function filas() {
    return [...document.querySelectorAll('tr')].map(tr => {
      const inp = [...tr.querySelectorAll('input')].find(i => visible(i) && !/hidden|checkbox|radio|button|submit/.test(i.type));
      const guardar = botonCon(/^\s*guardar\s*$/i, tr);
      if (!inp || !guardar) return null;
      const celdas = [...tr.querySelectorAll('td')].map(texto);
      const ced = celdas.find(t => /^\d{9,13}$/.test(t)) || '';
      const nombre = celdas.filter(t => /[A-Za-zÁÉÍÓÚÑ]{2,}/.test(t) && !/guardar/i.test(t)).sort((a, b) => b.length - a.length)[0] || '';
      return { tr, inp, guardar, ced, nombre, clave: norm(nombre) };
    }).filter(Boolean);
  }
  const paginaTxt = () => { const m = document.body.innerText.match(/P[áa]gina\s+(\d+)\s+de\s+(\d+)/i); return m ? { n: +m[1], de: +m[2] } : null; };
  // El título grande de la pantalla dice qué pestaña está abierta (TRIMESTRE 1, 2, 3 o SUPLETORIO)
  const pestanaActiva = () => norm([...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(texto).find(t => /^(TRIMESTRE\s+[123]|SUPLETORIO)$/i.test(t)) || '');

  // ---------- Emparejamiento por nombre ----------
  function emparejar(lista, nombreSiee) {
    const k = norm(nombreSiee); if (!k) return null;
    const exacto = lista.filter(e => e.k === k);
    if (exacto.length === 1) return exacto[0];
    const tk = new Set(k.split(' '));
    // Todas las palabras del nombre más corto están en el más largo (mínimo 3 palabras)
    const parcial = lista.filter(e => { const te = e.k.split(' '); if (te.length < 3 && tk.size < 3) return false;
      const [a, b] = te.length <= tk.size ? [te, tk] : [[...tk], new Set(te)]; return a.every(w => b.has(w)); });
    return parcial.length === 1 ? parcial[0] : null;
  }

  // ---------- Escribir en la casilla (compatible con Angular, Vue o React) ----------
  function escribir(inp, v) {
    inp.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v);
    ['input', 'change', 'keyup'].forEach(t => inp.dispatchEvent(new Event(t, { bubbles: true })));
    inp.dispatchEvent(new Event('blur', { bubbles: true }));
  }
  async function esperarAceptar(ms = 12000) {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      const b = botonCon(/^\s*(aceptar|ok)\s*$/i);
      if (b) { const caja = b.closest('[role=dialog], .swal2-popup, .modal, .modal-content') || document.body;
        const ok = /guardad|exito|éxito|correct/i.test(texto(caja)); const msg = texto(caja).replace(/\s+/g, ' ').slice(0, 140);
        b.click(); await espera(250);
        for (let i = 0; i < 40 && visible(b); i++) await espera(100);
        return { ok, msg };
      }
      await espera(120);
    }
    return { ok: false, msg: 'No apareció la ventana de confirmación' };
  }
  async function siguientePagina() {
    const p = paginaTxt(); const b = botonCon(/^\s*siguiente\s*$/i);
    if (!b || b.disabled || (p && p.n >= p.de)) return false;
    const antes = filas().map(f => f.clave).join('|');
    b.click();
    for (let i = 0; i < 60; i++) { await espera(150); if (filas().map(f => f.clave).join('|') !== antes && filas().length) return true; }
    return false;
  }
  async function irAPrimera() {
    for (let i = 0; i < 60; i++) { const p = paginaTxt(); const b = botonCon(/^\s*anterior\s*$/i);
      if (!p || p.n <= 1 || !b || b.disabled) return; const antes = filas().map(f => f.clave).join('|'); b.click();
      for (let j = 0; j < 40; j++) { await espera(120); if (filas().map(f => f.clave).join('|') !== antes) break; } }
  }

  // ---------- Panel ----------
  const css = `#zl-siee{position:fixed;right:18px;top:18px;width:430px;max-height:88vh;overflow:auto;z-index:2147483647;background:#fff;color:#111;border:3px solid #12b76a;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.3);font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;padding:16px}
#zl-siee h3{margin:0 0 6px;font-size:18px}#zl-siee .zl-b{background:#b8f5d0;color:#0b0b0b;border-radius:8px;padding:0 6px;font-weight:800}
#zl-siee textarea{width:100%;height:70px;box-sizing:border-box;border:1px solid #ccc;border-radius:8px;padding:8px;font:12px monospace}
#zl-siee button{font:600 14px system-ui;border-radius:10px;padding:9px 14px;border:1px solid #0b0b0b;background:#fff;cursor:pointer;margin:4px 6px 0 0}
#zl-siee button.zl-pri{background:#0b0b0b;color:#fff}#zl-siee button:disabled{opacity:.45;cursor:default}
#zl-siee .zl-x{position:absolute;right:10px;top:8px;border:0;font-size:20px;padding:2px 8px;margin:0}
#zl-siee .zl-info{background:#f4f6f5;border-radius:10px;padding:8px 10px;margin:8px 0}#zl-siee .zl-mal{color:#b42318}#zl-siee .zl-ok{color:#067647}
#zl-siee ul{margin:4px 0;padding-left:18px;max-height:150px;overflow:auto}#zl-siee label{display:flex;gap:6px;align-items:center;margin-top:6px}
#zl-siee input[type=checkbox]{width:16px;height:16px;flex:none;margin:0;border:0;padding:0}#zl-siee *{box-sizing:border-box;letter-spacing:normal;text-transform:none}
#zl-siee .zl-bar{height:8px;background:#e5e7eb;border-radius:9px;overflow:hidden;margin-top:8px}#zl-siee .zl-bar i{display:block;height:100%;background:#12b76a;width:0}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const P = document.createElement('div'); P.id = 'zl-siee'; document.body.appendChild(P);
  let datos = null, parar = false, corriendo = false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function inicio(msg) {
    P.innerHTML = `<button class="zl-x" title="Cerrar">×</button><h3>Zau<span class="zl-b">Link</span> → SIEE</h3>
     <p style="margin:0">1. En ZauLink toca <b>Copiar notas para el SIEE</b>.<br>2. Abre aquí la pestaña del trimestre correcto.<br>3. Pega el código y toca <b>Revisar</b>.</p>
     <textarea id="zl-cod" placeholder="Pega aquí el código de ZauLink (Ctrl + V)"></textarea>
     ${msg ? `<p class="zl-mal">${esc(msg)}</p>` : ''}
     <button class="zl-pri" id="zl-rev">Revisar</button>`;
    P.querySelector('.zl-x').onclick = cerrar;
    P.querySelector('#zl-rev').onclick = revisar;
    setTimeout(() => P.querySelector('#zl-cod')?.focus(), 50);
  }
  function leerCodigo(txt) {
    const m = String(txt).trim().match(/ZAULINK-SIEE:([A-Za-z0-9+/=]+)/);
    if (!m) throw new Error('El código no es de ZauLink. Cópialo otra vez desde Calificaciones.');
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    if (!Array.isArray(d.e) || !d.e.length) throw new Error('El código no trae notas.');
    d.e.forEach(e => { e.k = norm(e.n); });
    return d;
  }
  // Recorre todas las páginas solo para leer (no guarda nada)
  async function recorrer(fn) {
    await irAPrimera();
    const vistas = new Set();
    for (let pag = 0; pag < 200; pag++) {
      const fs = filas(); const firma = fs.map(f => f.clave).join('|');
      if (vistas.has(firma)) break; vistas.add(firma);
      for (const f of fs) { if (parar) return; await fn(f); }
      if (parar || !(await siguientePagina())) break;
    }
  }
  async function revisar() {
    try { datos = leerCodigo(P.querySelector('#zl-cod').value); } catch (e) { inicio(e.message); return; }
    if (!filas().length) { inicio('No encuentro la lista de estudiantes. Abre la pantalla de calificaciones del trimestre en el SIEE.'); return; }
    const pest = pestanaActiva(), quiero = norm(datos.s === 'sup' ? 'SUPLETORIO' : 'TRIMESTRE ' + datos.t);
    P.innerHTML = `<h3>Zau<span class="zl-b">Link</span> → SIEE</h3><p>Revisando las páginas del SIEE… (no se guarda nada todavía)</p>`;
    const plan = [], sinPar = [], usados = new Set();
    await recorrer(async f => {
      const e = emparejar(datos.e, f.nombre);
      if (!e || usados.has(e)) { sinPar.push(f.nombre); return; }
      usados.add(e); plan.push({ clave: f.clave, nombre: f.nombre, v: e.v, actual: f.inp.value.trim() });
    });
    const faltan = datos.e.filter(e => !usados.has(e));
    const vacias = plan.filter(x => !x.actual).length, cambian = plan.filter(x => x.actual && Number(x.actual) !== Number(x.v)).length;
    P.innerHTML = `<button class="zl-x">×</button><h3>Zau<span class="zl-b">Link</span> → SIEE</h3>
     <div class="zl-info"><b>${esc(datos.a || '')}</b> · ${esc(datos.c || '')} · <b>${datos.s === 'sup' ? 'Supletorio' : 'Trimestre ' + datos.t}</b><br>
      ${pest && pest !== quiero ? `<span class="zl-mal"><b>Atención:</b> en el SIEE está abierta la pestaña «${esc(pest)}». Ábrela correcta antes de seguir.</span><br>` : ''}
      Estudiantes emparejados: <b>${plan.length}</b> de ${datos.e.length}<br>
      Casillas vacías que se llenarán: <b>${vacias}</b>${cambian ? `<br>Con otra nota ya guardada en el SIEE: <b>${cambian}</b>` : ''}</div>
     ${sinPar.length ? `<p class="zl-mal" style="margin:4px 0">En el SIEE sin pareja en ZauLink (${sinPar.length}):</p><ul>${sinPar.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
     ${faltan.length ? `<p class="zl-mal" style="margin:4px 0">De ZauLink no encontrados en el SIEE (${faltan.length}):</p><ul>${faltan.map(e => `<li>${esc(e.n)} (${esc(e.v)})</li>`).join('')}</ul>` : ''}
     ${cambian ? '<label><input type="checkbox" id="zl-reemp"> Reemplazar también las notas que ya tienen otro valor en el SIEE</label>' : ''}
     <p style="margin:8px 0 0">Los no emparejados se llenan a mano. ¿Empezamos?</p>
     <button class="zl-pri" id="zl-ir" ${plan.length ? '' : 'disabled'}>Llenar y guardar</button><button id="zl-volver">Volver</button>`;
    P.querySelector('.zl-x').onclick = cerrar;
    P.querySelector('#zl-volver').onclick = () => inicio();
    P.querySelector('#zl-ir').onclick = () => llenar(plan, sinPar, faltan, !!P.querySelector('#zl-reemp')?.checked);
  }
  async function llenar(plan, sinPar, faltan, reemplazar) {
    const porClave = new Map(plan.map(x => [x.clave, x]));
    const meta = plan.filter(x => !x.actual || (reemplazar && Number(x.actual) !== Number(x.v))).length;
    let hechos = 0, iguales = 0, saltados = 0; const errores = [];
    parar = false; corriendo = true;
    P.innerHTML = `<h3>Zau<span class="zl-b">Link</span> → SIEE</h3><p id="zl-est">Guardando…</p><div class="zl-bar"><i id="zl-bar"></i></div>
     <p style="font-size:12px;color:#555">No uses la página mientras trabaja. Puedes detenerlo cuando quieras.</p><button id="zl-parar">Detener</button>`;
    P.querySelector('#zl-parar').onclick = () => { parar = true; };
    const est = P.querySelector('#zl-est'), bar = P.querySelector('#zl-bar');
    await recorrer(async f => {
      const x = porClave.get(f.clave); if (!x) return;
      const act = f.inp.value.trim();
      if (act && Number(act) === Number(x.v)) { iguales++; return; }
      if (act && !reemplazar) { saltados++; return; }
      est.textContent = `Guardando ${hechos + 1} de ${meta}: ${f.nombre}`;
      escribir(f.inp, String(x.v)); await espera(150);
      f.guardar.click();
      const r = await esperarAceptar();
      if (r.ok) hechos++; else errores.push(`${f.nombre}: ${r.msg}`);
      bar.style.width = Math.round(100 * (hechos + errores.length) / Math.max(1, meta)) + '%';
      await espera(200);
    });
    corriendo = false;
    P.innerHTML = `<button class="zl-x">×</button><h3>Zau<span class="zl-b">Link</span> → SIEE</h3>
     <div class="zl-info">${parar ? '<b>Detenido.</b><br>' : ''}<span class="zl-ok">Guardadas: <b>${hechos}</b></span>${iguales ? `<br>Ya estaban iguales: ${iguales}` : ''}${saltados ? `<br>No reemplazadas (tenían otra nota): ${saltados}` : ''}${errores.length ? `<br><span class="zl-mal">Con problema: ${errores.length}</span>` : ''}</div>
     ${errores.length ? `<ul class="zl-mal">${errores.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
     ${sinPar.length || faltan.length ? `<p class="zl-mal">Llena a mano: ${[...sinPar, ...faltan.map(e => e.n + ' (' + e.v + ')')].map(esc).join('; ')}</p>` : ''}
     <p style="font-size:12px;color:#555">Revisa las notas en el SIEE antes de cerrar el trimestre: el responsable de lo registrado eres tú.</p><button id="zl-otra">Otra asignatura o trimestre</button>`;
    P.querySelector('.zl-x').onclick = cerrar;
    P.querySelector('#zl-otra').onclick = () => inicio();
  }
  function cerrar() { if (corriendo) { parar = true; return; } P.remove(); st.remove(); delete window.__zlSiee; }
  window.__zlSiee = { mostrar: () => { if (!document.body.contains(P)) document.body.appendChild(P); } };
  inicio();
})();
