const $ = (s) => document.querySelector(s);
let estado = DB.vacio();

// Fecha local en formato AAAA-MM-DD (toISOString usaría UTC y en Perú cambiaría de día a las 7 p. m.)
const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => aISO(new Date());
const bonita = (f) => new Date(f + 'T12:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
const porFecha = (a, b) => a.fecha.localeCompare(b.fecha);

let temporizador;
function avisar(texto) {
  const a = $('#aviso');
  a.textContent = texto;
  a.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => a.classList.remove('visible'), 2000);
}

async function guardar(mensaje = 'Guardado') {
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

function item(titulo, detalle, borrar) {
  const li = document.createElement('li');
  const div = document.createElement('div');
  const b = document.createElement('strong');
  const s = document.createElement('small');
  const x = document.createElement('button');
  b.textContent = titulo;
  s.textContent = detalle;
  x.textContent = '✕';
  x.setAttribute('aria-label', 'Borrar');
  x.onclick = () => { if (confirm('¿Borrar este registro?')) borrar(); };
  div.append(b, s);
  li.append(div, x);
  return li;
}

function grafico(pesos) {
  const datos = pesos.slice(-30);
  if (datos.length < 2) return '';
  const kg = datos.map((p) => p.kg);
  const min = Math.min(...kg), max = Math.max(...kg);
  const x = (i) => 40 + (i * 270) / (datos.length - 1);
  const y = (v) => (max === min ? 70 : 120 - ((v - min) * 100) / (max - min));
  const puntos = datos.map((p, i) => `${x(i)},${y(p.kg)}`).join(' ');
  const circulos = datos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="3"/>`).join('');
  const etiquetas = (max === min ? [max] : [max, min]).map((v) => `<text x="0" y="${y(v) + 4}">${v}</text>`).join('');
  return `<svg viewBox="0 0 320 135" role="img" aria-label="Evolución del peso">${etiquetas}<polygon points="40,130 ${puntos} 310,130"/><polyline points="${puntos}"/>${circulos}</svg>`;
}

function pintar() {
  const { perfil, pesos, entrenos } = estado;
  const ultimo = pesos.at(-1);

  $('#r-peso').textContent = ultimo ? `${ultimo.kg} kg` : '—';
  $('#r-imc').textContent = ultimo && perfil.estatura ? (ultimo.kg / (perfil.estatura / 100) ** 2).toFixed(1) : '—';
  const desde = lunesDeEstaSemana();
  const dias = new Set(entrenos.filter((e) => e.fecha >= desde && e.fecha <= hoy()).map((e) => e.fecha));
  $('#r-dias').textContent = dias.size;
  pintarSemana(dias);
  if (ultimo && perfil.meta) {
    const falta = +(perfil.meta - ultimo.kg).toFixed(1);
    $('#r-meta').textContent = falta === 0 ? '¡Lograda!' : `${falta > 0 ? '+' : ''}${falta} kg`;
  } else $('#r-meta').textContent = '—';

  $('#grafico').innerHTML = grafico(pesos);
  $('#l-pesos').replaceChildren(...[...pesos].reverse().map((p) =>
    item(`${p.kg} kg`, bonita(p.fecha), () => { estado.pesos = estado.pesos.filter((q) => q !== p); guardar('Borrado'); })));

  $('#l-entrenos').replaceChildren(...[...entrenos].reverse().map((e) => {
    const lineas = [bonita(e.fecha) + (e.minutos ? ` · ${e.minutos} min` : '')];
    e.ejercicios.forEach((j) => lineas.push(`${j.nombre}: ${j.series || '?'}×${j.reps || '?'}${j.kg ? ` · ${j.kg} kg` : ''}`));
    if (e.notas) lineas.push(e.notas);
    return item(e.tipo, lineas.join('\n'), () => { estado.entrenos = estado.entrenos.filter((q) => q !== e); guardar('Borrado'); });
  }));

  $('#f-perfil').estatura.value = perfil.estatura ?? '';
  $('#f-perfil').meta.value = perfil.meta ?? '';
}

function filaEjercicio() {
  const div = document.createElement('div');
  div.className = 'ejercicio';
  div.innerHTML = `<input data-c="nombre" placeholder="Ejercicio">
    <input data-c="series" type="number" min="1" inputmode="numeric" placeholder="Series">
    <input data-c="reps" type="number" min="1" inputmode="numeric" placeholder="Reps">
    <input data-c="kg" type="number" min="0" step="0.5" inputmode="decimal" placeholder="Kg">`;
  $('#ejercicios').append(div);
}

async function exportar(nombre, contenido, tipo) {
  const archivo = new File([contenido], nombre, { type: tipo });
  // En iPhone, el menú Compartir permite "Guardar en Archivos"
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function aCSV() {
  const celda = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@]/.test(t)) t = "'" + t; // evita que Excel lo lea como fórmula
    return `"${t.replaceAll('"', '""')}"`;
  };
  const filas = [['registro', 'fecha', 'peso_kg', 'tipo', 'minutos', 'ejercicio', 'series', 'reps', 'carga_kg', 'notas']];
  estado.pesos.forEach((p) => filas.push(['peso', p.fecha, p.kg]));
  estado.entrenos.forEach((e) => {
    (e.ejercicios.length ? e.ejercicios : [{}]).forEach((j) =>
      filas.push(['entreno', e.fecha, '', e.tipo, e.minutos, j.nombre, j.series, j.reps, j.kg, e.notas]));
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
  const nuevo = { fecha: f.fecha.value, kg: Number(f.kg.value) };
  // Un solo peso por día: el nuevo reemplaza al anterior
  estado.pesos = [...estado.pesos.filter((p) => p.fecha !== nuevo.fecha), nuevo].sort(porFecha);
  f.kg.value = '';
  guardar();
};

$('#f-entreno').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const ejercicios = [...document.querySelectorAll('.ejercicio')]
    .map((fila) => Object.fromEntries([...fila.querySelectorAll('input')].map((i) => [i.dataset.c, i.value.trim()])))
    .filter((j) => j.nombre);
  estado.entrenos = [...estado.entrenos, {
    fecha: f.fecha.value, tipo: f.tipo.value.trim(), minutos: f.minutos.value, notas: f.notas.value.trim(), ejercicios
  }].sort(porFecha);
  f.reset();
  f.fecha.value = hoy();
  $('#ejercicios').replaceChildren();
  guardar();
};

$('#f-perfil').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  estado.perfil = { estatura: Number(f.estatura.value) || null, meta: Number(f.meta.value) || null };
  guardar('Perfil guardado');
};

$('#add-ejercicio').onclick = filaEjercicio;
$('#exp-json').onclick = () => exportar(`mifit-${hoy()}.json`, JSON.stringify(estado, null, 2), 'application/json');
$('#exp-csv').onclick = () => exportar(`mifit-${hoy()}.csv`, aCSV(), 'text/csv');

$('#imp').onchange = async (ev) => {
  const archivo = ev.target.files[0];
  if (!archivo) return;
  try {
    const datos = JSON.parse(await archivo.text());
    if (!datos.perfil || !Array.isArray(datos.pesos) || !Array.isArray(datos.entrenos)) throw new Error();
    if (confirm('Esto reemplaza tus datos actuales. ¿Continuar?')) { estado = datos; await guardar(); }
  } catch { alert('El archivo no es un respaldo válido.'); }
  ev.target.value = '';
};

(async () => {
  try { estado = await DB.leer(); }
  catch (e) { alert('No se pudieron leer los datos: ' + e.message); return; }
  document.querySelectorAll('input[type=date]').forEach((i) => (i.value = hoy()));
  pintar();
  // Pide al navegador que no borre los datos si falta espacio
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
