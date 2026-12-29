const $ = (s) => document.querySelector(s);
let estado = DB.vacio();

// Fecha local en formato AAAA-MM-DD (toISOString usaría UTC y en Perú cambiaría de día a las 7 p. m.)
const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => aISO(new Date());
const bonita = (f) => new Date(f + 'T12:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
const porFecha = (a, b) => a.fecha.localeCompare(b.fecha);

// El peso corporal se guarda siempre en kg; las cargas, en la unidad de cada ejercicio
const KG_POR_LB = 0.45359237;
const aKg = (v, u) => Number(v) * (u === 'lb' ? KG_POR_LB : 1);
const deKg = (kg, u) => Math.round((Number(kg) / (u === 'lb' ? KG_POR_LB : 1)) * 10) / 10;
const unidadCuerpo = () => estado.perfil.unidad || 'kg';
const mostrar = (kg) => deKg(kg, unidadCuerpo());

let temporizador;
function avisar(texto, ms = 2000) {
  const a = $('#aviso');
  a.textContent = texto;
  a.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => a.classList.remove('visible'), ms);
}

async function guardar(mensaje = 'Guardado') {
  if (!estado.desde && (estado.pesos.length || estado.entrenos.length)) estado.desde = hoy();
  try { await DB.guardar(estado); avisar(mensaje); }
  catch (e) { alert('No se pudo guardar: ' + e.message); }
  pintar();
}

// Los 7 días de la semana, marcando los entrenados
function pintarSemana(fechas) {
  const inicio = new Date(lunesDeEstaSemana() + 'T12:00');
  $('#semana').replaceChildren(...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letra, i) => {
    const d = new Date(inicio);
    d.setDate(d.getDate() + i);
    const iso = aISO(d);
    const celda = document.createElement('div');
    const numero = document.createElement('b');
    numero.textContent = d.getDate();
    celda.append(letra, numero);
    if (fechas.has(iso)) { celda.classList.add('hecho'); celda.setAttribute('aria-label', `${bonita(iso)}: entrenado`); }
    if (iso === hoy()) celda.classList.add('hoy');
    return celda;
  }));
}

function lunesDeEstaSemana() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return aISO(d);
}

const ICONOS = {
  editar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
  borrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
const editando = { peso: null, entreno: null };

function boton(icono, etiqueta, accion) {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = ICONOS[icono];
  b.setAttribute('aria-label', etiqueta);
  b.onclick = accion;
  return b;
}

function item(titulo, detalle, editar, borrar) {
  const li = document.createElement('li');
  const div = document.createElement('div');
  const t = document.createElement('strong');
  const s = document.createElement('small');
  const acciones = document.createElement('div');
  t.textContent = titulo;
  s.textContent = detalle;
  acciones.className = 'acciones';
  acciones.append(
    boton('editar', 'Editar', editar),
    boton('borrar', 'Borrar', () => { if (confirm('¿Borrar este registro?')) borrar(); }));
  div.append(t, s);
  li.append(div, acciones);
  return li;
}

// Recibe una lista de números (los últimos 30 como máximo)
function grafico(valores, titulo) {
  const v = valores.slice(-30).map(Number);
  if (v.length < 2) return '';
  const min = Math.min(...v), max = Math.max(...v);
  const x = (i) => 40 + (i * 270) / (v.length - 1);
  const y = (n) => (max === min ? 70 : 120 - ((n - min) * 100) / (max - min));
  const puntos = v.map((n, i) => `${x(i)},${y(n)}`).join(' ');
  const circulos = v.map((n, i) => `<circle cx="${x(i)}" cy="${y(n)}" r="3"/>`).join('');
  const etiquetas = (max === min ? [max] : [max, min]).map((n) => `<text x="0" y="${y(n) + 4}">${n}</text>`).join('');
  return `<svg viewBox="0 0 320 135" role="img" aria-label="${titulo}">${etiquetas}<polygon points="40,130 ${puntos} 310,130"/><polyline points="${puntos}"/>${circulos}</svg>`;
}

// "Press banca" y "press banca " cuentan como el mismo ejercicio
const clave = (nombre) => nombre.trim().toLowerCase();

const titulo = (j) => (j.maquina ? `${j.nombre} · máq. ${j.maquina}` : j.nombre);

function historialEjercicios() {
  const mapa = new Map();
  estado.entrenos.forEach((e) => e.ejercicios.forEach((j) => {
    const k = `${clave(j.nombre)}|${j.maquina || ''}`;
    if (!mapa.has(k)) mapa.set(k, {});
    const dato = mapa.get(k);
    dato.dias ??= new Map();
    dato.nombre = j.nombre;
    dato.etiqueta = titulo(j);
    const kg = aKg(j.kg, j.u);
    dato.u = j.u || 'kg';
    if (kg > 0) dato.dias.set(e.fecha, Math.max(kg, dato.dias.get(e.fecha) || 0));
  }));
  return mapa;
}

function pintarProgreso() {
  const mapa = historialEjercicios();
  $('#nombres').replaceChildren(...[...new Set([...mapa.values()].map((d) => d.nombre))].map((n) => new Option(n)));
  const conCarga = [...mapa].filter(([, d]) => d.dias.size).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre));
  $('#progreso').hidden = !conCarga.length;
  if (!conCarga.length) return;
  const sel = $('#sel-ejercicio');
  const anterior = sel.value;
  sel.replaceChildren(...conCarga.map(([k, d]) => new Option(d.etiqueta, k)));
  if (conCarga.some(([k]) => k === anterior)) sel.value = anterior;
  pintarEjercicio();
}

function pintarEjercicio() {
  const dato = historialEjercicios().get($('#sel-ejercicio').value);
  if (!dato) return;
  const dias = [...dato.dias].sort((a, b) => a[0].localeCompare(b[0]));
  const record = Math.max(...dias.map((d) => d[1]));
  const fecha = dias.find((d) => d[1] === record)[0];
  $('#record').textContent = `Récord: ${deKg(record, dato.u)} ${dato.u} (${bonita(fecha)})` + (dias.length < 2 ? '. El gráfico aparece con dos días registrados.' : '');
  $('#grafico-ejercicio').innerHTML = grafico(dias.map((d) => deKg(d[1], dato.u)), 'Carga máxima por día');
}

// Un botón por cada tipo de entreno, con los más recientes primero
function pintarRepetir() {
  const ultimos = new Map();
  [...estado.entrenos].reverse().forEach((e) => { if (!ultimos.has(clave(e.tipo))) ultimos.set(clave(e.tipo), e); });
  $('#repetir').replaceChildren(...[...ultimos.values()].slice(0, 6).map((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `Entrenar ${e.tipo}`;
    b.onclick = () => empezar(e);
    return b;
  }));
  $('#empezar').textContent = estado.sesion ? 'Continuar entrenamiento' : 'Empezar entrenamiento';
}

let mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let diaElegido = null;

function pintarCalendario() {
  $('#mes-titulo').textContent = mes.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
  const vacias = (mes.getDay() + 6) % 7;
  const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const fechas = new Set(estado.entrenos.map((e) => e.fecha));
  const celdas = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l) => Object.assign(document.createElement('span'), { textContent: l }));
  for (let i = 0; i < vacias; i++) celdas.push(document.createElement('span'));
  for (let d = 1; d <= total; d++) {
    const iso = aISO(new Date(mes.getFullYear(), mes.getMonth(), d));
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = d;
    b.setAttribute('aria-label', `${bonita(iso)}${fechas.has(iso) ? ', entrenado' : ''}`);
    b.classList.toggle('hecho', fechas.has(iso));
    b.classList.toggle('hoy', iso === hoy());
    b.classList.toggle('elegido', iso === diaElegido);
    b.onclick = () => { diaElegido = iso; pintarCalendario(); };
    celdas.push(b);
  }
  $('#calendario').replaceChildren(...celdas);

  const detalle = $('#dia-detalle');
  const delMes = [...fechas].filter((f) => f.startsWith(aISO(mes).slice(0, 7))).length;
  const lineas = [`${delMes} ${delMes === 1 ? 'día entrenado' : 'días entrenados'} en el mes`];
  if (diaElegido?.startsWith(aISO(mes).slice(0, 7))) {
    const delDia = estado.entrenos.filter((e) => e.fecha === diaElegido);
    lineas.push('', bonita(diaElegido) + (delDia.length ? '' : ': descanso'));
    delDia.forEach((e) => lineas.push(e.tipo, ...e.ejercicios.map((j) => `· ${titulo(j)}: ${describir(j)}`)));
  }
  detalle.textContent = lineas.join('\n');
}

function llenarEntreno(e) {
  const f = $('#f-entreno');
  f.fecha.value = e.fecha;
  f.tipo.value = e.tipo;
  f.minutos.value = e.minutos;
  f.notas.value = e.notas;
  $('#ejercicios').replaceChildren();
  e.ejercicios.forEach(filaEjercicio);
}

function modoEdicion(cual, registro) {
  editando[cual] = registro;
  const f = $('#f-' + cual);
  if (cual === 'entreno') $('#manual').open = true;
  f.querySelector('.cancelar').hidden = false;
  f.scrollIntoView({ behavior: 'smooth' });
}

function cancelar(cual) {
  editando[cual] = null;
  const f = $('#f-' + cual);
  f.reset();
  f.fecha.value = hoy();
  f.querySelector('.cancelar').hidden = true;
  if (cual === 'entreno') $('#ejercicios').replaceChildren();
}

function diasSinRespaldo() {
  const referencia = estado.ultimoRespaldo || estado.desde;
  return referencia ? Math.round((new Date(hoy()) - new Date(referencia)) / 864e5) : 0;
}

function rotularUnidad(u) {
  document.querySelectorAll('.u-cuerpo').forEach((e) => (e.textContent = u));
  [$('#f-peso').kg, $('#f-perfil').meta].forEach((i) => (i.max = u === 'lb' ? 900 : 400));
}

function pintar() {
  const { perfil, pesos, entrenos } = estado;
  const ultimo = pesos.at(-1);

  $('#r-peso').textContent = ultimo ? `${mostrar(ultimo.kg)} ${unidadCuerpo()}` : '—';
  $('#r-imc').textContent = ultimo && perfil.estatura ? (ultimo.kg / (perfil.estatura / 100) ** 2).toFixed(1) : '—';
  if (ultimo && perfil.meta) {
    const falta = +(mostrar(perfil.meta) - mostrar(ultimo.kg)).toFixed(1);
    $('#r-meta').textContent = falta === 0 ? '¡Lograda!' : `${falta > 0 ? '+' : ''}${falta} ${unidadCuerpo()}`;
  } else $('#r-meta').textContent = '—';

  const desde = lunesDeEstaSemana();
  const dias = new Set(entrenos.filter((e) => e.fecha >= desde && e.fecha <= hoy()).map((e) => e.fecha));
  $('#r-dias').textContent = perfil.dias ? `${dias.size} de ${perfil.dias}` : dias.size;
  $('#anillo').toggleAttribute('hidden', !perfil.dias);
  if (perfil.dias) $('#avance').style.strokeDashoffset = 100 - Math.min(dias.size / perfil.dias, 1) * 100;
  // Con avance en cero se oculta, para que no quede un punto suelto
  $('#avance').style.opacity = dias.size ? 1 : 0;
  pintarSemana(dias);

  const atraso = diasSinRespaldo();
  $('#alerta-respaldo').hidden = atraso < 14;
  $('#alerta-texto').textContent = estado.ultimoRespaldo
    ? `Tu último respaldo fue hace ${atraso} días.`
    : `Llevas ${atraso} días registrando y aún no tienes respaldo.`;

  $('#grafico').innerHTML = grafico(pesos.map((p) => mostrar(p.kg)), 'Evolución del peso');
  $('#l-pesos').replaceChildren(...[...pesos].reverse().map((p) =>
    item(`${mostrar(p.kg)} ${unidadCuerpo()}`, bonita(p.fecha),
      () => {
        const f = $('#f-peso');
        f.fecha.value = p.fecha;
        f.kg.value = mostrar(p.kg);
        modoEdicion('peso', p);
      },
      () => {
        if (editando.peso === p) cancelar('peso');
        estado.pesos = estado.pesos.filter((q) => q !== p);
        guardar('Borrado');
      })));

  $('#l-entrenos').replaceChildren(...[...entrenos].reverse().map((e) => {
    const lineas = [bonita(e.fecha) + (e.minutos ? ` · ${e.minutos} min` : '')];
    e.ejercicios.forEach((j) => lineas.push(`${titulo(j)}: ${describir(j)}`));
    if (e.notas) lineas.push(e.notas);
    return item(e.tipo, lineas.join('\n'),
      () => { llenarEntreno(e); modoEdicion('entreno', e); },
      () => {
        if (editando.entreno === e) cancelar('entreno');
        estado.entrenos = estado.entrenos.filter((q) => q !== e);
        guardar('Borrado');
      });
  }));

  pintarRepetir();
  pintarProgreso();
  pintarCalendario();

  const fp = $('#f-perfil');
  fp.estatura.value = perfil.estatura ?? '';
  fp.unidad.value = unidadCuerpo();
  fp.unidadCarga.value = perfil.unidadCarga || 'kg';
  fp.meta.value = perfil.meta ? mostrar(perfil.meta) : '';
  rotularUnidad(unidadCuerpo());
  fp.dias.value = perfil.dias ?? '';
  fp.descanso.value = perfil.descanso ?? '';
}

function filaEjercicio(datos = {}) {
  const div = document.createElement('div');
  div.className = 'ejercicio';
  div.innerHTML = `<input data-c="maquina" inputmode="numeric" placeholder="N.º máq." aria-label="Número de máquina">
    <input data-c="nombre" list="nombres" placeholder="Ejercicio" aria-label="Ejercicio">
    <input data-c="series" type="number" min="1" inputmode="numeric" placeholder="Series" aria-label="Series">
    <input data-c="reps" type="number" min="1" inputmode="numeric" placeholder="Reps" aria-label="Repeticiones">
    <input data-c="kg" type="number" min="0" step="any" inputmode="decimal" placeholder="Carga" aria-label="Carga">
    <select data-c="u" aria-label="Unidad"><option>kg</option><option>lb</option></select>`;
  div.querySelectorAll('input').forEach((i) => (i.value = datos[i.dataset.c] ?? ''));
  div.querySelector('select').value = datos.u || (datos.nombre ? 'kg' : estado.perfil.unidadCarga || 'kg');
  if (datos.nombre) div.dataset.original = JSON.stringify(datos);
  $('#ejercicios').append(div);
}

async function exportar(nombre, contenido, tipo) {
  const archivo = new File([contenido], nombre, { type: tipo });
  // En iPhone, el menú Compartir permite "Guardar en Archivos"
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

async function respaldar() {
  const copia = { ...estado, ultimoRespaldo: hoy() };
  delete copia.sesion;
  if (await exportar(`mifit-${hoy()}.json`, JSON.stringify(copia, null, 2), 'application/json')) {
    estado.ultimoRespaldo = hoy();
    await guardar('Respaldo exportado');
  }
}

function aCSV() {
  const celda = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@]/.test(t)) t = "'" + t; // evita que Excel lo lea como fórmula
    return `"${t.replaceAll('"', '""')}"`;
  };
  const filas = [['registro', 'fecha', 'peso_kg', 'tipo', 'minutos', 'ejercicio', 'maquina', 'series', 'reps', 'carga', 'unidad_carga', 'notas']];
  estado.pesos.forEach((p) => filas.push(['peso', p.fecha, p.kg]));
  estado.entrenos.forEach((e) => {
    (e.ejercicios.length ? e.ejercicios : [{}]).flatMap((j) => j.sets ? j.sets.map((s) => ({ nombre: j.nombre, maquina: j.maquina, u: j.u, series: 1, ...s })) : [j]).forEach((j) =>
      filas.push(['entreno', e.fecha, '', e.tipo, e.minutos, j.nombre, j.maquina, j.series, j.reps, j.kg, j.u || (j.kg ? 'kg' : ''), e.notas]));
  });
  return '\ufeff' + filas.map((f) => f.map(celda).join(',')).join('\n');
}

document.querySelectorAll('nav button').forEach((boton) => {
  boton.onclick = () => {
    document.querySelectorAll('nav button, .vista').forEach((el) => el.classList.remove('activa'));
    boton.classList.add('activa');
    $('#' + boton.dataset.vista).classList.add('activa');
    scrollTo(0, 0);
  };
});

$('#f-peso').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const nuevo = { fecha: f.fecha.value, kg: Math.round(aKg(f.kg.value, unidadCuerpo()) * 100) / 100 };
  const previo = editando.peso;
  // Un solo peso por día
  const choca = estado.pesos.find((p) => p.fecha === nuevo.fecha && p !== previo);
  if (previo && choca && !confirm(`Ya hay un peso el ${bonita(nuevo.fecha)}. ¿Reemplazarlo?`)) return;
  estado.pesos = [...estado.pesos.filter((p) => p !== previo && p.fecha !== nuevo.fecha), nuevo].sort(porFecha);
  cancelar('peso');
  guardar();
};

$('#f-entreno').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const ejercicios = [...document.querySelectorAll('.ejercicio')]
    .map((fila) => {
      const j = Object.fromEntries([...fila.querySelectorAll('input, select')].map((i) => [i.dataset.c, i.value.trim()]));
      const antes = fila.dataset.original && JSON.parse(fila.dataset.original);
      const igual = antes && ['maquina', 'nombre', 'series', 'reps', 'kg'].every((c) => String(antes[c] ?? '') === j[c]) && (antes.u || 'kg') === j.u;
      return igual ? antes : j;
    })
    .filter((j) => j.nombre);
  const nuevo = { fecha: f.fecha.value, tipo: f.tipo.value.trim(), minutos: f.minutos.value, notas: f.notas.value.trim(), ejercicios };
  estado.entrenos = [...estado.entrenos.filter((e) => e !== editando.entreno), nuevo].sort(porFecha);
  const records = ejercicios.filter((j) => {
    const antes = mejorCarga(j.nombre, j.maquina, nuevo);
    return antes && aKg(j.kg, j.u) > antes + 0.01;
  });
  cancelar('entreno');
  $('#manual').open = false;
  guardar(records.length ? `🏆 Nuevo récord: ${records.map((j) => j.nombre).join(', ')}` : 'Guardado');
};

$('#f-perfil').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  estado.perfil = { estatura: Number(f.estatura.value) || null, meta: Math.round(aKg(f.meta.value, f.unidad.value) * 100) / 100 || null,
    unidad: f.unidad.value, unidadCarga: f.unidadCarga.value, dias: Number(f.dias.value) || null, descanso: Number(f.descanso.value) || null };
  cancelar('peso');
  guardar('Perfil guardado');
};

document.querySelectorAll('.cancelar').forEach((b) => (b.onclick = () => cancelar(b.closest('form').id.slice(2))));
$('#add-ejercicio').onclick = () => filaEjercicio();
$('#sel-ejercicio').onchange = pintarEjercicio;
// Al cambiar de unidad se convierte la meta que ya estaba escrita
$('#f-perfil').unidad.onchange = (ev) => {
  const u = ev.target.value;
  const meta = $('#f-perfil').meta;
  if (estado.perfil.meta && Number(meta.value) === mostrar(estado.perfil.meta)) meta.value = deKg(estado.perfil.meta, u);
  rotularUnidad(u);
};
$('#mes-antes').onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); pintarCalendario(); };
$('#mes-despues').onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); pintarCalendario(); };
$('#exp-json').onclick = respaldar;
$('#alerta-boton').onclick = respaldar;
$('#exp-csv').onclick = () => exportar(`mifit-${hoy()}.csv`, aCSV(), 'text/csv');

$('#imp').onchange = async (ev) => {
  const archivo = ev.target.files[0];
  if (!archivo) return;
  try {
    const datos = JSON.parse(await archivo.text());
    if (!datos.perfil || !Array.isArray(datos.pesos) || !Array.isArray(datos.entrenos) || !datos.entrenos.every((e) => Array.isArray(e.ejercicios))) throw new Error();
    if (confirm('Esto reemplaza tus datos actuales. ¿Continuar?')) { estado = datos; cancelar('peso'); cancelar('entreno'); await guardar('Respaldo restaurado'); }
  } catch { alert('El archivo no es un respaldo válido.'); }
  ev.target.value = '';
};

// Se espera a que carguen todos los scripts (pintar usa funciones de sesion.js)
addEventListener('DOMContentLoaded', async () => {
  try { estado = await DB.leer(); }
  catch (e) { alert('No se pudieron leer los datos: ' + e.message); return; }
  document.querySelectorAll('input[type=date]').forEach((i) => (i.value = hoy()));
  // Datos de la versión anterior: empieza a contar desde el primer registro
  if (!estado.desde) estado.desde = [...estado.pesos, ...estado.entrenos].map((r) => r.fecha).sort()[0];
  pintar();
  // Pide al navegador que no borre los datos si falta espacio
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
});
