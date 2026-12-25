/* Eisen Garage · páginas para clientes (1.10). Funciones comunes del portal, presupuesto y solicitudes.
 * Sin dependencias externas. Todo lo que viene del servidor se escapa antes de mostrarse. */
(function (w) {
  var API = 'https://script.google.com/macros/s/AKfycbxZSDP-rB5jECMlGl3XE2CkAd1HjTaFQ_96jrI3FLhNUfJZ_UNa1u6WWPiVKfsQmlI/exec';
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var EG = {};
  /* 1.40: id de cliente OAuth para "Entrar con Google" (el mismo de GOOGLE_CLIENT_ID en el script público; no es secreto).
   * Vacío = las páginas funcionan como antes, solo con el código del enlace. */
  EG.GOOGLE = '293583515618-cra24009oc24i5eav7l6bd2p6d1k76jk.apps.googleusercontent.com';
  EG.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  EG.fecha = function (iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? (+m[3]) + ' ' + MESES[+m[2] - 1] + ' ' + m[1] : ''; };
  EG.pesos = function (n) { return n == null || n === '' ? '' : '$' + Math.round(Number(n)).toLocaleString('es-CL'); };
  EG.num = function (n) { return String(n).replace('.', ','); };
  /* 1.44C (H11): IVA publicado; 0 es un valor válido. 19 solo si el dato no viene. */
  /* 1.46: total con IVA; si queda a $1 o $2 de una centena, se deja en la centena (igual que conIva_ en EG Registro). */
  EG.conIva = function (n, iva) { n = Number(n) || 0; var t = n + Math.round(n * iva / 100), c = Math.round(t / 100) * 100; return iva > 0 && c > 0 && Math.abs(t - c) <= 2 ? c : t; };
  EG.iva = function (p) { return p && p.iva_pct !== '' && p.iva_pct != null && Number(p.iva_pct) >= 0 ? Number(p.iva_pct) : 19; };
  EG.codigo = function () { return (/[#&]k=([0-9a-f]{64})/.exec(location.hash) || [])[1] || ''; };
  EG.clave = function () { return (w.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); };
  /* 1.40: sesión de Google en esta pestaña (el token dura 1 hora; después se vuelve a entrar con un toque). */
  EG.token = function () { try { var t = JSON.parse(sessionStorage.getItem('eg_tok') || 'null'); if (t && t.v && (!t.exp || t.exp > Date.now() / 1000 + 60)) return t.v; } catch (e) {} return ''; };
  EG.tokenGuardar = function (v) {
    var exp = 0; try { exp = JSON.parse(atob(String(v).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp || 0; } catch (e) {}
    try { sessionStorage.setItem('eg_tok', JSON.stringify({ v: v, exp: exp })); } catch (e) {}
  };
  EG.salir = function () { try { sessionStorage.removeItem('eg_tok'); } catch (e) {} try { if (w.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {} };
  EG.googleBoton = function (el, cb) {
    var go = function () {
      google.accounts.id.initialize({ client_id: EG.GOOGLE, auto_select: true, cancel_on_tap_outside: true, callback: function (r) { if (r && r.credential) { EG.tokenGuardar(r.credential); cb(r.credential); } } });
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'es' });
    };
    if (w.google && google.accounts && google.accounts.id) { go(); return; }
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = go;
    s.onerror = function () { el.textContent = 'No se pudo cargar el botón de Google. Revisa tu conexión e intenta de nuevo.'; };
    document.head.appendChild(s);
  };
  EG.post = function (body) {
    if (EG.GOOGLE && !body.id_token) { var t = EG.token(); if (t) body.id_token = t; }
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        // 1.40: con acceso por Google, los enlaces sueltos (historial, presupuesto, mantención) se abren dentro del portal.
        if (r && !r.ok && r.error && r.error.code === 'ENTRAR' && !/\/(portal|documento)\//.test(location.pathname)) { var k = EG.codigo(); location.replace('../portal/' + (k ? '#k=' + k : '')); }
        return r;
      })
      .catch(function () { return { ok: false, error: { code: 'RED', message: 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.' } }; });
  };
  EG.estado = function (el, t) { el.innerHTML = '<div class="card estado">' + t + '</div>'; };
  /* 1.45: PDF de una parte de la página (presupuesto, cuenta o documento completo): se imprime una copia con todo desplegado. */
  EG.imprimir = function (el, titulo) {
    if (typeof w.print !== 'function') { w.alert('Este navegador no permite guardar en PDF. Abre el enlace en Chrome o Safari.'); return; }
    if (document.getElementById('egImp')) return; // ya se está preparando uno
    var c = document.createElement('div'); c.id = 'egImp';
    c.innerHTML = '<p class="impcab"><b>EISEN GARAGE</b> · Eisen Garage SpA · RUT 78.417.312-7 · Gulutren 022, Peumo</p>';
    var copia = el.cloneNode(true); copia.removeAttribute('id'); c.appendChild(copia);
    Array.prototype.forEach.call(copia.querySelectorAll('.noprint'), function (x) { x.parentNode.removeChild(x); });
    Array.prototype.forEach.call(copia.querySelectorAll('details'), function (x) { x.setAttribute('open', ''); });
    // Lo elegido queda escrito: en papel no sirve una casilla.
    Array.prototype.forEach.call(copia.querySelectorAll('input'), function (x) { var s = document.createElement('span'); s.textContent = x.checked ? '☑' : '☐'; x.parentNode.replaceChild(s, x); });
    document.body.appendChild(c); document.body.classList.add('solo-imp');
    var t0 = document.title; if (titulo) document.title = titulo;
    // En celulares el aviso de "terminó" puede llegar antes de que se arme la vista previa: se limpia unos segundos después.
    var fin = function () { w.removeEventListener('afterprint', fin); setTimeout(function () { if (!c.parentNode) return; document.body.classList.remove('solo-imp'); document.title = t0; c.parentNode.removeChild(c); }, 3000); };
    w.addEventListener('afterprint', fin);
    w.print();
  };
  EG.patente = function (p) { return p ? '<span class="plate"><small>CHILE</small><b>' + EG.esc(String(p).toUpperCase()) + '</b></span>' : ''; };
  EG.vehiculo = function (v) { if (!v) return ''; return [v.marca, v.modelo, v.anio].filter(Boolean).join(' ') || v.nombre || ''; };

  /* ── Historial (A1) ── */
  EG.historialHtml = function (d) {
    var h = '', n = (d.trabajos || []).length;
    (d.trabajos || []).forEach(function (t, i) {
      if (i === 3) h += '<details class="ant"><summary>Trabajos anteriores (' + (n - 3) + ')</summary><div class="in">'; // 1.49: los 3 últimos a la vista
      h += '<div class="card trab"><div class="meta">' + EG.esc(t.aprox ? 'aprox. ' + String(t.fecha || '').slice(0, 4) : EG.fecha(t.fecha)) + (t.tipo ? ' · ' + EG.esc(t.tipo) : '') + (t.km ? ' <span>· ' + EG.esc(Number(t.km).toLocaleString('es-CL')) + ' km</span>' : '') + (t.horas ? ' <span>· ' + EG.esc(t.horas) + ' h</span>' : '') + '</div><pre>' + EG.esc(t.resumen) + '</pre></div>';
    });
    if (n > 3) h += '</div></details>';
    return h || '<p class="muted">Todavía no hay trabajos publicados.</p>';
  };

  /* ── 1.20: resumen de mantención (A5): último cambio de cada ítem y próxima mantención ── */
  EG.hoy = function () { var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  /** 1.49: cómo va una próxima mantención. uso = último km y horas conocidos. Sin datos para comparar no se inventa nada. */
  EG.mantEstado = function (p, uso, hoy) {
    if (!p) return { c: 'gris', o: 3, t: 'Sin próxima definida', falta: '' };
    uso = uso || {}; hoy = hoy || EG.hoy();
    var niv = -1, f = [], sin = [], num = function (n) { return Number(n).toLocaleString('es-CL'); };
    if (p.fecha) {
      var dias = Math.round((Date.parse(p.fecha + 'T12:00:00Z') - Date.parse(hoy + 'T12:00:00Z')) / 864e5);
      niv = Math.max(niv, dias < 0 ? 2 : dias <= 30 ? 1 : 0);
      f.push(dias < 0 ? 'venció hace ' + num(-dias) + (dias === -1 ? ' día' : ' días') : dias === 0 ? 'toca hoy' : 'falta' + (dias === 1 ? ' 1 día' : 'n ' + num(dias) + ' días'));
    }
    [['km', 1000, ' km'], ['horas', 25, ' horas']].forEach(function (k) {
      if (p[k[0]] == null || p[k[0]] === '') return;
      if (!uso[k[0]]) { sin.push(k[0]); return; }
      var r = Math.round((Number(p[k[0]]) - Number(uso[k[0]].n)) * 10) / 10; // las horas pueden traer decimales
      niv = Math.max(niv, r <= 0 ? 2 : r <= k[1] ? 1 : 0);
      f.push(r < 0 ? 'pasada por ' + num(-r) + k[2] : r === 0 ? 'toca ahora' : 'faltan ' + num(r) + k[2]);
    });
    // 1.49.1: si falta la lectura de un objetivo no se dice "Al día"; una alerta ya comprobada manda igual.
    var fl = sin.length ? 'alta lectura de ' + sin.join(' y ') : '';
    if (fl && niv < 1) return { c: 'gris', o: 1.5, t: 'F' + fl, falta: f.join(' · ') };
    if (fl) f.push('f' + fl);
    return niv < 0 ? { c: 'gris', o: 3, t: 'Sin fecha, km ni horas', falta: '' } : { c: ['verde', 'ama', 'rojo'][niv], o: 2 - niv, t: ['Al día', 'Pronto', 'Vencida'][niv], falta: f.join(' · ') };
  };
  /** 1.49: tabla de mantenciones con colores. opc = { hecho: puede informar "ya lo hice", lapiz: función para editar } */
  EG.mantencionTabla = function (d, opc) {
    var E = EG.esc, uso = d.uso || {}, num = function (n) { return Number(n).toLocaleString('es-CL'); };
    var med = function (x) { return [x.km == null || x.km === '' ? '' : num(x.km) + ' km', x.horas == null || x.horas === '' ? '' : num(x.horas) + ' horas']; };
    var fe = function (x) { return x.aprox ? 'aprox. ' + String(x.fecha || '').slice(0, 4) : EG.fecha(x.fecha); };
    var filas = d.tabla.map(function (t) {
      var px = (d.proximas || []).filter(function (p) { return p.item === t.item; }), est = null;
      px.forEach(function (p) { var e = EG.mantEstado(p, uso); p._e = e; if (!est || e.o < est.o) est = e; });
      return { t: t, px: px, est: est || EG.mantEstado(null) };
    }).sort(function (a, b) { return a.est.o - b.est.o; });
    if (!filas.length) return '<p class="muted">Todavía no hay datos de mantención.</p>';
    var h = '<div class="card mant">' + filas.map(function (f) {
      var hs = f.t.hechos.map(function (x) { return '<li>' + E([fe(x)].concat(med(x)).filter(Boolean).join(' · ')) + (x.propio ? ' <span class="muted peq">(lo hiciste tú)</span>' : '') + '</li>'; });
      return '<div class="mi m-' + f.est.c + '"><div class="mcab"><b>' + E(f.t.item) + '</b><span class="chip c-' + f.est.c + '">' + E(f.est.t) + '</span></div>' +
        f.px.map(function (p) {
          return '<div class="mpx">Próxima: <b>' + E(med(p).concat([EG.fecha(p.fecha)]).filter(Boolean).join(' o ')) + '</b>' + (p._e.falta ? ' <span class="muted">(' + E(p._e.falta) + ')</span>' : '') + (opc.lapiz && p.id ? opc.lapiz('proxima', p.id, 'esta mantención') : '') +
            (p.informado ? '<div class="muted peq">Avisaste que ya se hizo: lo estamos revisando.</div>' : opc.hecho && p.id ? EG.yaLoHiceHtml(p, d.unidad) : '') + '</div>';
        }).join('') +
        (hs.length ? '<div class="muted peq" style="margin-top:4px">Últimas veces</div><ul class="mh">' + hs.slice(0, 3).join('') + '</ul>' + (hs.length > 3 ? '<details class="ant"><summary>Anteriores (' + (hs.length - 3) + ')</summary><ul class="mh">' + hs.slice(3).join('') + '</ul></details>' : '') : '<div class="muted peq">Sin registros en el taller.</div>') + '</div>';
    }).join('') + '</div>';
    var lec = [['km', ' km'], ['horas', ' horas']].filter(function (k) { return uso[k[0]]; }).map(function (k) { var u = uso[k[0]]; return num(u.n) + k[1] + ' (' + (u.propio ? 'informado por ti, ' : '') + fe(u) + ')'; });
    h += '<p class="muted peq">' + (lec.length ? 'Los colores se calculan con la última lectura que tenemos: ' + E(lec.join(' y ')) + '. Si ya anduviste más, puede tocar antes.' : 'Los colores se calculan solo por fecha: no tenemos una lectura de km u horas.') + ' <b>Pronto</b> = faltan 30 días, 1.000 km o 25 horas, o menos.</p>';
    return h;
  };
  /** 1.49: formulario "Ya lo hice" de una próxima mantención. */
  EG.yaLoHiceHtml = function (p, unidad) {
    var hr = p.horas != null && p.horas !== '' || unidad === 'horas', km = p.km != null && p.km !== '' || !hr;
    return '<details class="ya noprint"><summary>Ya lo hice</summary><form class="yaf in" data-p="' + EG.esc(p.id) + '"><p class="muted peq" style="margin:0">Si lo hiciste en otro lado o por tu cuenta, cuéntanos y lo revisamos.</p>' +
      '<label class="f"><span>¿Cuándo? *</span><input type="date" name="fecha" max="' + EG.hoy() + '"></label>' +
      (km ? '<label class="f"><span>Kilometraje en ese momento</span><input name="km" inputmode="numeric" maxlength="9" placeholder="Ej. 125000"></label>' : '') + (hr ? '<label class="f"><span>Horas de uso en ese momento</span><input name="horas" inputmode="decimal" maxlength="9" placeholder="Ej. 1250 o 125,5"></label>' : '') +
      '<label class="f"><span>Comentario (opcional)</span><input name="comentario" maxlength="500" placeholder="Ej. aceite 10W-40, filtro original"></label><button class="btn go chico" type="submit">Enviar</button><div class="msg" role="status"></div></form></details>';
  };
  EG.mantencionHtml = function (d, opc) {
    if (d.tabla) return EG.mantencionTabla(d, opc || {}); // publicado desde la 1.49
    var km = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('es-CL') + ' km'; };
    var cuando = function (x) { return [x.aprox ? 'aprox. ' + String(x.fecha || '').slice(0, 4) : EG.fecha(x.fecha), km(x.km)].filter(Boolean).join(' · '); };
    var h = '';
    if ((d.proximas || []).length) h += '<div class="card"><b>Próxima mantención</b>' + d.proximas.map(function (p) { return '<div class="fila"><span>' + EG.esc(p.item) + '</span><span class="muted">' + EG.esc([km(p.km), EG.fecha(p.fecha)].filter(Boolean).join(' o ')) + '</span></div>'; }).join('') + '</div>';
    if ((d.items || []).length) h += '<div class="card"><b>Último cambio</b>' + d.items.map(function (x) { return '<div class="fila"><span>' + EG.esc(x.item) + '</span><span class="muted">' + EG.esc(cuando(x)) + '</span></div>'; }).join('') + '</div>';
    if (d.ultimo) h += '<p class="muted">Último km registrado en el taller: ' + EG.esc(km(d.ultimo.km)) + ' (' + EG.esc(d.ultimo.aprox ? 'aprox. ' + String(d.ultimo.fecha || '').slice(0, 4) : EG.fecha(d.ultimo.fecha)) + ').</p>';
    return h || '<p class="muted">Todavía no hay datos de mantención.</p>';
  };

  /* ── Medios de pago ── */
  EG.cobroHtml = function (l) {
    if (!l || !l.length) return '';
    return '<h3>Cómo pagar</h3>' + l.map(function (c) {
      var filas = [['Banco', c.banco], ['Tipo de cuenta', c.tipo_cuenta], ['N° de cuenta', c.numero], ['Titular', c.titular], ['RUT', c.rut], ['Correo', c.correo]].filter(function (x) { return x[1]; });
      return '<div class="cobro"><b>' + EG.esc(c.nombre) + '</b>' + (c.detalle ? '<div class="muted">' + EG.esc(c.detalle) + '</div>' : '') +
        (filas.length ? '<dl>' + filas.map(function (x) { return '<dt>' + EG.esc(x[0]) + '</dt><dd class="copia">' + EG.esc(x[1]) + '</dd>'; }).join('') + '</dl>' : '') + '</div>';
    }).join('');
  };

  /* ── Presupuesto (A3) ──
   * 1.33: valores con IVA incluido (sin desglose) y grupos de alternativas (x.alternativa): el cliente elige una opción
   * por grupo (radio); en grupos opcionales puede elegir "Ninguna". Los opcionales sueltos se marcan con casilla. */
  EG.presupuestoHtml = function (p, k, idx) {
    var t = p.taller || {}, v = p.vehiculo, iva = EG.iva(p), pre = 'ps' + idx, resp = !!p.puede_responder;
    var ci = function (n) { return EG.conIva(n, iva); };
    var items = p.items || [], grupos = [], gIdx = {};
    items.forEach(function (x) {
      if (!x.alternativa) return;
      var key = String(x.alternativa).toLowerCase();
      if (gIdx[key] === undefined) { gIdx[key] = grupos.length; grupos.push({ nombre: x.alternativa, opcional: !!x.opcional, items: [] }); }
      grupos[gIdx[key]].items.push(x);
    });
    var nec = items.filter(function (x) { return !x.opcional && !x.alternativa; }), opc = items.filter(function (x) { return x.opcional && !x.alternativa; });
    var gNec = grupos.filter(function (g) { return !g.opcional; }), gOpc = grupos.filter(function (g) { return g.opcional; });
    var marca = function (x) { return x.aceptado === true ? ' <span class="chip ok">Incluido</span>' : x.aceptado === false ? ' <span class="chip">No incluido</span>' : ''; };
    var cant = function (x) { return EG.esc(EG.num(x.cantidad)) + (x.unidad ? ' ' + EG.esc(x.unidad) : ''); };
    var fila = function (x, input) {
      return '<tr><td>' + (input ? '<label class="opc">' + input + ' ' : '') + EG.esc(x.descripcion) + (input ? '</label>' : '') + marca(x) + '</td><td class="n">' + cant(x) + '</td><td class="n">' + EG.pesos(ci(x.precio_unitario)) + '</td><td class="n">' + EG.pesos(ci(x.total)) + '</td></tr>';
    };
    var tabla = function (filas) { return '<table class="items"><thead><tr><th>Detalle</th><th class="n">Cant.</th><th class="n">Unitario</th><th class="n">Total</th></tr></thead><tbody>' + filas + '</tbody></table>'; };
    var chk = function (x) { return resp ? '<input type="checkbox" class="' + pre + '-sel" value="' + EG.esc(x.id) + '" data-t="' + Number(x.total) + '">' : ''; };
    var grupoHtml = function (g, gi) {
      var nombre = pre + '-g' + gi;
      var filas = g.items.map(function (x) { return fila(x, resp ? '<input type="radio" class="' + pre + '-sel" name="' + nombre + '" value="' + EG.esc(x.id) + '" data-t="' + Number(x.total) + '">' : ''); }).join('');
      if (resp && g.opcional) filas += '<tr><td colspan="4"><label class="opc"><input type="radio" class="' + pre + '-sel" name="' + nombre + '" value="" data-t="0" checked> Ninguna</label></td></tr>';
      return '<h4>' + EG.esc(g.nombre) + (resp ? ' <span class="muted">· elige una' + (g.opcional ? ' (o ninguna)' : '') + '</span>' : '') + '</h4>' + tabla(filas);
    };
    // 1.34: etapas. Si algún ítem trae etapa, el presupuesto se muestra por secciones con su subtotal; lo elegible parte marcado
    // (opcionales con casilla, en grupos la primera opción) y una casilla por etapa marca o desmarca todo lo elegible de esa etapa.
    var conEtapas = items.some(function (x) { return !!x.etapa; });
    var etapasHtml = '';
    if (conEtapas) {
      var secs = [], sIdx = {};
      items.forEach(function (x) {
        var n = x.etapa ? String(x.etapa) : 'Otros', key = n.toLowerCase();
        if (sIdx[key] === undefined) { sIdx[key] = secs.length; secs.push({ nombre: n, items: [] }); }
        secs[sIdx[key]].items.push(x);
      });
      var gHecho = {}, acep = items.some(function (x) { return x.aceptado !== undefined; });
      var incluido = function (x, g) {
        if (!x.opcional && !x.alternativa) return true;
        if (acep) return x.aceptado === true;
        if (x.alternativa) return g && g.items[0] === x;
        return true;
      };
      etapasHtml = secs.map(function (s, si) {
        var filas = '', fijoS = 0, totS = 0, elegibles = 0;
        s.items.forEach(function (x) {
          var gk = x.alternativa ? String(x.alternativa).toLowerCase() : null, g = gk ? grupos[gIdx[gk]] : null;
          if (g) {
            if (gHecho[gk]) return; gHecho[gk] = true;
            var nombre = pre + '-g' + gIdx[gk];
            g.items.forEach(function (y, yi) {
              if (incluido(y, g)) totS += Number(y.total) || 0;
              filas += fila(y, resp ? '<input type="radio" class="' + pre + '-sel" name="' + nombre + '" value="' + EG.esc(y.id) + '" data-t="' + Number(y.total) + '" data-e="' + si + '"' + (yi === 0 ? ' checked' : '') + '>' : '');
            });
            if (resp && g.opcional) filas += '<tr><td colspan="4"><label class="opc"><input type="radio" class="' + pre + '-sel" name="' + nombre + '" value="" data-t="0" data-e="' + si + '"> Ninguna</label></td></tr>';
            elegibles++;
            return;
          }
          if (!x.opcional) { fijoS += Number(x.total) || 0; totS += Number(x.total) || 0; filas += fila(x, ''); return; }
          if (incluido(x)) totS += Number(x.total) || 0;
          elegibles++;
          filas += fila(x, resp ? '<input type="checkbox" class="' + pre + '-sel" value="' + EG.esc(x.id) + '" data-t="' + Number(x.total) + '" data-e="' + si + '" checked>' : '');
        });
        var cab = resp && elegibles ? '<label class="opc etapa"><input type="checkbox" class="' + pre + '-et" data-e="' + si + '" checked> ' + EG.esc(s.nombre) + '</label>' : EG.esc(s.nombre);
        return '<section class="etapa"><h3>' + cab + '</h3>' + tabla(filas) +
          '<table class="tot"><tr><td>Subtotal ' + EG.esc(s.nombre) + '</td><td class="n" id="' + pre + '-st' + si + '" data-fijo="' + fijoS + '">' + EG.pesos(ci(totS)) + '</td></tr></table></section>';
      }).join('');
      if (resp) etapasHtml = '<p class="muted">Todo parte marcado. Desmarca una etapa completa o los ítems que no quieras; el total se actualiza solo.</p>' + etapasHtml;
    }
    var fijoNeto = nec.reduce(function (s, x) { return s + (Number(x.total) || 0); }, 0);
    var banner = p.estado === 'Autorizado' ? '<div class="aviso ok">Presupuesto autorizado' + (p.cerrado ? ' el ' + EG.esc(EG.fecha(p.cerrado)) : '') + '.</div>'
      : p.estado === 'Rechazado' ? '<div class="aviso">Presupuesto no autorizado' + (p.cerrado ? ' (' + EG.esc(EG.fecha(p.cerrado)) + ')' : '') + '.</div>'
      : p.vencido ? '<div class="aviso">Este presupuesto venció el ' + EG.esc(EG.fecha(p.vence)) + '. Pide uno actualizado a Eisen Garage.</div>' : '';
    var totalHtml;
    if (p.estado === 'Autorizado' && p.totales && p.totales.aceptado) totalHtml = '<table class="tot"><tr class="g"><td>Total autorizado</td><td class="n">' + EG.pesos(p.totales.aceptado.total) + '</td></tr></table>';
    else if (resp) totalHtml = '<table class="tot"><tr class="g"><td>' + (p.resumen && (p.resumen.lineas || []).length ? 'Total de este presupuesto' : 'Total a pagar') + '</td><td class="n" id="' + pre + '-tot">' + EG.pesos(ci(fijoNeto)) + '</td></tr></table><p class="muted peq" id="' + pre + '-falta"></p>';
    else if (conEtapas && p.totales && p.totales.todo) totalHtml = '<table class="tot"><tr class="g"><td>Total (todo lo cotizado)</td><td class="n">' + EG.pesos(p.totales.todo.total) + '</td></tr></table>';
    else { var tn = (p.totales || {}).necesario || {}; totalHtml = '<table class="tot"><tr class="g"><td>Total' + (tn.desde ? ' desde' : '') + '</td><td class="n">' + EG.pesos(tn.total) + '</td></tr></table>'; }
    // 1.35: resumen a transferir = lo elegido + saldo de cuentas anteriores (al publicar) + fondo (anticipo). Una sola transferencia.
    var rs = p.resumen;
    // 1.41 (C1): rechazado o vencido no pide transferencia; autorizado muestra lo acordado (histórico), no lo que se debe hoy.
    var autorizado = p.estado === 'Autorizado' && p.totales && p.totales.aceptado, cerradoSinPago = !resp && !autorizado;
    var lin = (rs && rs.lineas) || []; // 1.45: solicitud de transferencia del enlace directo
    if (rs && (rs.fondo || rs.saldo_al || lin.length) && !cerradoSinPago) {
      var selIni = p.estado === 'Autorizado' && p.totales && p.totales.aceptado ? p.totales.aceptado.total : resp ? ci(fijoNeto) : (conEtapas && p.totales && p.totales.todo ? p.totales.todo.total : ((p.totales || {}).necesario || {}).total || 0);
      var extra = (rs.saldo_al ? Number(rs.saldo) || 0 : 0) + (Number(rs.fondo) || 0) + lin.reduce(function (s, x) { return s + (Number(x.monto) || 0); }, 0);
      totalHtml += '<h3>' + (autorizado ? 'Resumen acordado al autorizar' : 'Resumen a transferir') + '</h3><table class="tot" id="' + pre + '-res" data-extra="' + extra + '">' +
        '<tr><td>' + (resp ? 'Lo que elegiste en este presupuesto' : autorizado ? 'Lo autorizado en este presupuesto' : 'Este presupuesto') + '</td><td class="n" id="' + pre + '-res-sel">' + EG.pesos(selIni) + '</td></tr>' +
        (rs.saldo_al ? '<tr><td>' + (Number(rs.saldo) < 0 ? 'Saldo a tu favor' : EG.esc(rs.saldo_texto || 'Saldo pendiente de cuentas anteriores')) + ' (al ' + EG.fecha(rs.saldo_al) + ')</td><td class="n">' + (Number(rs.saldo) < 0 ? '−' + EG.pesos(-Number(rs.saldo)) : EG.pesos(rs.saldo)) + '</td></tr>' : '') +
        EG.lineasHtml(lin) +
        (rs.fondo ? '<tr><td>' + EG.esc(rs.fondo_texto) + '</td><td class="n">' + EG.pesos(rs.fondo) + '</td></tr>' : '') +
        '<tr class="g"><td>' + (autorizado ? 'Total acordado' : 'Total a transferir') + '</td><td class="n" id="' + pre + '-res-tot">' + EG.pesos(Math.max(0, selIni + extra)) + '</td></tr></table>' +
        (autorizado ? '<p class="muted peq">Es lo que se acordó al autorizar. Lo que queda por pagar hoy (con los abonos ya hechos) está en tu estado de cuenta.</p>' : '') +
        (rs.fondo ? '<p class="muted peq">El fondo no es un cobro: queda a tu favor y se descuenta a medida que se compran repuestos o se hacen trabajos, con su detalle en tu estado de cuenta.</p>' : '');
    }
    var h = '<article class="card presupuesto" id="' + pre + '">' + banner +
      '<div class="emisor"><b>' + EG.esc(t.razon_social || 'Eisen Garage SpA') + '</b><span>RUT ' + EG.esc(t.rut || '') + ' · ' + EG.esc(t.direccion || '') + ' · ' + EG.esc(t.correo || '') + '</span></div>' +
      '<h2>Presupuesto ' + EG.esc(p.codigo) + '</h2>' +
      '<p class="muted">Emitido el ' + EG.esc(EG.fecha(p.fecha)) + (p.vence ? ' · válido hasta el ' + EG.esc(EG.fecha(p.vence)) : '') + (p.revision > 1 ? ' · versión ' + EG.esc(p.revision) : '') + ' · valores con IVA incluido</p>' +
      '<dl class="kv">' + (p.cliente && p.cliente.nombre ? '<dt>Cliente</dt><dd>' + EG.esc(p.cliente.nombre) + '</dd>' : '') + (v ? '<dt>Vehículo</dt><dd>' + EG.esc(EG.vehiculo(v)) + (v.patente ? ' · ' + EG.esc(String(v.patente).toUpperCase()) : '') + '</dd>' : '') + '<dt>Trabajo</dt><dd>' + EG.esc(p.titulo) + '</dd></dl>' +
      (p.diagnostico ? '<h3>Diagnóstico y propuesta</h3><pre>' + EG.esc(p.diagnostico) + '</pre>' : '') +
      (conEtapas ? etapasHtml : (nec.length || gNec.length ? '<h3>Trabajo necesario</h3>' + (nec.length ? tabla(nec.map(function (x) { return fila(x, ''); }).join('')) : '') + gNec.map(function (g) { return grupoHtml(g, grupos.indexOf(g)); }).join('') : '') +
      (opc.length || gOpc.length ? '<h3>Recomendado (opcional)</h3>' + (resp ? '<p class="muted">Marca lo que quieres que incluyamos.</p>' : '') + (opc.length ? tabla(opc.map(function (x) { return fila(x, chk(x)); }).join('')) : '') + gOpc.map(function (g) { return grupoHtml(g, grupos.indexOf(g)); }).join('') : '')) +
      totalHtml +
      (p.condiciones ? '<h3>Condiciones</h3><pre>' + EG.esc(p.condiciones) + '</pre>' : '') +
      (cerradoSinPago ? '' : EG.cobroHtml(p.cobro)) +
      '<p class="noprint"><button type="button" class="btn ghost" data-imprimir>Guardar PDF o imprimir</button></p>';
    if (resp) {
      h += '<form class="responder noprint" id="' + pre + '-form"><h3>Tu respuesta</h3>' +
        '<label class="op"><input type="radio" name="' + pre + '-r" value="Autorizo"> Autorizo el trabajo</label>' +
        '<label class="op"><input type="radio" name="' + pre + '-r" value="No autorizo"> No autorizo</label>' +
        '<label class="op"><input type="radio" name="' + pre + '-r" value="Consulta"> Tengo una consulta</label>' +
        '<label class="f"><span>Tu nombre *</span><input name="nombre" maxlength="80" autocomplete="name" required></label>' +
        '<label class="f"><span>Mensaje (opcional; obligatorio si es consulta)</span><textarea name="mensaje" maxlength="1000" rows="3"></textarea></label>' +
        '<button class="btn go" type="submit">Enviar respuesta</button>' +
        '<p class="muted peq">Queda registrada con fecha y hora. Tu nombre se anota tal como lo escribes. Eisen Garage confirma la autorización y te contacta. <a href="../privacidad/">Privacidad</a>.</p>' +
        '<div class="msg" role="status"></div></form>';
    }
    return h + '</article>';
  };
  EG.activarPresupuesto = function (raiz, p, k, idx, extra, alResponder) {
    var pre = 'ps' + idx, iva = EG.iva(p);
    var imp = raiz.querySelector('#' + pre + ' [data-imprimir]'); if (imp) imp.addEventListener('click', function () { EG.imprimir(raiz.querySelector('#' + pre), 'Presupuesto ' + (p.codigo || '') + ' · Eisen Garage'); });
    // 1.41 (C1): un presupuesto cerrado (autorizado, rechazado o vencido) se muestra tal como se armó: nada se recalcula.
    if (!p.puede_responder || !raiz.querySelector('#' + pre + '-form')) return;
    var sels = raiz.querySelectorAll('.' + pre + '-sel');
    var fijo = (p.items || []).filter(function (x) { return !x.opcional && !x.alternativa; }).reduce(function (s, x) { return s + (Number(x.total) || 0); }, 0);
    var gruposNec = {}; (p.items || []).forEach(function (x) { if (x.alternativa && !x.opcional) gruposNec[String(x.alternativa).toLowerCase()] = x.alternativa; });
    var elegidos = function () { var l = []; Array.prototype.forEach.call(sels, function (c) { if (c.checked && c.value) l.push(c.value); }); return l; };
    var faltan = function () {
      var ids = elegidos(), ok = {};
      (p.items || []).forEach(function (x) { if (x.alternativa && ids.indexOf(x.id) >= 0) ok[String(x.alternativa).toLowerCase()] = true; });
      return Object.keys(gruposNec).filter(function (g) { return !ok[g]; }).map(function (g) { return gruposNec[g]; });
    };
    var recalcular = function () {
      var neto = fijo; Array.prototype.forEach.call(sels, function (c) { if (c.checked) neto += Number(c.getAttribute('data-t')) || 0; });
      var el = raiz.querySelector('#' + pre + '-tot'); if (el) el.textContent = EG.pesos(EG.conIva(neto, iva));
      var res = raiz.querySelector('#' + pre + '-res');
      if (res) { var sel = EG.conIva(neto, iva), ex = Number(res.getAttribute('data-extra')) || 0;
        raiz.querySelector('#' + pre + '-res-sel').textContent = EG.pesos(sel); raiz.querySelector('#' + pre + '-res-tot').textContent = EG.pesos(Math.max(0, sel + ex)); }
      var fl = raiz.querySelector('#' + pre + '-falta'), f = faltan(); if (fl) fl.textContent = f.length ? 'Falta elegir: ' + f.join(', ') + '.' : '';
    };
    // 1.34: casilla por etapa y subtotales por etapa.
    var ets = raiz.querySelectorAll('.' + pre + '-et');
    var deEtapa = function (e) { return Array.prototype.filter.call(sels, function (c) { return c.getAttribute('data-e') === e; }); };
    var etapas = function () {
      Array.prototype.forEach.call(ets, function (et) {
        var e = et.getAttribute('data-e'), cs = deEtapa(e), n = 0, si = 0, nombres = {};
        cs.forEach(function (c) {
          if (c.type === 'checkbox') { n++; if (c.checked) si++; }
          else if (!nombres[c.name]) { nombres[c.name] = true; n++; var sel = raiz.querySelector('input[name="' + c.name + '"]:checked'); if (sel && sel.value) si++; }
        });
        et.checked = n > 0 && si === n; et.indeterminate = si > 0 && si < n;
      });
      Array.prototype.forEach.call(raiz.querySelectorAll('[id^="' + pre + '-st"]'), function (el) {
        var e = el.id.slice((pre + '-st').length), neto = Number(el.getAttribute('data-fijo')) || 0;
        deEtapa(e).forEach(function (c) { if (c.checked) neto += Number(c.getAttribute('data-t')) || 0; });
        el.textContent = EG.pesos(EG.conIva(neto, iva));
      });
    };
    Array.prototype.forEach.call(ets, function (et) {
      et.addEventListener('change', function () {
        var e = et.getAttribute('data-e'), vistos = {};
        deEtapa(e).forEach(function (c) {
          if (c.type === 'checkbox') { c.checked = et.checked; return; }
          if (vistos[c.name]) return; vistos[c.name] = true;
          var g = raiz.querySelectorAll('input[name="' + c.name + '"]'), ninguna = Array.prototype.filter.call(g, function (r) { return !r.value; })[0];
          if (et.checked) { if (!raiz.querySelector('input[name="' + c.name + '"]:checked') || (ninguna && ninguna.checked)) g[0].checked = true; }
          else if (ninguna) ninguna.checked = true;
        });
        recalcular(); etapas();
      });
    });
    Array.prototype.forEach.call(sels, function (c) { c.addEventListener('change', function () { recalcular(); etapas(); }); });
    recalcular(); etapas();
    var f = raiz.querySelector('#' + pre + '-form'); if (!f) return;
    var clave = EG.clave();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var r = (f.querySelector('input[name="' + pre + '-r"]:checked') || {}).value, msg = f.querySelector('.msg'), btn = f.querySelector('button[type=submit]');
      if (!r) { msg.textContent = 'Elige una opción.'; return; }
      if (r === 'Autorizo' && faltan().length) { msg.textContent = 'Para autorizar, elige una opción en: ' + faltan().join(', ') + '.'; return; }
      var body = { accion: 'responder', k: k, revision: p.revision, respuesta: r, opcionales: r === 'Autorizo' ? elegidos() : [], nombre: f.elements.nombre.value.trim(), mensaje: f.elements.mensaje.value.trim(), clave: clave };
      if (extra) Object.assign(body, extra);
      btn.disabled = true; msg.textContent = 'Enviando…';
      EG.post(body).then(function (res) {
        if (res.ok && alResponder) alResponder(f, body); // 1.57
        else if (res.ok) { f.innerHTML = '<div class="aviso ok">¡Gracias! Recibimos tu respuesta (' + EG.esc(r) + '). Eisen Garage la revisará y te contactará.</div>'; }
        else { btn.disabled = false; msg.textContent = (res.error && res.error.message) || 'No se pudo enviar.'; if (res.error && res.error.code === 'CAMBIO') clave = EG.clave(); }
      });
    });
  };

  /* ── Estado de cuenta (A2) ── 1.36.1: pendiente de pago → abonos → total por pagar → por facturar → sin factura → ya pagado (plegado). */
  EG.cuentaHtml = function (c) {
    var t = c.totales || {}, saldo = Number(t.saldo) || 0, P = EG.pesos, X = EG.esc;
    var fila = function (d, m, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + d + '</td><td class="n">' + m + '</td></tr>'; };
    var tarj = function (x) {
      var uno = x.cobros.length === 1 && x.cobros[0].descripcion === x.descripcion;
      var ab = Number(x.abonado) || 0;
      return '<div class="card trab"><div class="meta">' + X(EG.fecha(x.fecha)) + (x.vehiculo ? ' · ' + X(x.vehiculo) : '') + '</div>' + (uno ? '' : '<div>' + X(x.descripcion) + '</div>') +
        '<table class="items">' + x.cobros.map(function (k) { return fila(X(k.descripcion) + (k.nota ? '<br><i class="muted peq">' + X(k.nota) + '</i>' : ''), P(k.monto)); }).join('') +
        (x.cobros.length > 1 ? fila('Total', P(x.total), 'g') : '') +
        (!x.saldado && ab > 0 ? fila('Abonado', '−' + P(ab)) + fila('Por pagar', P(x.total - ab), 'g') : '') + '</table></div>';
    };
    var ts = c.trabajos || [], abiertos = ts.filter(function (x) { return x.saldado !== true; }), pagados = ts.filter(function (x) { return x.saldado === true; });
    var h = '<p class="muted peq" style="margin:0 0 8px">Al ' + X(EG.fecha(c.al)) + (c.vence ? ' · disponible hasta el ' + X(EG.fecha(c.vence)) : '') + '. Montos con IVA incluido.</p>';
    // 1. Pendiente de pago
    var subt = 0;
    if (abiertos.length) {
      subt = abiertos.reduce(function (s, x) { return s + (Number(x.total) || 0) - (Number(x.abonado) || 0); }, 0);
      h += '<h3>Pendiente de pago</h3>' + abiertos.map(tarj).join('');
      if (abiertos.length > 1) h += '<div class="card"><table class="tot">' + fila('Subtotal pendiente', P(subt), 'g') + '</table></div>';
    }
    // 2. Abonos: lo que cubrió cada pago y cómo quedó
    var pg = c.pagos || [], aFavor = 0;
    var abono = function (x) {
      var sa = Number(x.sin_asignar) || 0; aFavor += sa > 0 ? sa : 0;
      var est = x.pendiente_cierre ? '<tr class="g"><td>Pendiente de cierre</td><td class="n">' + (sa > 0 ? P(sa) + ' a favor' : '') + '</td></tr>' : sa > 0 ? fila('Queda a tu favor', P(sa), 'g') : '<tr class="g"><td>Cubierto justo</td><td class="n">✓</td></tr>';
      return '<div class="card"><div class="meta">' + X(EG.fecha(x.fecha)) + (x.medio ? ' · ' + X(x.medio) : '') + '</div><table class="items">' + fila('<b>Abono</b>', '<b>' + P(x.monto) + '</b>') +
        (x.cubre || []).map(function (k) { return fila('cubre: ' + X(k.descripcion) + (k.nota ? '<br><i class="muted peq">' + X(k.nota) + '</i>' : ''), P(k.monto)); }).join('') + est + '</table></div>';
    };
    var recientes = pg.filter(function (x) { return (Number(x.sin_asignar) || 0) > 0; }).concat(pg.filter(function (x) { return !((Number(x.sin_asignar) || 0) > 0); }).slice(0, abiertos.length ? 1 : 2));
    var resto = pg.filter(function (x) { return recientes.indexOf(x) < 0; });
    if (pg.length) {
      h += '<h3>Abonos</h3>' + recientes.map(abono).join('');
      if (resto.length) h += '<details><summary><span class="muted">' + resto.length + ' abono(s) anteriores</span></summary><div class="in">' + resto.map(abono).join('') + '</div></details>';
    }
    // 3. Total por pagar
    h += '<div class="card"><table class="tot">' + (abiertos.length && aFavor > 0 ? fila('Pendiente', P(subt)) + fila('A tu favor', '−' + P(aFavor)) : '') +
      fila(saldo > 0 ? 'Total por pagar' : saldo < 0 ? 'Saldo a tu favor' : 'Cuenta al día', P(Math.abs(saldo)), 'g') + '</table></div>';
    if (saldo > 0 && (c.cobro || []).length) h += '<div class="card">' + EG.cobroHtml(c.cobro) + '</div>';
    // 4. Por facturar
    if ((c.por_facturar || []).length) {
      // 1.37: desglose de la factura (los montos de cada línea ya incluyen IVA).
      var tf = c.por_facturar.reduce(function (s, x) { return s + (Number(x.monto) || 0); }, 0);
      var ivf = Number(c.iva_pct) >= 0 && c.iva_pct !== '' && c.iva_pct != null ? Number(c.iva_pct) : 19, nf = Math.round(tf / (1 + ivf / 100));
      h += '<h3>Por facturar</h3><div class="card"><p class="muted peq" style="margin-top:0">Se facturan más adelante (pueden estar ya pagados). Valores con IVA incluido.</p><table class="items">' + c.por_facturar.map(function (x) { return fila(X(x.descripcion), P(x.monto)); }).join('') + '</table>' +
        '<table class="tot">' + fila('Neto', P(nf)) + fila('IVA ' + ivf + ' %', P(tf - nf)) + fila('Total factura', P(tf), 'g') + '</table></div>';
    }
    // 4b (1.36.4). Facturación por evaluar
    if ((c.por_evaluar || []).length) {
      h += '<h3>Facturación por evaluar</h3><div class="card"><p class="muted peq" style="margin-top:0">Se definirá más adelante si se factura.</p><table class="items">' + c.por_evaluar.map(function (x) { return fila(X(x.descripcion) + (x.nota ? '<br><i class="muted peq">' + X(x.nota) + '</i>' : ''), P(x.monto)); }).join('') + '</table></div>';
    }
    // 5. Sin factura
    if ((c.sin_factura || []).length) {
      h += '<h3>Sin factura</h3><div class="card"><p class="muted peq" style="margin-top:0">Compras por encargo: se rinden con el comprobante de compra.</p><table class="items">' + c.sin_factura.map(function (x) { return fila(X(x.descripcion) + (x.pagado ? ' <span class="muted">· pagado</span>' : ''), P(x.monto)); }).join('') + '</table></div>';
    }
    if ((c.documentos || []).length) h += '<h3>Documentos emitidos</h3><div class="card"><table class="items">' + c.documentos.map(function (x) { return fila(X(x.tipo) + (x.folio ? ' N° ' + X(x.folio) : '') + (x.fecha ? ' · ' + X(EG.fecha(x.fecha)) : ''), x.total != null ? P(x.total) : ''); }).join('') + '</table></div>';
    // 6. Ya pagado (plegado)
    if (pagados.length) {
      var tp = pagados.reduce(function (s, x) { return s + (Number(x.total) || 0); }, 0), ult = pagados.reduce(function (m, x) { return x.fecha > m ? x.fecha : m; }, '');
      h += '<details><summary><b>Ya pagado</b><span class="muted">' + pagados.length + ' trabajo(s) y compra(s) hasta el ' + X(EG.fecha(ult)) + ' · ' + P(tp) + '</span></summary><div class="in">' + pagados.map(tarj).join('') + '</div></details>';
    }
    return h;
  };
  /* ── 1.45: enlace directo: un documento para una persona (presupuesto, cuenta o ambos, con o sin solicitud de transferencia) ── */
  EG.lineasHtml = function (l) {
    return (l || []).map(function (x) { var m = Number(x.monto) || 0; return '<tr><td>' + EG.esc(x.texto) + (x.al ? ' (al ' + EG.esc(EG.fecha(x.al)) + ')' : '') + '</td><td class="n">' + (m < 0 ? '−' + EG.pesos(-m) : EG.pesos(m)) + '</td></tr>'; }).join('');
  };
  /** Un solo total: si la solicitud pide lo ya realizado, reemplaza al saldo que traía el presupuesto (nunca se suman los dos). */
  EG.directoResumen = function (resumen, sol) {
    if (!sol || !(sol.lineas || []).length) return resumen;
    var r = {}; Object.keys(resumen || {}).forEach(function (k) { r[k] = resumen[k]; });
    if (sol.lineas.some(function (x) { return x.tipo === 'saldo' || x.tipo === 'cobro'; })) { delete r.saldo; delete r.saldo_al; delete r.saldo_texto; }
    r.lineas = sol.lineas; return r;
  };
  EG.directoHtml = function (d, k) {
    if (d.hechos) return EG.paginaHtml(d, k); // 1.57
    var X = EG.esc, v = d.vehiculo, p = d.presupuesto, sol = d.solicitud, h = '';
    var hasta = d.vence_en ? new Date(d.vence_en) : null;
    h += '<div class="card"><p class="muted" style="margin:0">Preparado para</p><h1 style="margin:2px 0 6px">' + X(d.para) + '</h1>' +
      (v ? '<div class="veh">' + EG.patente(v.patente) + '<div><b>' + X(EG.vehiculo(v)) + '</b></div></div>' : '') +
      (d.nota ? '<pre style="margin-top:12px">' + X(d.nota) + '</pre>' : '') +
      '<p class="muted peq" style="margin-bottom:0">Preparado el ' + X(EG.fecha(d.fecha)) + (hasta && !isNaN(hasta) && !d.vista_admin ? ' · este enlace funciona hasta el ' + X(EG.fecha(d.vence_en)) : '') + '. Es personal: no lo compartas.</p></div>';
    var pideEnPs = false;
    if (d.presupuesto_id && !p) h += '<div class="card"><div class="aviso">El presupuesto de este enlace ya no está disponible. Pide uno actualizado a Eisen Garage.</div></div>';
    if (p) {
      if ((d.cobro || []).length) p.cobro = d.cobro;
      var cerrado = !p.puede_responder && !(p.estado === 'Autorizado' && p.totales && p.totales.aceptado);
      if (sol && !cerrado) { p.resumen = EG.directoResumen(p.resumen, sol); pideEnPs = true; }
      h += '<div id="edPs">' + EG.presupuestoHtml(p, k, 0) + '</div>';
    }
    if (sol && !pideEnPs) {
      var tot = sol.lineas.reduce(function (s, x) { return s + (Number(x.monto) || 0); }, 0);
      h += '<div class="card" id="edSol"><h2>Solicitud de transferencia</h2><table class="tot">' + EG.lineasHtml(sol.lineas) + '<tr class="g"><td>Total a transferir</td><td class="n" id="edTot">' + EG.pesos(Math.max(0, tot)) + '</td></tr></table>' +
        (tot > 0 ? EG.cobroHtml((d.cobro || []).length ? d.cobro : (p && p.cobro) || []) : '') + '</div>';
    }
    if (d.cuenta) {
      if (!sol && !p) d.cuenta.cobro = d.cobro;
      h += '<div id="edCta"><h2>Estado de cuenta</h2>' + (sol ? '<p class="muted peq">Es el detalle de tu cuenta. Lo que se pide transferir es el total de más arriba.</p>' : '') + EG.cuentaHtml(d.cuenta) + '</div>';
    }
    h += '<p class="noprint"><button type="button" class="btn" data-pdf>Guardar todo en PDF</button></p>';
    return h;
  };
  /** 1.49: solicitud de transferencia dentro del portal. */
  EG.transferenciaHtml = function (t) {
    var E = EG.esc, l = (t.solicitud || {}).lineas || [], tot = l.reduce(function (s, x) { return s + (Number(x.monto) || 0); }, 0);
    return '<div class="card">' + (t.vehiculo ? '<p style="margin-top:0"><b>' + E(EG.vehiculo(t.vehiculo)) + '</b></p>' : '') + (t.nota ? '<pre style="margin-bottom:8px">' + E(t.nota) + '</pre>' : '') +
      '<table class="tot">' + EG.lineasHtml(l) + '<tr class="g"><td>Total a transferir</td><td class="n">' + EG.pesos(Math.max(0, tot)) + '</td></tr></table>' + (tot > 0 ? EG.cobroHtml(t.cobro || []) : '') +
      '<p class="muted peq" style="margin-bottom:0">Preparada el ' + E(EG.fecha(t.fecha)) + (t.codigo ? ' · ' + E(t.codigo) : '') + '. Cuando transfieras, mándanos el comprobante por WhatsApp. Si ya pagaste, no la tomes en cuenta.</p></div>';
  };
  EG.activarDirecto = function (raiz, d, k) {
    if (d.hechos) { EG.activarPagina(raiz, d, k); return; } // 1.57
    if (d.presupuesto) EG.activarPresupuesto(raiz, d.presupuesto, k, 0, { directo: true, presupuesto_id: d.presupuesto_id });
    var b = raiz.querySelector('[data-pdf]'); if (b) b.addEventListener('click', function () { EG.imprimir(raiz, 'Eisen Garage ' + (d.codigo || '') + ' · ' + (d.para || '')); });
  };

  /* ── 1.57: una sola página para presupuesto, cobro o los dos ──
   * La misma función la usa EG Registro para mostrarla y editarla (opc.lapiz = true agrega los lápices; el cliente nunca los ve).
   * Los id y clases ps0-* son los de siempre: activarPresupuesto calcula igual que en el presupuesto anterior. */
  EG.paginaHtml = function (d, k, opc) {
    opc = opc || {};
    var X = EG.esc, P = EG.pesos, v = d.vehiculo, p = d.presupuesto, hs = d.hechos || [], lin = (d.solicitud || {}).lineas || [], info = opc.hechos || [], h = '';
    var L = function (que, dice) { return opc.lapiz ? '<button type="button" class="lapiz" data-lapiz="' + X(que) + '" aria-label="Editar ' + X(dice) + '">✏️</button>' : ''; };
    var mas = function (que, txt) { return opc.lapiz && txt ? '<button type="button" class="mas" data-lapiz="' + X(que) + '">' + X(txt) + '</button>' : ''; };
    var hasta = d.vence_en ? new Date(d.vence_en) : null, ahora = lin.reduce(function (s, x) { return s + (Number(x.monto) || 0); }, 0), otras = lin.filter(function (x) { return x.tipo !== 'cobro' || x.monto < 0; });
    var resp = !!(p && p.puede_responder), aut = !!(p && p.estado === 'Autorizado' && p.totales && p.totales.aceptado);
    h += '<div class="card pg-cab"><p class="muted">Preparado para</p><h1>' + X(d.para) + L('para', 'el nombre') + '</h1>' +
      (v ? '<div class="veh">' + EG.patente(v.patente) + '<div><b>' + X(EG.vehiculo(v)) + '</b></div></div>' : '') +
      (!hs.length && p ? (d.lectura ? '<div class="pg-d"><span>🛣️ ' + (/horas$/.test(d.lectura) ? 'Horas de uso' : 'Kilometraje') + '</span><b>' + X(d.lectura) + '</b>' + L('kmps', 'el km') + '</div>' : mas('kmps', opc.kmps)) : '') +
      (d.nota ? '<div class="pg-nota"><pre>' + X(d.nota) + '</pre>' + L('nota', 'el mensaje') + '</div>' : mas('nota', 'Agregar un mensaje')) +
      '<p class="muted peq">' + (d.actualizado ? 'Actualizado el ' + X(EG.fecha(d.actualizado)) : 'Preparado el ' + X(EG.fecha(d.fecha))) + (hasta && !isNaN(hasta) && !d.vista_admin ? ' · este enlace funciona hasta el ' + X(EG.fecha(d.vence_en)) : '') + '. Es personal: no lo compartas. Valores con IVA incluido.</p></div>';
    // 1. Ya realizado
    if (hs.length || lin.length) {
      h += '<section class="pg-sec hecho" id="pgHecho"><h2><i>✓</i> ' + (hs.length ? 'Ya realizado, por pagar' : 'Por pagar ahora') + '</h2>' + hs.map(function (t, i) {
        var f = info[i] || {};
        return '<div class="card pg-t"><div class="pg-tt"><b>' + X(t.titulo) + '</b><span class="muted">' + X([EG.fecha(t.fecha), t.vehiculo].filter(Boolean).join(' · ')) + '</span></div>' +
          (t.hecho ? '<div class="pg-ed"><pre>' + X(t.hecho) + '</pre>' + (f.fijo ? '' : L('hecho:' + i, 'qué se hizo')) + '</div>' : mas('hecho:' + i, f.fijo ? '' : 'Escribir qué se hizo')) +
          (f.revisar && opc.lapiz ? '<button type="button" class="mas ojo" data-lapiz="hecho:' + i + '">Revisa este texto: el cliente lo va a leer</button>' : '') +
          t.lineas.map(function (x, j) {
            return '<div class="pg-l"><span>' + X(x.texto) + (x.pagado > 0 ? '<small>Total ' + P(x.monto) + ' · abonado ' + P(x.pagado) + '</small>' : '') + '</span><b>' + P(x.falta) + '</b>' + L('linea:' + i + ':' + j, x.texto) + '</div>';
          }).join('') + mas('cobro:' + i, f.fijo ? '' : 'Agregar otro cobro') +
          (t.lectura ? '<div class="pg-d"><span>🛣️ ' + (/horas$/.test(t.lectura) ? 'Horas de uso' : 'Kilometraje') + '</span><b>' + X(t.lectura) + '</b>' + L('km:' + i, 'el km') + '</div>' : mas('km:' + i, f.km)) +
          (t.proximas ? '<div class="pg-d"><span>🔧 Próxima mantención</span><b>' + t.proximas.map(X).join('<br>') + '</b>' + L('prox:' + i, 'la próxima mantención') + '</div>' : mas('prox:' + i, f.px)) + '</div>';
      }).join('') +
        (otras.length ? '<div class="card pg-t">' + otras.map(function (x) { var m = Number(x.monto); return '<div class="pg-l"><span>' + X(x.texto) + '</span><b>' + (m < 0 ? '−' + P(-m) : P(m)) + '</b>' + (x.tipo === 'cobro' ? '' : L('extra', x.texto)) + '</div>'; }).join('') + '</div>' : '') +
        '<div class="pg-tot"><span>Por pagar ahora</span><b id="pgAhora">' + P(Math.max(0, ahora)) + '</b></div></section>';
    }
    // 2. Por hacer
    if (d.presupuesto_id && !p) h += '<div class="card"><div class="aviso">El presupuesto de este enlace ya no está disponible. Pide uno actualizado a Eisen Garage.</div></div>';
    if (p) h += EG.paginaPresupuestoHtml(p, L, mas, ahora, lin, resp, aut);
    // 3. Responder
    if (resp) h += EG.paginaResponderHtml();
    // 4. Cómo pagar
    var cob = (d.cobro || []).length ? d.cobro : (p && p.cobro) || [], pagar = ahora > 0 || resp || aut;
    if (pagar && (cob.length || opc.lapiz)) h += '<div class="card pg-pago">' + (cob.length ? EG.cobroHtml(cob).replace('</h3>', L('pago', 'cómo pagar') + '</h3>') : mas('pago', 'Elegir a qué cuenta paga')) +
      (cob.length ? '<p class="muted peq">' + (ahora > 0 ? 'Cuando transfieras, mándanos el comprobante por WhatsApp. Si ya pagaste, no lo tomes en cuenta.' : 'Autorizar no es pagar: te avisamos cuando corresponda transferir.') + '</p>' : '') + '</div>';
    if (d.cuenta) h += '<details class="pg-cta" id="edCta"><summary><b>Ver mi estado de cuenta</b></summary><div class="in"><p class="muted peq">Es el detalle de tu cuenta. Lo que se pide pagar es solo lo de más arriba.</p>' + EG.cuentaHtml(d.cuenta) + '</div></details>';
    h += '<div id="pgComp">' + (aut ? EG.comprobanteHtml({ cuando: EG.fecha(p.cerrado), total: p.totales.aceptado.total, codigo: p.codigo }) : '') + '</div>';
    return '<div class="pg">' + h + (opc.lapiz ? '' : '<p class="noprint"><button type="button" class="btn" data-pdf>' + (aut ? 'Guardar comprobante (PDF)' : 'Guardar en PDF') + '</button></p>') + '</div>';
  };
  /** Lo que se propone hacer: cada cosa en una línea, con su precio final. */
  EG.paginaPresupuestoHtml = function (p, L, mas, ahora, lin, resp, aut) {
    var X = EG.esc, P = EG.pesos, iva = EG.iva(p), ci = function (n) { return EG.conIva(n, iva); }, items = p.items || [], pre = 'ps0', grupos = {}, ng = 0, secs = [], sIdx = {};
    var etapas = items.some(function (x) { return !!x.etapa; }), acep = items.some(function (x) { return x.aceptado !== undefined; });
    items.forEach(function (x) { if (!x.alternativa) return; var g = String(x.alternativa).toLowerCase(); if (!grupos[g]) grupos[g] = { nombre: x.alternativa, opcional: !!x.opcional, items: [], n: ng++ }; grupos[g].items.push(x); });
    items.forEach(function (x) {
      var g = x.alternativa ? grupos[String(x.alternativa).toLowerCase()] : null, n = etapas ? (x.etapa ? String(x.etapa) : 'Otros') : (g ? g.opcional : x.opcional) ? 'Recomendado (opcional)' : '', key = n.toLowerCase();
      if (g && g.items[0] !== x) return; // el grupo completo va donde aparece su primera opción
      if (sIdx[key] === undefined) { sIdx[key] = secs.length; secs.push({ nombre: n, partes: [] }); }
      secs[sIdx[key]].partes.push(g || x);
    });
    if (!etapas) secs.sort(function (a, b) { return (a.nombre ? 1 : 0) - (b.nombre ? 1 : 0); });
    var fila = function (x, input) {
      var c = Number(x.cantidad) || 1, det = c !== 1 || x.unidad ? EG.num(c) + (x.unidad ? ' ' + x.unidad : '') + (c !== 1 ? ' × ' + P(ci(x.precio_unitario)) : '') : '';
      var cuerpo = input + '<span>' + X(x.descripcion) + (det ? '<small>' + X(det) + '</small>' : '') + (x.aceptado === true ? '<small class="si">✓ Incluido</small>' : x.aceptado === false ? '<small>No incluido</small>' : '') + '</span><b>' + P(ci(x.total)) + '</b>';
      return '<div class="pg-l' + (x.aceptado === false ? ' no' : '') + '">' + (input ? '<label>' + cuerpo + '</label>' : cuerpo) + (aut ? '' : L('item:' + items.indexOf(x), x.descripcion)) + '</div>';
    };
    var fijo = 0, cuerpo = secs.map(function (s, si) {
      var fijoS = 0, totS = 0, eleg = 0, filas = s.partes.map(function (x) {
        if (x.items) {
          eleg++; var nom = pre + '-g' + x.n;
          return '<div class="pg-g"><h4>' + X(x.nombre) + (resp ? ' <span class="muted">· elige una' + (x.opcional ? ' (o ninguna)' : '') + '</span>' : '') + '</h4>' + x.items.map(function (y, yi) {
            if (acep ? y.aceptado === true : yi === 0) totS += Number(y.total) || 0;
            return fila(y, resp ? '<input type="radio" class="' + pre + '-sel" name="' + nom + '" value="' + X(y.id) + '" data-t="' + Number(y.total) + '"' + (etapas ? ' data-e="' + si + '"' + (yi === 0 ? ' checked' : '') : '') + '>' : '');
          }).join('') + (resp && x.opcional ? '<div class="pg-l"><label><input type="radio" class="' + pre + '-sel" name="' + nom + '" value="" data-t="0"' + (etapas ? ' data-e="' + si + '"' : ' checked') + '><span>Ninguna</span></label></div>' : '') + '</div>';
        }
        if (!x.opcional) { fijoS += Number(x.total) || 0; totS += Number(x.total) || 0; return fila(x, ''); }
        eleg++; if (!acep || x.aceptado === true) totS += Number(x.total) || 0;
        return fila(x, resp ? '<input type="checkbox" class="' + pre + '-sel" value="' + X(x.id) + '" data-t="' + Number(x.total) + '"' + (etapas ? ' data-e="' + si + '" checked' : '') + '>' : '');
      }).join('');
      fijo += fijoS;
      return (s.nombre ? '<h3>' + (etapas && resp && eleg ? '<label class="opc etapa"><input type="checkbox" class="' + pre + '-et" data-e="' + si + '" checked> ' + X(s.nombre) + '</label>' : X(s.nombre)) + '</h3>' : '') + filas +
        (etapas ? '<div class="pg-sub"><span>Subtotal ' + X(s.nombre) + '</span><b id="' + pre + '-st' + si + '" data-fijo="' + fijoS + '">' + P(ci(totS)) + '</b></div>' : '');
    }).join('');
    var t = p.totales || {}, rs = p.resumen || {}, cerrado = !resp && !aut;
    var aviso = aut ? '<div class="aviso ok">Presupuesto autorizado' + (p.cerrado ? ' el ' + X(EG.fecha(p.cerrado)) : '') + '.</div>' : p.estado === 'Rechazado' ? '<div class="aviso">Presupuesto no autorizado' + (p.cerrado ? ' (' + X(EG.fecha(p.cerrado)) + ')' : '') + '.</div>' : p.vencido ? '<div class="aviso">Este presupuesto venció el ' + X(EG.fecha(p.vence)) + '. Pide uno actualizado a Eisen Garage.</div>' : '';
    var base = aut ? t.aceptado.total : resp ? ci(fijo) : etapas && t.todo ? t.todo.total : (t.necesario || {}).total || 0, elige = items.some(function (x) { return x.opcional || x.alternativa; });
    var suelto = items.filter(function (x) { return !x.opcional && !x.alternativa; }), dif = suelto.length > 1 && suelto.reduce(function (s, x) { return s + ci(x.total); }, 0) !== ci(suelto.reduce(function (s, x) { return s + (Number(x.total) || 0); }, 0));
    var h = '<section class="pg-sec hacer" id="' + pre + '"><h2><i>' + (aut ? '✓' : '?') + '</i> ' + (aut ? 'Autorizado' : cerrado ? 'Presupuesto' : 'Por hacer, si lo apruebas') + '</h2>' + aviso + '<div class="card pg-t"><div class="pg-tt"><b>' + X(p.titulo) + (aut ? '' : L('titulo', 'el título')) + '</b><span class="muted">Presupuesto ' + X(p.codigo) + (p.revision > 1 ? ' · versión ' + X(p.revision) : '') + (p.vence && !aut ? ' · válido hasta el ' + X(EG.fecha(p.vence)) : '') + '</span></div>' +
      (p.diagnostico ? '<div class="pg-ed"><pre>' + X(p.diagnostico) + '</pre>' + (aut ? '' : L('diag', 'la explicación')) + '</div>' : aut ? '' : mas('diag', 'Explicar qué se encontró')) +
      (resp && elige ? '<p class="muted peq">' + (etapas ? 'Todo parte marcado. Desmarca lo que no quieras: el total cambia solo.' : 'Elige lo que quieres: el total cambia solo.') + '</p>' : '') + cuerpo + (aut ? '' : mas('item:nuevo', 'Agregar algo al presupuesto')) +
      (p.condiciones ? '<div class="pg-ed pg-cond"><div><b>Condiciones</b><pre>' + X(p.condiciones) + '</pre></div>' + (aut ? '' : L('cond', 'las condiciones')) + '</div>' : aut ? '' : mas('cond', 'Agregar condiciones')) + '</div>' +
      '<div class="pg-tot"><span>' + (aut ? 'Total autorizado' : resp ? 'Si apruebas' : 'Total' + ((t.necesario || {}).desde ? ' desde' : '')) + '</span><b' + (resp ? ' id="' + pre + '-tot"' : '') + '>' + P(base) + '</b></div>' + (resp ? '<p class="pg-falta" id="' + pre + '-falta"></p>' : '') + (dif && !aut ? '<p class="muted peq">La suma puede variar unos pesos por redondeo.</p>' : '');
    // Lo que se transferiría si aprueba: solo cuando hay algo más que el presupuesto. Autorizado o cerrado no vuelve a sumar.
    var conSaldo = rs.saldo_al && !lin.some(function (x) { return x.tipo === 'saldo' || x.tipo === 'cobro'; }) ? Number(rs.saldo) || 0 : 0, fondo = Number(rs.fondo) || 0, extra = ahora + conSaldo + fondo;
    if (resp && (lin.length || conSaldo || fondo)) h += '<div class="card pg-jun" id="' + pre + '-res" data-extra="' + extra + '"><h3>Si apruebas, todo junto</h3>' +
      (lin.length ? '<div class="pg-l"><span>Por pagar ahora</span><b>' + (ahora < 0 ? '−' + P(-ahora) : P(ahora)) + '</b></div>' : '') + '<div class="pg-l"><span>Lo que apruebes</span><b id="' + pre + '-res-sel">' + P(base) + '</b></div>' +
      (conSaldo ? '<div class="pg-l"><span>' + (conSaldo < 0 ? 'Saldo a tu favor' : X(rs.saldo_texto || 'Saldo pendiente de cuentas anteriores')) + ' (al ' + X(EG.fecha(rs.saldo_al)) + ')</span><b>' + (conSaldo < 0 ? '−' + P(-conSaldo) : P(conSaldo)) + '</b></div>' : '') +
      (fondo ? '<div class="pg-l"><span>' + X(rs.fondo_texto) + '<small>Queda a tu favor y se descuenta a medida que se usa.</small></span><b>' + P(fondo) + '</b></div>' : '') +
      '<div class="pg-sub g"><span>Total</span><b id="' + pre + '-res-tot">' + P(Math.max(0, base + extra)) + '</b></div></div>';
    if (aut && fondo) h += '<p class="muted peq">También se acordó: ' + X(rs.fondo_texto) + ' ' + P(fondo) + '.</p>';
    return h + '</section>';
  };
  EG.paginaResponderHtml = function () {
    return '<form class="card responder noprint" id="ps0-form"><h2>¿Lo hacemos?</h2><div class="pg-r"><label><input type="radio" name="ps0-r" value="Autorizo"><span>👍 Autorizo</span></label><label><input type="radio" name="ps0-r" value="No autorizo"><span>No por ahora</span></label><label><input type="radio" name="ps0-r" value="Consulta"><span>Tengo una consulta</span></label></div>' +
      '<label class="f"><span>Tu nombre *</span><input name="nombre" maxlength="80" autocomplete="name" required></label><label class="f"><span>Mensaje (opcional; obligatorio si es consulta)</span><textarea name="mensaje" maxlength="1000" rows="2"></textarea></label>' +
      '<button class="btn go" type="submit">Enviar respuesta</button><p class="muted peq">Queda registrada con fecha y hora, y Eisen Garage te confirma. <a href="../privacidad/">Privacidad</a>.</p><div class="msg" role="status"></div></form>';
  };
  /** Comprobante de lo autorizado: el enlace vence, esto le queda al cliente. */
  EG.comprobanteHtml = function (c) {
    return '<div class="card pg-comp"><h2>Comprobante de autorización</h2><dl class="kv"><dt>Presupuesto</dt><dd>' + EG.esc(c.codigo) + '</dd>' + (c.nombre ? '<dt>Autorizó</dt><dd>' + EG.esc(c.nombre) + '</dd>' : '') + (c.cuando ? '<dt>Cuándo</dt><dd>' + EG.esc(c.cuando) + '</dd>' : '') + '<dt>Total autorizado</dt><dd><b>' + EG.pesos(c.total) + '</b></dd></dl>' +
      '<p class="muted peq">Autorizar no es pagar: este comprobante no acredita un pago. No es boleta ni factura.</p></div>';
  };
  EG.activarPagina = function (raiz, d, k, opc) {
    opc = opc || {}; var p = d.presupuesto;
    if (p) EG.activarPresupuesto(raiz, p, k, 0, { directo: true, presupuesto_id: d.presupuesto_id }, function (f, body) {
      var a = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; }, tot = raiz.querySelector('#ps0-tot'), auto = body.respuesta === 'Autorizo';
      f.innerHTML = '<div class="aviso ok">' + (auto ? '¡Listo! Recibimos tu autorización. Eisen Garage te confirma pronto.' : '¡Gracias! Recibimos tu respuesta. Eisen Garage te va a contactar.') + '</div>';
      Array.prototype.forEach.call(raiz.querySelectorAll('.ps0-sel,.ps0-et'), function (x) { x.disabled = true; });
      if (!auto) return;
      var c = raiz.querySelector('#pgComp'); if (c) c.innerHTML = EG.comprobanteHtml({ codigo: p.codigo, nombre: body.nombre, cuando: EG.fecha(EG.hoy()) + ', ' + z(a.getHours()) + ':' + z(a.getMinutes()), total: Number(String(tot ? tot.textContent : '').replace(/\D/g, '')) });
      var b = raiz.querySelector('[data-pdf]'); if (b) b.textContent = 'Guardar comprobante (PDF)';
    });
    if (opc.previa) return; // en EG Registro es solo para mirar
    var b = raiz.querySelector('[data-pdf]'); if (b) b.addEventListener('click', function () { EG.imprimir(raiz, 'Eisen Garage ' + (d.codigo || '') + ' · ' + (d.para || '')); });
  };

  /** 1.36.1: aviso corto de la cuenta para el menú del portal. */
  EG.cuentaAviso = function (c) {
    var s = Number((c && c.totales || {}).saldo) || 0;
    return s > 0 ? { txt: EG.pesos(s) + ' por pagar', warn: true } : s < 0 ? { txt: EG.pesos(-s) + ' a tu favor' } : { txt: 'al día', ok: true };
  };

  w.EG = EG;
})(window);
