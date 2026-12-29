// Modo entrenamiento: series marcadas una por una, descanso, "la última vez" y récords.
// La sesión en curso se guarda en estado.sesion para no perderla si iOS cierra la app.
const SUBIDA = { kg: 2.5, lb: 5 };
let reloj = null, audio = null, bloqueo = null;

const num = (v) => (Number(v) > 0 ? Number(v) : 0);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const persistir = () => DB.guardar(estado).catch((e) => alert('No se pudo guardar: ' + e.message));

// Dos máquinas distintas no tienen cargas comparables
const mismo = (j, nombre, maquina) => clave(j.nombre) === clave(nombre) && String(j.maquina || '') === String(maquina || '');

function buscarUltimo(coincide) {
  for (const e of [...estado.entrenos].reverse()) {
    const j = e.ejercicios.findLast(coincide);
    if (j) return { ...j, fecha: e.fecha };
  }
  return null;
}

// Primero en la misma máquina; sin número, el último con ese nombre
function ultimaVez(nombre, maquina) {
  return buscarUltimo((j) => mismo(j, nombre, maquina))
    || (maquina ? null : buscarUltimo((j) => clave(j.nombre) === clave(nombre)));
}

// Mayor carga registrada en un ejercicio (opcionalmente sin contar un entreno)
function mejorCarga(nombre, maquina, excepto) {
  let max = 0;
  estado.entrenos.forEach((e) => {
    if (e === excepto) return;
    e.ejercicios.forEach((j) => { if (mismo(j, nombre, maquina)) max = Math.max(max, aKg(num(j.kg), j.u)); });
  });
  return max;
}

// Sugiere subir solo si se completaron todas las series con las repeticiones objetivo
function sugerencia(j) {
  const kg = num(j.kg);
  const u = j.u || 'kg';
  const base = `La última vez (${bonita(j.fecha)}): ${describir(j)}.`;
  if (!kg) return { texto: base };
  const nueva = kg + SUBIDA[u];
  if (!j.sets || !num(j.meta)) return { texto: `${base} Si completaste todo, prueba ${nueva} ${u}.`, kg: nueva };
  const cumplio = j.sets.length >= num(j.plan) && j.sets.every((s) => num(s.reps) >= num(j.meta) && num(s.kg) >= kg);
  return cumplio
    ? { texto: `${base} Completaste todo: prueba ${nueva} ${u}.`, kg: nueva }
    : { texto: `${base} Repite ${kg} ${u} hasta completar ${j.plan}×${j.meta}.` };
}

function describir(j) {
  const u = j.u || 'kg';
  if (j.sets) return j.sets.map((s) => (s.kg ? `${s.kg} ${u}×${s.reps || '?'}` : `${s.reps || '?'} reps`)).join(', ');
  return `${j.series || '?'}×${j.reps || '?'}${j.kg ? ` con ${j.kg} ${u}` : ''}`;
}

function ejercicioDesde(j) {
  const n = Math.min(num(j.plan) || num(j.series) || 3, 20);
  const meta = j.meta || j.reps || '';
  const sets = Array.from({ length: n }, (_, i) => ({ kg: j.sets?.[i]?.kg ?? j.kg ?? '', reps: meta, ok: false }));
  return { nombre: j.nombre, maquina: j.maquina || '', u: j.u || 'kg', meta, plan: n, sets };
}

const ejercicioVacio = () => ({ nombre: '', maquina: '', u: estado.perfil.unidadCarga || 'kg', meta: '', plan: 3, sets: [1, 2, 3].map(() => ({ kg: '', reps: '', ok: false })) });

function empezar(plantilla) {
  if (estado.sesion) return abrirSesion();
  estado.sesion = {
    inicio: Date.now(),
    tipo: plantilla?.tipo || '',
    ejercicios: plantilla?.ejercicios.length ? plantilla.ejercicios.map(ejercicioDesde) : [ejercicioVacio()]
  };
  persistir();
  abrirSesion();
}

function crear(etiqueta, atributos = {}, texto = '') {
  const el = document.createElement(etiqueta);
  Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v));
  el.textContent = texto;
  return el;
}

function abrirSesion() {
  $('#sesion').hidden = false;
  $('#s-tipo').value = estado.sesion.tipo;
  pintarSesion();
  clearInterval(reloj);
  reloj = setInterval(tic, 250);
  tic();
  pedirPantalla();
}

function cerrarSesion() {
  $('#sesion').hidden = true;
  $('#descanso').hidden = true;
  clearInterval(reloj);
  bloqueo?.release().catch(() => {});
  bloqueo = null;
}

// Evita que la pantalla se apague mientras entrenas (si el navegador lo permite)
async function pedirPantalla() {
  try { bloqueo = await navigator.wakeLock?.request('screen'); } catch { bloqueo = null; }
}

function pintarSesion() {
  $('#s-ejercicios').replaceChildren(...estado.sesion.ejercicios.map((ej) => {
    const caja = crear('div', { class: 'tarjeta ej' });
    const nombre = crear('input', { list: 'nombres', placeholder: 'Ejercicio', 'aria-label': 'Ejercicio' });
    const maquina = crear('input', { inputmode: 'numeric', placeholder: 'N.º máq.', 'aria-label': 'Número de máquina' });
    nombre.value = ej.nombre;
    maquina.value = ej.maquina || '';
    const sinTocar = () => ej.sets.every((s) => !s.ok && !s.kg && !s.reps);
    // Si aún no escribiste nada en las series, precarga lo de la última vez
    const precargar = (previo) => {
      if (previo && sinTocar()) Object.assign(ej, ejercicioDesde(previo), { nombre: ej.nombre || previo.nombre, maquina: ej.maquina });
      persistir();
      pintarSesion();
    };
    nombre.onchange = () => {
      ej.nombre = nombre.value.trim();
      precargar(ej.nombre && ultimaVez(ej.nombre, ej.maquina));
    };
    maquina.onchange = () => {
      ej.maquina = maquina.value.trim();
      const enMaquina = ej.maquina && buscarUltimo((j) => String(j.maquina || '') === ej.maquina && (!ej.nombre || clave(j.nombre) === clave(ej.nombre)));
      if (enMaquina && !ej.nombre) ej.nombre = enMaquina.nombre;
      precargar(enMaquina);
    };
    const cabeza = crear('div', { class: 'cabeza' });
    cabeza.append(maquina, nombre);
    caja.append(cabeza);

    const unidades = crear('div', { class: 'unidades', role: 'group', 'aria-label': 'Unidad de carga' });
    ['kg', 'lb'].forEach((u) => {
      const b = crear('button', { type: 'button', 'aria-pressed': String((ej.u || 'kg') === u) }, u);
      b.onclick = () => { ej.u = u; persistir(); pintarSesion(); };
      unidades.append(b);
    });
    caja.append(unidades);

    const previo = ej.nombre && ultimaVez(ej.nombre, ej.maquina);
    if (previo) {
      const s = sugerencia(previo);
      caja.append(crear('p', { class: 'pista' }, s.texto));
      if (s.kg) {
        const usar = crear('button', { type: 'button', class: 'secundario' }, `Usar ${s.kg} ${previo.u || 'kg'}`);
        usar.onclick = () => {
          ej.sets.forEach((x) => { if (!x.ok) x.kg = String(s.kg); });
          ej.u = previo.u || 'kg';
          persistir();
          pintarSesion();
        };
        caja.append(usar);
      }
    }

    ej.sets.forEach((serie, i) => {
      const fila = crear('div', { class: serie.ok ? 'serie hecha' : 'serie' });
      const campo = (c, ayuda) => {
        const x = crear('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', placeholder: ayuda, 'aria-label': `${ayuda}, serie ${i + 1}`, 'data-c': c });
        x.value = serie[c];
        x.oninput = () => { serie[c] = x.value; persistir(); };
        return x;
      };
      const ok = crear('button', { type: 'button', 'aria-label': `Marcar serie ${i + 1}`, 'aria-pressed': String(serie.ok) }, '✓');
      ok.onclick = () => marcar(ej, serie);
      fila.append(crear('span', {}, String(i + 1)), campo('kg', ej.u || 'kg'), campo('reps', 'Reps'), ok);
      caja.append(fila);
    });

    const mas = crear('button', { type: 'button', class: 'secundario' }, '+ Serie');
    mas.onclick = () => {
      const u = ej.sets.at(-1);
      ej.sets.push({ kg: u?.kg ?? '', reps: u?.reps ?? '', ok: false });
      persistir();
      pintarSesion();
    };
    const quitar = crear('button', { type: 'button', class: 'enlace' }, 'Quitar ejercicio');
    quitar.onclick = () => {
      if (!confirm('¿Quitar este ejercicio de la sesión?')) return;
      estado.sesion.ejercicios = estado.sesion.ejercicios.filter((x) => x !== ej);
      persistir();
      pintarSesion();
    };
    caja.append(mas, quitar);
    return caja;
  }));
}

function marcar(ej, serie) {
  if (!ej.nombre) return avisar('Primero escribe el nombre del ejercicio');
  if (!serie.ok && !num(serie.reps)) return avisar('Anota las repeticiones');
  serie.ok = !serie.ok;
  // Se fija el objetivo con la primera serie marcada
  if (serie.ok && !ej.meta) ej.meta = serie.reps;
  persistir();
  pintarSesion();
  if (!serie.ok) return;

  const u = ej.u || 'kg';
  const antes = mejorCarga(ej.nombre, ej.maquina);
  const enSesion = Math.max(0, ...ej.sets.filter((s) => s.ok && s !== serie).map((s) => aKg(num(s.kg), u)));
  if (antes && aKg(num(serie.kg), u) > Math.max(antes, enSesion) + 0.01) avisar(`🏆 Nuevo récord en ${ej.nombre}: ${serie.kg} ${u}`, 4000);
  descansar(estado.perfil.descanso || 90, siguiente());
}

function siguiente() {
  for (const ej of estado.sesion.ejercicios) {
    const i = ej.sets.findIndex((s) => !s.ok);
    if (i >= 0) return `${ej.nombre || 'Ejercicio'} · serie ${i + 1}`;
  }
  return 'Ya marcaste todas las series';
}

function prepararSonido() {
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch { audio = null; }
}

function sonar() {
  if (!audio) return;
  [0, 0.3, 0.6].forEach((t) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.3;
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + t);
    o.stop(audio.currentTime + t + 0.18);
  });
}

// Se guarda la hora de término: así el conteo no se atrasa si sales de la app
function descansar(segundos, proximo) {
  prepararSonido();
  Object.assign(estado.sesion, { fin: Date.now() + segundos * 1000, total: segundos, proximo });
  persistir();
  tic();
}

function terminarDescanso() {
  delete estado.sesion.fin;
  $('#descanso').hidden = true;
  persistir();
}

function tic() {
  const s = estado.sesion;
  if (!s) return;
  $('#s-tiempo').textContent = mmss(Math.floor((Date.now() - s.inicio) / 1000));
  if (!s.fin) return void ($('#descanso').hidden = true);
  const resta = Math.ceil((s.fin - Date.now()) / 1000);
  if (resta <= 0) {
    terminarDescanso();
    sonar();
    avisar('Descanso terminado');
    return;
  }
  $('#descanso').hidden = false;
  $('#d-resta').textContent = mmss(resta);
  $('#d-proximo').textContent = s.proximo;
  $('#d-avance').style.strokeDashoffset = 100 - Math.min(resta / s.total, 1) * 100;
}

async function finalizar() {
  const s = estado.sesion;
  const ejercicios = s.ejercicios.map((ej) => {
    const sets = ej.sets.filter((x) => x.ok).map(({ kg, reps }) => ({ kg, reps }));
    if (!sets.length) return null;
    const max = Math.max(...sets.map((x) => num(x.kg)));
    return {
      nombre: ej.nombre, maquina: ej.maquina || '', u: ej.u || 'kg', meta: ej.meta, plan: ej.plan, sets,
      series: String(sets.length), reps: String(Math.min(...sets.map((x) => num(x.reps)))), kg: max ? String(max) : ''
    };
  }).filter(Boolean);

  if (!ejercicios.length) return avisar('Marca al menos una serie con ✓');
  if (!confirm('¿Terminar y guardar el entrenamiento?')) return;
  estado.entrenos = [...estado.entrenos, {
    fecha: aISO(new Date(s.inicio)),
    tipo: $('#s-tipo').value.trim() || 'Entrenamiento',
    minutos: String(Math.min(600, Math.max(1, Math.round((Date.now() - s.inicio) / 60000)))),
    notas: '',
    ejercicios
  }].sort(porFecha);
  delete estado.sesion;
  cerrarSesion();
  await guardar('Entrenamiento guardado 💪');
}

$('#empezar').onclick = () => empezar();
$('#s-tipo').oninput = (ev) => { estado.sesion.tipo = ev.target.value; persistir(); };
$('#s-volver').onclick = () => { cerrarSesion(); pintar(); };
$('#s-agregar').onclick = () => { estado.sesion.ejercicios.push(ejercicioVacio()); persistir(); pintarSesion(); };
$('#s-terminar').onclick = finalizar;
$('#s-descartar').onclick = () => {
  if (!confirm('¿Descartar este entrenamiento? No se guardará.')) return;
  delete estado.sesion;
  cerrarSesion();
  guardar('Descartado');
};
$('#d-saltar').onclick = terminarDescanso;
$('#d-mas').onclick = () => { estado.sesion.fin += 15000; estado.sesion.total += 15; persistir(); tic(); };
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('#sesion').hidden) { pedirPantalla(); tic(); }
});
