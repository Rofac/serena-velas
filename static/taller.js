/* ================================================================ TALLER (Serena): insumos, costo de cada vela, fabricar
   - Insumos: cera, esencias, mechas, frascos… con lo que hay y lo que sale cada uno.
   - Costo de cada vela: la "receta" (cuánto de cada insumo lleva) → costo real y ganancia.
   - Fabricar: "hice 20 velas" → descuenta los insumos y suma las velas al stock.
   - En cada pedido / encargo: "¿Qué materiales necesito?". */
const TIPOS_INS = { CERA: 'Cera', ESENCIA: 'Esencias y aromas', MECHA: 'Mechas', RECIPIENTE: 'Frascos y recipientes', COLORANTE: 'Colorantes', PACKAGING: 'Packaging', OTRO: 'Otros' };
const UNID = { g: 'gramos', kg: 'kilos', ml: 'ml', l: 'litros', gotas: 'gotas', u: 'unidades' };
const UNID_C = { g: 'g', kg: 'kg', ml: 'ml', l: 'l', gotas: 'gotas', u: 'u.' };
const cantU = (n, u) => `${num(n)} ${UNID_C[u] || u}`;
/* costo por unidad con más decimales (un gramo de cera sale centavos) */
const moneyU = n => '$ ' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: Number(n) < 1 ? 4 : 2 });

/* ---------------------------------------------------------------- INSUMOS */
P.insumos = async (main) => {
  const l = await api('/api/insumos');
  const bajos = l.filter(i => i.bajo), valor = l.reduce((a, i) => a + Math.max(0, i.stock) * i.costo, 0);
  const grupos = Object.keys(TIPOS_INS).map(t => [t, l.filter(i => i.tipo === t)]).filter(g => g[1].length);
  main.innerHTML = cabecera('vela', 'Insumos y materiales', 'Cera, esencias, mechas, frascos… lo que tenés y lo que te sale cada uno',
    `<button class="btn verde grande" id="inN">${ico('mas')} Nuevo insumo</button>`) + `
    <div class="kpis"><div class="kpi" style="--c:var(--pri)"><small>Insumos cargados</small><b>${l.length}</b></div>
      <div class="kpi" style="--c:var(--verde)"><small>Lo que vale lo que tenés</small><b>${money0(valor)}</b><div class="det">a precio de la última compra</div></div>
      <div class="kpi" style="--c:var(--${bajos.length ? 'rojo' : 'turquesa'})"><small>Por terminarse</small><b>${bajos.length}</b><div class="det">${bajos.length ? esc(bajos.slice(0, 3).map(i => i.nombre).join(', ')) : 'todo bien'}</div></div></div>
    ${!l.length ? `<div class="card"><p style="line-height:1.6">Cargá lo que usás para hacer las velas: <b>cera de soja</b> (en gramos), <b>esencias</b> (en ml o gotas), <b>mechas</b>, <b>frascos</b>, <b>cajitas</b>…<br>
      Con eso, en <b>Costo de cada vela</b> armás la receta de cada una y el sistema te dice cuánto te sale y cuánto ganás.</p></div>` : ''}
    ${grupos.map(([t, is]) => `<div class="card"><h3>${esc(TIPOS_INS[t])}</h3><div class="tw"><table class="t"><thead><tr><th>Insumo</th><th class="r">Hay</th><th class="r">Costo</th><th class="r">Avisar con</th><th></th></tr></thead><tbody>
      ${is.map(i => `<tr class="${i.bajo ? 'fila-alerta' : ''}"><td><b>${esc(i.nombre)}</b>${i.en_recetas ? `<div class="muted chico">en ${i.en_recetas} receta${i.en_recetas > 1 ? 's' : ''}</div>` : ''}</td>
        <td class="r"><b style="${i.stock <= 0 ? 'color:var(--rojo)' : i.bajo ? 'color:var(--naranja)' : ''}">${cantU(i.stock, i.unidad)}</b>${i.bajo ? `<div class="chico" style="color:var(--naranja)">¡se está terminando!</div>` : ''}</td>
        <td class="r">${moneyU(i.costo)} <span class="muted chico">por ${UNID_C[i.unidad]}</span></td><td class="r muted">${i.minimo ? cantU(i.minimo, i.unidad) : '—'}</td>
        <td class="r" style="white-space:nowrap"><button class="btn chico verde" data-comp="${i.id}">${ico('mas')} Compré</button>
          <button class="btn chico" data-aj="${i.id}" title="Contar / corregir lo que hay">${ico('hist')}</button><button class="btn chico" data-mov="${i.id}" title="Movimientos">${ico('lista')}</button>
          <button class="btn chico" data-ed="${i.id}" title="Editar">${ico('lapiz')}</button><button class="ab rosa" data-del="${i.id}" data-tip="Borrar">${ico('trash')}</button></td></tr>`).join('')}
      </tbody></table></div></div>`).join('')}`;
  const porId = Object.fromEntries(l.map(i => [i.id, i]));
  $('#inN').onclick = () => editarInsumo();
  main.onclick = async e => {
    const b = e.target.closest('[data-comp],[data-aj],[data-mov],[data-ed],[data-del]'); if (!b) return;
    const i = porId[b.dataset.comp || b.dataset.aj || b.dataset.mov || b.dataset.ed || b.dataset.del];
    if (b.dataset.comp) compraInsumo(i);
    else if (b.dataset.aj) ajusteInsumo(i);
    else if (b.dataset.mov) movsInsumo(i);
    else if (b.dataset.ed) editarInsumo(i);
    else if (await confirmar(`¿Borrar "${esc(i.nombre)}"?`, 'Borrar')) { try { await api(`/api/insumos/${i.id}/borrar`, {}); toast('Insumo borrado'); ir('insumos'); } catch (x) { fallo(x); } }
  };
};
function editarInsumo(i) {
  const nuevo = !i; i = i || { tipo: 'CERA', unidad: 'g', minimo: 0 };
  const m = modal(nuevo ? 'Nuevo insumo' : 'Editar insumo', `<div class="g2">
      <div class="full"><label>Nombre</label><input name="nombre" value="${esc(i.nombre || '')}" placeholder="Ej: Cera de soja, Esencia vainilla, Frasco ámbar 200 cc" autofocus></div>
      <div><label>Tipo</label><select name="tipo">${Object.entries(TIPOS_INS).map(([k, t]) => `<option value="${k}" ${i.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label>Se mide en</label><select name="unidad">${Object.entries(UNID).map(([k, t]) => `<option value="${k}" ${i.unidad === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${nuevo ? `<div><label>¿Cuánto tenés ahora?</label><input name="stock_inicial" inputmode="decimal" placeholder="Ej: 5000"></div>
      <div><label>¿Cuánto pagaste por eso?</label>${campoMonto('name="total_inicial"')}</div>
      <div class="full muted chico" id="inCu">Con lo que tenés y lo que pagaste se calcula el costo de cada ${UNID_C[i.unidad]}.</div>`
      : `<div><label>Costo por ${UNID_C[i.unidad]} (cambia solo con cada compra)</label><input name="costo" inputmode="decimal" value="${esc(fmtIn(i.costo))}"></div><div></div>`}
      <div><label>Avisarme cuando queden menos de</label><input name="minimo" inputmode="decimal" value="${i.minimo ? esc(fmtIn(i.minimo)) : ''}" placeholder="Ej: 1000"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="inOk">${ico('check')} Guardar</button>`, '', 'vela');
  const cu = () => { const c = aNum($('[name=stock_inicial]', m) && $('[name=stock_inicial]', m).value), t = aNum($('[name=total_inicial]', m) && $('[name=total_inicial]', m).value), u = $('[name=unidad]', m).value;
    if ($('#inCu', m)) $('#inCu', m).textContent = c > 0 && t > 0 ? `Te sale ${moneyU(t / c)} cada ${UNID_C[u]}.` : `Con lo que tenés y lo que pagaste se calcula el costo de cada ${UNID_C[u]}.`; };
  m.addEventListener('input', cu); m.addEventListener('change', cu);
  $('#inOk', m).onclick = async () => { const d = leer($('.mb', m)); if (!nuevo) d.id = i.id;
    try { await api('/api/insumos', d); m.cerrar(); toast('Insumo guardado'); ir(CUR_TALLER()); } catch (e) { fallo(e); } };
}
function compraInsumo(i) {
  const m = modal(`Compré ${esc(i.nombre)}`, `<div class="g2">
      <div><label>Cantidad (${UNID[i.unidad]})</label><input name="cantidad" inputmode="decimal" autofocus placeholder="Ej: 5000"></div>
      <div><label>Total que pagaste</label>${campoMonto('name="total"')}</div>
      <div class="full muted" id="cpCu">Ahora tenés ${cantU(i.stock, i.unidad)} · costo actual ${moneyU(i.costo)} por ${UNID_C[i.unidad]}</div>
      <div class="full"><label>Proveedor (opcional)</label><input name="proveedor"></div>
      <div class="full"><label class="chk"><input type="checkbox" name="gasto" id="cpG"> Anotarlo también en Gastos</label>
        <div class="muted chico">No hace falta: la ganancia de los informes ya descuenta lo que cuesta cada vela vendida. Tildalo sólo si querés ver en Gastos la plata que salió (la ganancia va a dar de menos).</div></div>
      <div id="cpM" style="display:none"><label>Lo pagué con</label><select name="medio">${opcMedios('TRANSFERENCIA')}</select></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde" id="cpOk">${ico('check')} Guardar compra</button>`, '', 'mas');
  $('#cpG', m).onchange = e => { $('#cpM', m).style.display = e.target.checked ? '' : 'none'; };
  m.addEventListener('input', () => { const c = aNum($('[name=cantidad]', m).value), t = aNum($('[name=total]', m).value);
    $('#cpCu', m).textContent = c > 0 && t > 0 ? `Te sale ${moneyU(t / c)} cada ${UNID_C[i.unidad]} · vas a tener ${cantU(i.stock + c, i.unidad)}` : `Ahora tenés ${cantU(i.stock, i.unidad)} · costo actual ${moneyU(i.costo)} por ${UNID_C[i.unidad]}`; });
  $('#cpOk', m).onclick = async () => { try { await api(`/api/insumos/${i.id}/compra`, leer($('.mb', m))); m.cerrar(); toast('Compra guardada: los costos de las velas se actualizaron'); ir(CUR_TALLER()); } catch (e) { fallo(e); } };
}
function ajusteInsumo(i) {
  const m = modal(`Contar ${esc(i.nombre)}`, `<p class="muted">El sistema dice que hay <b>${cantU(i.stock, i.unidad)}</b>. Si contaste y hay otra cantidad, escribila.</p>
    <div class="g2"><div><label>Hay de verdad (${UNID[i.unidad]})</label><input name="real" inputmode="decimal" autofocus></div><div><label>Motivo</label><input name="motivo" placeholder="Ej: se volcó, conteo"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ajOk">${ico('check')} Guardar</button>`, '', 'hist');
  $('#ajOk', m).onclick = async () => { try { await api(`/api/insumos/${i.id}/ajuste`, leer($('.mb', m))); m.cerrar(); toast('Listo'); ir(CUR_TALLER()); } catch (e) { fallo(e); } };
}
const TIPO_IMOV = { INICIAL: 'Lo que había', COMPRA: 'Compra', FABRICACION: 'Usado en velas', AJUSTE: 'Corrección' };
async function movsInsumo(i) {
  const r = await api(`/api/insumos/${i.id}/movimientos`);
  modal(`Movimientos de ${esc(i.nombre)}`, `<div class="tw"><table class="t"><thead><tr><th>Fecha</th><th>Qué</th><th class="r">Cantidad</th><th class="r">$</th><th>Detalle</th></tr></thead><tbody>
    ${r.movs.map(x => `<tr><td>${dmyh(x.fecha)}</td><td>${TIPO_IMOV[x.tipo] || x.tipo}</td><td class="r" style="color:var(--${x.cantidad < 0 ? 'rojo' : 'verde'})">${x.cantidad > 0 ? '+' : ''}${cantU(x.cantidad, i.unidad)}</td>
      <td class="r">${x.costo_total ? money(x.costo_total) : ''}</td><td class="muted chico">${esc(x.motivo)}</td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Sin movimientos</td></tr>'}</tbody></table></div>`, '', 'ancho', 'lista');
}
const CUR_TALLER = () => (typeof actual !== 'undefined' && actual) || 'insumos';

/* ---------------------------------------------------------------- COSTO DE CADA VELA (recetas) */
P.costos = async (main) => {
  const l = await api('/api/costos');
  const con = l.filter(x => x.costo !== null), sin = l.filter(x => x.costo === null), hayT = l.some(x => x.talle);
  main.innerHTML = cabecera('chart', 'Costo de cada vela', 'Armá la receta de cada vela y mirá cuánto te sale y cuánto ganás', '') + `
    ${sin.length && !con.length ? `<div class="card"><p style="line-height:1.6">Tocá <b>Receta</b> en una vela y poné cuánto lleva de cada insumo (ej: 180 g de cera, 10 ml de esencia, 1 mecha, 1 frasco).
      El sistema calcula el costo con lo que pagaste cada insumo, y se actualiza solo cada vez que cargás una compra.</p></div>` : ''}
    <div class="card"><div class="tw"><table class="t"><thead><tr><th>Vela</th>${hayT ? '<th>Tamaño</th>' : ''}<th class="r">Precio</th><th class="r">Te cuesta</th><th class="r">Ganás</th><th class="r">Margen</th><th></th></tr></thead><tbody>
    ${l.map(x => `<tr><td><b>${esc(x.producto)}</b></td>${hayT ? `<td>${esc(x.talle || '—')}</td>` : ''}<td class="r">${money(x.precio)}</td>
      <td class="r">${x.costo === null ? '<span class="muted chico">sin receta</span>' : money(x.costo)}</td>
      <td class="r">${x.ganancia === null ? '' : `<b style="color:var(--${x.ganancia < 0 ? 'rojo' : 'verde'})">${money(x.ganancia)}</b>`}</td>
      <td class="r">${x.margen === null ? '' : `<span class="pill" style="background:${x.margen < 30 ? '#fde2e2' : x.margen < 50 ? '#fff1d6' : '#ddf3e4'}">${x.margen}%</span>`}</td>
      <td class="r"><button class="btn chico" data-rec="${x.producto_id}" data-t="${esc(x.talle)}">${ico('lapiz')} Receta</button></td></tr>`).join('') || '<tr><td colspan="8" class="vacio">Primero cargá tus velas en Productos</td></tr>'}
    </tbody></table></div><p class="muted chico" style="margin-top:8px">Margen: de cada $100 que cobrás, cuánto te queda después de los materiales. Rojo, menos de 30%; amarillo, menos de 50%. No incluye tu tiempo ni el gas o la luz.</p></div>`;
  main.onclick = e => { const b = e.target.closest('[data-rec]'); if (b) editarReceta(+b.dataset.rec, b.dataset.t); };
};
async function editarReceta(pid, talle = '') {
  const [r, ins] = await Promise.all([api(`/api/productos/${pid}/receta`), api('/api/insumos')]);
  if (!ins.length) { toast('Primero cargá tus insumos (cera, esencias, mechas…)', 'err'); return ir('insumos'); }
  const porId = Object.fromEntries(ins.map(i => [i.id, i]));
  let tSel = talle && r.talles.includes(talle) ? (r.recetas[talle] ? talle : (r.recetas[''] ? '' : talle)) : '';
  const filas = t => (r.recetas[t] || []).map(x => ({ insumo_id: x.insumo_id, cantidad: x.cantidad }));
  let items = filas(tSel); if (!items.length) items = [{ insumo_id: '', cantidad: '' }];
  const m = modal(`Receta: ${esc(r.producto.nombre)}`, `
    ${r.talles.length ? `<div style="margin-bottom:10px"><label>¿Para qué tamaño?</label><div class="seg" id="rcT">${[['', 'Todos los tamaños'], ...r.talles.map(t => [t, t])].map(([k, t]) => `<button data-t="${esc(k)}" class="${k === tSel ? 'act' : ''}">${esc(t)}${r.recetas[k] ? ' ✓' : ''}</button>`).join('')}</div>
      <div class="muted chico" style="margin-top:4px">Si cada tamaño lleva distinto, armá una receta por tamaño. Si no, con "Todos los tamaños" alcanza.</div></div>` : ''}
    <div id="rcF"></div><button class="btn chico" id="rcMas" style="margin-top:6px">${ico('mas')} Agregar insumo</button>
    <div id="rcTot" style="margin-top:14px;font-size:16px"></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="rcOk">${ico('check')} Guardar receta</button>`, 'ancho', 'vela');
  const precio = r.producto.precio;
  const pintar = () => {
    $('#rcF', m).innerHTML = items.map((x, k) => { const i = porId[x.insumo_id];
      return `<div class="inl" style="gap:8px;margin-bottom:6px;align-items:center"><select data-k="${k}" class="rcI" style="flex:2;min-width:0"><option value="">Elegí el insumo…</option>
        ${Object.keys(TIPOS_INS).map(t => ins.filter(z => z.tipo === t)).filter(g => g.length).map(g => `<optgroup label="${esc(TIPOS_INS[g[0].tipo])}">${g.map(z => `<option value="${z.id}" ${+x.insumo_id === z.id ? 'selected' : ''}>${esc(z.nombre)}</option>`).join('')}</optgroup>`).join('')}</select>
        <input data-k="${k}" class="rcC" inputmode="decimal" value="${esc(x.cantidad === '' ? '' : fmtIn(x.cantidad))}" placeholder="Cantidad" style="width:100px">
        <span class="muted" style="width:52px">${i ? UNID_C[i.unidad] : ''}</span><span style="width:90px;text-align:right">${i && aNum(x.cantidad) ? money(aNum(x.cantidad) * i.costo) : ''}</span>
        <button class="ab rosa" data-q="${k}">${ico('x')}</button></div>`; }).join('');
    const tot = items.reduce((a, x) => { const i = porId[x.insumo_id]; return a + (i ? aNum(x.cantidad) * i.costo : 0); }, 0);
    $('#rcTot', m).innerHTML = `Te cuesta <b>${money(tot)}</b>${precio ? ` · la vendés a ${money(precio)} · ganás <b style="color:var(--${precio - tot < 0 ? 'rojo' : 'verde'})">${money(precio - tot)}</b> (${Math.round((precio - tot) / precio * 100)}%)` : ''}`;
  };
  pintar();
  m.addEventListener('change', e => { if (e.target.classList.contains('rcI')) { items[+e.target.dataset.k].insumo_id = e.target.value; pintar(); } });
  m.addEventListener('input', e => { if (e.target.classList.contains('rcC')) { items[+e.target.dataset.k].cantidad = e.target.value;
    const tot = items.reduce((a, x) => { const i = porId[x.insumo_id]; return a + (i ? aNum(x.cantidad) * i.costo : 0); }, 0);
    $('#rcTot', m).innerHTML = `Te cuesta <b>${money(tot)}</b>${precio ? ` · la vendés a ${money(precio)} · ganás <b style="color:var(--${precio - tot < 0 ? 'rojo' : 'verde'})">${money(precio - tot)}</b>` : ''}`; } });
  m.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) { items.splice(+q.dataset.q, 1); if (!items.length) items.push({ insumo_id: '', cantidad: '' }); pintar(); }
    const t = e.target.closest('#rcT [data-t]'); if (t) { tSel = t.dataset.t; items = filas(tSel); if (!items.length) items = [{ insumo_id: '', cantidad: '' }]; $$('#rcT button', m).forEach(b => b.classList.toggle('act', b === t)); pintar(); } });
  $('#rcMas', m).onclick = () => { items.push({ insumo_id: '', cantidad: '' }); pintar(); };
  $('#rcOk', m).onclick = async () => {
    try { const x = await api(`/api/productos/${pid}/receta`, { talle: tSel, items: items.filter(z => z.insumo_id && aNum(z.cantidad) > 0).map(z => ({ insumo_id: +z.insumo_id, cantidad: aNum(z.cantidad) })) });
      m.cerrar(); toast(`Receta guardada: te cuesta ${money(x.costo)}`); if (CUR_TALLER() === 'costos') ir('costos'); } catch (e) { fallo(e); }
  };
}

/* ---------------------------------------------------------------- FABRICAR */
P.fabricar = async (main) => {
  const prods = (await api('/api/productos')).filter(p => p.activo !== 0);
  const opcs = prods.flatMap(p => p.variantes.filter(v => v.activo).map(v => ({ id: v.id, t: p.nombre + (v.nombre ? ' · ' + v.nombre : ''), stock: v.stock })));
  main.innerHTML = cabecera('vela', 'Fabricar velas', 'Anotá las velas que hiciste: se descuentan los insumos y se suman al stock', '') + `
    <div class="card" style="max-width:720px"><div class="g2">
      <div class="full"><label>¿Qué vela hiciste?</label><select id="fbV"><option value="">Elegí…</option>${opcs.map(o => `<option value="${o.id}">${esc(o.t)} (hay ${num(o.stock)})</option>`).join('')}</select></div>
      <div><label>¿Cuántas?</label><input id="fbC" inputmode="numeric" placeholder="Ej: 20"></div><div></div></div>
      <div id="fbM" style="margin-top:12px"></div>
      <div style="margin-top:12px"><button class="btn verde grande" id="fbOk">${ico('check')} Listo, las hice</button></div></div>`;
  const calc = async () => {
    const vid = $('#fbV').value, c = aNum($('#fbC').value);
    if (!vid || !(c > 0)) { $('#fbM').innerHTML = ''; return; }
    try { const r = await api('/api/materiales', { items: [{ variante_id: +vid, cantidad: c }] }); $('#fbM').innerHTML = tablaMateriales(r); } catch (e) { $('#fbM').innerHTML = `<div class="muted">${esc(e.message)}</div>`; }
  };
  $('#fbV').onchange = calc; $('#fbC').oninput = calc;
  $('#fbOk').onclick = async () => {
    const d = { variante_id: +$('#fbV').value, cantidad: aNum($('#fbC').value) };
    if (!d.variante_id) return toast('Elegí qué vela hiciste', 'err');
    try {
      let r = await api('/api/fabricar', d);
      if (!r.ok && r.faltan) {
        if (!await confirmar(`Según el sistema no alcanzan: <b>${r.faltan.map(x => esc(x.nombre)).join(', ')}</b>.<br>¿Las hiciste igual? (seguramente falta cargar una compra)`, 'Sí, anotarlas igual', false)) return;
        r = await api('/api/fabricar', { ...d, forzar: 1 });
      }
      toast(`¡Listo! ${num(d.cantidad)} velas sumadas al stock (te costaron ${money(r.costo)})`); ir('fabricar');
    } catch (e) { fallo(e); }
  };
};
function tablaMateriales(r) {
  return `${r.sin_receta.length ? `<div class="aviso-chico" style="color:var(--naranja);margin-bottom:6px">Sin receta (no se pudo calcular): ${esc(r.sin_receta.join(', '))}. Cargala en Taller › Costo de cada vela.</div>` : ''}
    ${r.items.length ? `<div class="tw"><table class="t"><thead><tr><th>Insumo</th><th class="r">Necesitás</th><th class="r">Tenés</th><th class="r">Te falta</th><th class="r">Cuesta</th></tr></thead><tbody>
    ${r.items.map(x => `<tr><td>${esc(x.nombre)}</td><td class="r"><b>${cantU(x.necesita, x.unidad)}</b></td><td class="r">${cantU(x.stock, x.unidad)}</td>
      <td class="r">${x.falta > 0 ? `<b style="color:var(--rojo)">${cantU(x.falta, x.unidad)}</b>` : '<span style="color:var(--verde)">✓</span>'}</td><td class="r">${money(x.subtotal)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="4">Costo de materiales</td><td class="r">${money(r.costo_total)}</td></tr></tfoot></table></div>
    ${r.faltan ? `<div style="margin-top:6px;color:var(--rojo)">Te faltan ${r.faltan} insumo${r.faltan > 1 ? 's' : ''}: anotalos para comprar.</div>` : '<div style="margin-top:6px;color:var(--verde)">Tenés todo lo que necesitás ✓</div>'}` : ''}`;
}
/* desde un pedido / encargo */
async function materialesPedido(pid) {
  try {
    const r = await api('/api/materiales', { pedido_id: pid });
    const m = modal('¿Qué materiales necesito?', tablaMateriales(r), `<button class="btn" id="mpWa">${ico('wa')} Copiar lista de compras</button><button class="btn pri" data-cerrar>Listo</button>`, 'ancho', 'vela');
    $('#mpWa', m).onclick = () => { const t = 'Para comprar:\n' + (r.items.filter(x => x.falta > 0).map(x => `• ${x.nombre}: ${cantU(x.falta, x.unidad)}`).join('\n') || '(nada, tenés todo)');
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Lista copiada: pegala en WhatsApp o en tus notas'), () => alert(t)); };
  } catch (e) { fallo(e); }
}

/* ---------------------------------------------------------------- IMPORTAR CATÁLOGO (archivo .json preparado por RoFac)
   { rofac_catalogo: 1, categorias: [..], productos: [{ nombre, categoria, descripcion, precio, variantes: [{ talle, color, precio, stock }], fotos: [dataURL] }],
     insumos: [{ nombre, tipo, unidad, cantidad, total, minimo }], recetas: [{ producto, talle, items: [{ insumo, cantidad }] }] }
   Lo que ya existe con el mismo nombre se saltea: se puede importar dos veces sin duplicar. */
function importarCatalogo() {
  const m = modal('Importar catálogo', `<p style="line-height:1.55">Elegí el archivo del catálogo que te pasaron (termina en <b>.json</b>). Se cargan los productos con sus fotos, precios, tamaños y aromas.
      Lo que ya tenés con el mismo nombre no se toca.</p>
    <input type="file" id="icF" accept=".json,application/json"><div id="icR" style="margin-top:12px"></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="icOk" disabled>${ico('bajar')} Importar</button>`, '', 'bajar');
  let datos = null, plan = null;
  $('#icF', m).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      datos = JSON.parse(await f.text());
      if (!datos || !datos.rofac_catalogo || !Array.isArray(datos.productos)) throw new Error('Ese archivo no es un catálogo de RoFac');
      const [prods, cats, ins] = await Promise.all([api('/api/productos'), api('/api/categorias'), api('/api/insumos')]);
      const ya = new Set(prods.map(p => p.nombre.trim().toLowerCase())), yaC = new Set(cats.map(c => c.nombre.trim().toLowerCase())), yaI = new Set(ins.map(i => i.nombre.trim().toLowerCase()));
      const nuevos = datos.productos.filter(p => p.nombre && !ya.has(p.nombre.trim().toLowerCase()));
      const catsN = [...new Set([...(datos.categorias || []), ...datos.productos.map(p => p.categoria).filter(Boolean)])].filter(c => !yaC.has(String(c).trim().toLowerCase()));
      const insN = (datos.insumos || []).filter(i => i.nombre && !yaI.has(i.nombre.trim().toLowerCase()));
      plan = { nuevos, catsN, insN };
      $('#icR', m).innerHTML = `<div class="card" style="margin:0"><b>${nuevos.length}</b> producto${nuevos.length === 1 ? '' : 's'} nuevo${nuevos.length === 1 ? '' : 's'} con <b>${nuevos.reduce((a, p) => a + (p.fotos || []).length, 0)}</b> fotos
        ${datos.productos.length - nuevos.length ? `<div class="muted">${datos.productos.length - nuevos.length} ya estaban (se saltean)</div>` : ''}
        ${catsN.length ? `<div>Categorías nuevas: ${esc(catsN.join(', '))}</div>` : ''}${insN.length ? `<div>Insumos nuevos: ${insN.length}</div>` : ''}
        ${(datos.recetas || []).length ? `<div>Recetas: ${datos.recetas.length}</div>` : ''}
        <div class="muted chico" style="margin-top:6px">${esc(nuevos.slice(0, 12).map(p => p.nombre).join(' · '))}${nuevos.length > 12 ? '…' : ''}</div></div>`;
      $('#icOk', m).disabled = !(nuevos.length || catsN.length || insN.length || (datos.recetas || []).length);
    } catch (x) { datos = null; $('#icR', m).innerHTML = `<div style="color:var(--rojo)">${esc(x.message || 'No se pudo leer el archivo')}</div>`; $('#icOk', m).disabled = true; }
  };
  $('#icOk', m).onclick = async () => {
    if (!datos || !plan) return;
    const bot = $('#icOk', m); bot.disabled = true; $('[data-cerrar]', m).disabled = true;
    const paso = t => { $('#icR', m).innerHTML = `<div class="card" style="margin:0"><b>${esc(t)}</b><div class="muted chico">No cierres esta ventana.</div></div>`; };
    let hechos = 0, fallas = [];
    try {
      for (const c of plan.catsN) await api('/api/categorias', { nombre: c });
      const catId = Object.fromEntries((await api('/api/categorias')).map(c => [c.nombre.trim().toLowerCase(), c.id]));
      for (const i of plan.insN) { paso('Insumos: ' + i.nombre); await api('/api/insumos', { nombre: i.nombre, tipo: i.tipo, unidad: i.unidad, stock_inicial: i.cantidad || 0, total_inicial: i.total || 0, minimo: i.minimo || 0, costo: i.costo || 0 }); }
      for (const p of plan.nuevos) {
        hechos++; paso(`Producto ${hechos} de ${plan.nuevos.length}: ${p.nombre}`);
        try {
          const vs = (p.variantes && p.variantes.length ? p.variantes : [{}]).map(v => ({ talle: v.talle || '', color: v.color || '', stock_inicial: v.stock || 0, ...(v.precio ? { precio: v.precio } : {}) }));
          const r = await api('/api/productos', { nombre: p.nombre, categoria_id: catId[String(p.categoria || '').trim().toLowerCase()] || null, descripcion: p.descripcion || '', precio: p.precio || 0, costo: 0, variantes: vs });
          if ((p.fotos || []).length) {
            const fd = new FormData();
            for (const [k, u] of p.fotos.slice(0, 6).entries()) { const b = await (await fetch(u)).blob(); fd.append('fotos', new File([b], `foto${k + 1}.jpg`, { type: b.type || 'image/jpeg' })); }
            const rr = await fetch(`/api/productos/${r.id}/fotos`, { method: 'POST', body: fd }); if (!rr.ok) throw new Error('no se pudieron subir las fotos');
          }
        } catch (x) { fallas.push(`${p.nombre}: ${x.message}`); }
      }
      if ((datos.recetas || []).length) {
        paso('Recetas…');
        const prods = await api('/api/productos'), ins = await api('/api/insumos');
        const pId = Object.fromEntries(prods.map(p => [p.nombre.trim().toLowerCase(), p.id])), iId = Object.fromEntries(ins.map(i => [i.nombre.trim().toLowerCase(), i.id]));
        for (const rc of datos.recetas) {
          const pid = pId[String(rc.producto || '').trim().toLowerCase()]; if (!pid) continue;
          try { await api(`/api/productos/${pid}/receta`, { talle: rc.talle || '', items: (rc.items || []).map(x => ({ insumo_id: iId[String(x.insumo || '').trim().toLowerCase()], cantidad: x.cantidad })).filter(x => x.insumo_id) }); }
          catch (x) { fallas.push(`Receta ${rc.producto}: ${x.message}`); }
        }
      }
      m.cerrar();
      if (fallas.length) modal('Importación terminada con avisos', `<p>Se cargó todo menos esto:</p><ul>${fallas.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`, '<button class="btn pri" data-cerrar>Listo</button>');
      else toast(`¡Listo! ${plan.nuevos.length} productos cargados con sus fotos`);
      ir('productos');
    } catch (x) { $('[data-cerrar]', m).disabled = false; fallo(x); $('#icR', m).innerHTML = `<div style="color:var(--rojo)">Se cortó: ${esc(x.message)}. Podés volver a importar: lo que ya se cargó se saltea.</div>`; bot.disabled = false; }
  };
}

/* ---------------------------------------------------------------- AGENDA: calendario con entregas de pedidos y cosas para hacer */
const TIPO_AG = { PERSONAL: ['Personal', '🗒️'], PEDIDO: ['Pedido', '📦'], COMPRA: ['Comprar', '🛒'], OTRO: ['Otro', '📌'] };
const AG = { mes: hoy().slice(0, 7), dia: hoy() };
P.agenda = async (main) => {
  const [a, m] = AG.mes.split('-').map(Number);
  const primero = `${AG.mes}-01`, ultimo = isoLocal(new Date(a, m, 0));
  const r = await api(`/api/agenda?desde=${primero}&hasta=${ultimo}`);
  const porDia = {};
  for (const n of r.notas) (porDia[n.fecha] = porDia[n.fecha] || { n: [], e: [] }).n.push(n);
  for (const e of r.entregas) (porDia[e.fecha] = porDia[e.fecha] || { n: [], e: [] }).e.push(e);
  const offset = (new Date(a, m - 1, 1).getDay() + 6) % 7, dias = new Date(a, m, 0).getDate();
  const celdas = [];
  for (let k = 0; k < offset; k++) celdas.push('<div class="ag-c vacia"></div>');
  for (let d = 1; d <= dias; d++) {
    const f = `${AG.mes}-${String(d).padStart(2, '0')}`, x = porDia[f] || { n: [], e: [] };
    const pend = x.n.filter(n => !n.hecho).length;
    celdas.push(`<button class="ag-c ${f === hoy() ? 'hoy' : ''} ${f === AG.dia ? 'sel' : ''}" data-d="${f}"><span class="ag-n">${d}</span>
      ${x.e.length ? `<span class="ag-p e">📦 ${x.e.length}</span>` : ''}${pend ? `<span class="ag-p">🗒️ ${pend}</span>` : ''}${!pend && x.n.length ? '<span class="ag-p ok">✓</span>' : ''}</button>`);
  }
  const sel = porDia[AG.dia] || { n: [], e: [] };
  main.innerHTML = cabecera('cal', 'Agenda', 'Entregas de pedidos y cosas para hacer', `<button class="btn verde grande" id="agN">${ico('mas')} Anotar</button>`) + `
    <style>.ag-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.ag-cal .ag-h{font-size:11px;font-weight:800;color:var(--txt2);text-align:center;padding:4px 0}
      .ag-c{min-height:64px;border:1px solid var(--borde);border-radius:10px;background:var(--card,#fff);padding:4px;text-align:left;display:flex;flex-direction:column;gap:2px;cursor:pointer;font:inherit;color:inherit}
      .ag-c.vacia{border:0;background:transparent;cursor:default}.ag-c.hoy{border-color:var(--pri);box-shadow:inset 0 0 0 1px var(--pri)}.ag-c.sel{background:var(--pri);color:#fff}
      .ag-n{font-weight:800;font-size:13px}.ag-p{font-size:11px;border-radius:6px;padding:0 4px;background:rgba(0,0,0,.06);width:max-content}.ag-p.e{background:#fde9dc}.ag-c.sel .ag-p{background:rgba(255,255,255,.25)}
      .ag-it{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--borde)}.ag-it:last-child{border:0}.ag-it.hecho .ag-t{text-decoration:line-through;opacity:.55}
      .ag-it input[type=checkbox]{width:22px;height:22px;margin-top:2px;flex:none}.ag-t{flex:1;min-width:0}
      @media (max-width:900px){.ag-c{min-height:52px;padding:3px}.ag-p{font-size:10px;padding:0 2px}}</style>
    <div class="cols2"><div class="card"><div class="inl" style="justify-content:space-between;align-items:center;margin-bottom:8px">
        <button class="btn chico" id="agA">${ico('izq')}</button><b style="font-size:16px">${MESES[m - 1]} ${a}</b><button class="btn chico" id="agS">${ico('der')}</button></div>
      <div class="ag-cal">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => `<div class="ag-h">${x}</div>`).join('')}${celdas.join('')}</div>
      <div style="margin-top:8px;text-align:center"><button class="btn chico" id="agHoy">Hoy</button></div></div>
    <div><div class="card"><h3>${ico('cal')} ${esc(fechaLarga(AG.dia))}</h3>
      ${sel.e.map(e => `<div class="ag-it"><span style="font-size:20px">📦</span><div class="ag-t"><b>Entregar pedido #${e.id}${e.cliente ? ' · ' + esc(e.cliente) : ''}</b>
        <div class="muted chico">${esc(e.detalle || '')}${e.notas ? ' · ' + esc(e.notas) : ''}</div></div><button class="btn chico" data-ped="${e.id}">Ver</button></div>`).join('')}
      ${sel.n.map(n => `<div class="ag-it ${n.hecho ? 'hecho' : ''}"><input type="checkbox" data-h="${n.id}" ${n.hecho ? 'checked' : ''}><div class="ag-t">${TIPO_AG[n.tipo] ? TIPO_AG[n.tipo][1] : ''} ${n.hora ? `<b>${esc(n.hora)}</b> ` : ''}${esc(n.texto)}</div>
        <button class="btn chico" data-ed="${n.id}" title="Editar">${ico('lapiz')}</button><button class="ab rosa" data-del="${n.id}" title="Borrar">${ico('trash')}</button></div>`).join('')}
      ${!sel.e.length && !sel.n.length ? '<div class="muted" style="padding:8px 0">Nada anotado para este día.</div>' : ''}
      <button class="btn chico" id="agNd" style="margin-top:8px">${ico('mas')} Anotar para este día</button></div>
      ${r.atrasadas.length ? `<div class="card"><h3 style="color:var(--naranja)">${ico('alerta')} Quedaron pendientes</h3>
        ${r.atrasadas.map(n => `<div class="ag-it"><input type="checkbox" data-h="${n.id}"><div class="ag-t">${esc(n.texto)}<div class="muted chico">${dmy(n.fecha)}</div></div>
          <button class="ab rosa" data-del="${n.id}" title="Borrar">${ico('trash')}</button></div>`).join('')}</div>` : ''}
    </div></div>`;
  const todas = [...r.notas, ...r.atrasadas];
  const mover = k => { const d = new Date(a, m - 1 + k, 1); AG.mes = isoLocal(d).slice(0, 7); AG.dia = AG.mes === hoy().slice(0, 7) ? hoy() : AG.mes + '-01'; ir('agenda'); };
  $('#agA').onclick = () => mover(-1); $('#agS').onclick = () => mover(1);
  $('#agHoy').onclick = () => { AG.mes = hoy().slice(0, 7); AG.dia = hoy(); ir('agenda'); };
  $('#agN').onclick = () => notaAgenda({ fecha: AG.dia });
  $('#agNd').onclick = () => notaAgenda({ fecha: AG.dia });
  main.onclick = async e => {
    const c = e.target.closest('[data-d]'); if (c) { AG.dia = c.dataset.d; return ir('agenda'); }
    const p = e.target.closest('[data-ped]'); if (p) return ir('pedido', +p.dataset.ped);
    const ed = e.target.closest('[data-ed]'); if (ed) return notaAgenda(todas.find(n => n.id === +ed.dataset.ed));
    const del = e.target.closest('[data-del]');
    if (del && await confirmar('¿Borrar esta anotación?', 'Borrar')) { try { await api('/api/agenda/' + del.dataset.del, undefined, 'DELETE'); ir('agenda'); } catch (x) { fallo(x); } }
  };
  main.onchange = async e => { const h = e.target.closest('[data-h]'); if (!h) return;
    try { await api(`/api/agenda/${h.dataset.h}/hecho`, { hecho: h.checked }); ir('agenda'); } catch (x) { fallo(x); } };
};
function notaAgenda(n = {}) {
  const m = modal(n.id ? 'Editar anotación' : 'Anotar en la agenda', `<div class="g2">
      <div class="full"><label>¿Qué tenés que hacer?</label><input name="texto" value="${esc(n.texto || '')}" placeholder="Ej: comprar frascos, entregar velas a Caro, llamar al proveedor" autofocus></div>
      <div><label>Día</label><input type="date" name="fecha" value="${esc(n.fecha || hoy())}"></div><div><label>Hora (opcional)</label><input type="time" name="hora" value="${esc(n.hora || '')}"></div>
      <div class="full"><label>Tipo</label><div class="seg" id="agTi">${Object.entries(TIPO_AG).map(([k, [t, e]]) => `<button data-t="${k}" class="${(n.tipo || 'PERSONAL') === k ? 'act' : ''}">${e} ${t}</button>`).join('')}</div></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="agOk">${ico('check')} Guardar</button>`, '', 'cal');
  let tipo = n.tipo || 'PERSONAL';
  $('#agTi', m).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tipo = b.dataset.t; $$('#agTi button', m).forEach(x => x.classList.toggle('act', x === b)); };
  const ok = async () => { const d = leer($('.mb', m)); d.tipo = tipo; if (n.id) d.id = n.id;
    try { await api('/api/agenda', d); m.cerrar(); toast('Anotado'); AG.dia = d.fecha; AG.mes = d.fecha.slice(0, 7); ir('agenda'); } catch (e) { fallo(e); } };
  $('#agOk', m).onclick = ok; $('[name=texto]', m).onkeydown = e => { if (e.key === 'Enter') ok(); };
}
