// Interacción de la página. La escena 3D se carga aparte para que el texto aparezca de inmediato.
const $ = (s, r = document) => r.querySelector(s);
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => { const t = limitar(v); return t * t * (3 - 2 * t); };
const mezclar = (a, b, t) => a + (b - a) * t;
const tramo = (v, a, b) => limitar((v - a) / (b - a));
const raizHtml = document.documentElement;

/* Barra: aparece el fondo y el nombre cuando ya pasó el nombre grande de la portada */
const barra = $('#barra');
new IntersectionObserver(([e]) => barra.classList.toggle('fuera', !e.isIntersecting), { rootMargin: '-56px 0px 0px' }).observe($('.nombre'));

new IntersectionObserver(([e]) => barra.classList.toggle('sobre', e.isIntersecting), { rootMargin: '0px 0px -95% 0px' }).observe($('#historia'));

/* Frase del pedido: cada palabra se enciende conforme avanza la lectura */
const frase = $('.frase');
frase.innerHTML = frase.textContent.split(' ').map((p, i) => `<span class="p" style="--i:${i}">${p}</span>`).join(' ');

/* Copiar número, para quien está en computadora */
const copiar = $('.copiar');
if (navigator.clipboard) {
  copiar.hidden = false;
  const texto = $('.copiar-texto'), aviso = $('#aviso'); let reloj;
  const decir = (t) => { texto.classList.add('cambiando'); setTimeout(() => { texto.textContent = t; texto.classList.remove('cambiando'); }, 160); };
  copiar.addEventListener('click', async () => {
    let ok = true; try { await navigator.clipboard.writeText(copiar.dataset.copiar); } catch { ok = false; }
    decir(ok ? 'Copiado' : 'No se pudo copiar'); aviso.textContent = ok ? 'Número copiado' : 'No se pudo copiar el número';
    clearTimeout(reloj); reloj = setTimeout(() => decir('Copiar número'), 2200);
  });
}

/* Versión fija: los tamaños se leen como lista de precios, sin botones que no harían nada */
const versionFija = () => {
  raizHtml.classList.remove('viva');
  document.querySelectorAll('.selector button').forEach((b) => { const d = document.createElement('div'); d.className = 'opcion'; d.innerHTML = b.innerHTML; b.replaceWith(d); });
};
if (raizHtml.classList.contains('viva')) iniciar().catch((e) => { console.warn('Se muestra la versión fija:', e); versionFija(); });
else versionFija();

async function iniciar() {
  const lienzo = $('#lienzo'), historia = $('#historia'), fondo = $('#fondo');
  const actos = ['#inicio', '#capas', '#fresas', '#matcha'].map((s) => $(s));
  const lineas = [...document.querySelectorAll('.lineas span')], titulo = $('.lineas'), llena = $('#palabra-llena'), panelTe = $('.panel-te');

  const POSES = {
    ancha: [{ x: 0, y: -0.085, alto: 0.74, ancho: 0.5, giro: -0.22 }, { x: 0.2, y: -0.035, alto: 0.8, ancho: 0.4, giro: 1.1 }, { x: -0.2, y: -0.02, alto: 0.8, ancho: 0.42, giro: 6.45 }, { x: 0, y: -0.1, alto: 0.66, ancho: 0.4, giro: 12.4 }],
    /* En celular, la altura y la posición salen del espacio libre medido en pantalla */
    angosta: [{ x: 0, ancho: 0.74, giro: -0.22 }, { x: 0.06, ancho: 0.7, giro: 1.1 }, { x: 0, ancho: 0.72, giro: 6.45 }, { x: 0, ancho: 0.66, giro: 12.4 }],
  };

  /* Cada acto mide varias pantallas; aquí se anota dónde empieza y cuánto dura */
  let vh = innerHeight, medidas = [], angosta = false;
  const medirActos = () => { vh = $('.marco', actos[1]).offsetHeight; const y0 = scrollY; medidas = actos.map((a) => { const r = a.getBoundingClientRect(); return { top: r.top + y0, alto: r.height }; }); if (angosta) acomodar(); };

  /* Espacio libre de cada acto en celular: entre el texto de arriba y el de abajo */
  const acomodar = () => {
    const H = lienzo.clientHeight, barraAlto = barra.offsetHeight;
    const abajo = (s) => { const e = $(s), m = e.closest('.marco').getBoundingClientRect(); return e.getBoundingClientRect().bottom - m.top; };
    const arriba = (s) => $(s).closest('.marco').offsetHeight - parseFloat(getComputedStyle($(s).closest('.marco')).paddingBottom) - $(s).offsetHeight;
    const huecos = [[abajo('.nombre') - 4, arriba('.inicio-pie') - 16], [abajo('.lineas') + 8, vh - 28], [barraAlto + 12, arriba('.panel') - 28], [abajo('.palabra') - 4, arriba('.panel-te') - 20]];
    const TOPE = [0.5, 0.62, 0.47, 0.4];
    huecos.forEach(([t, b], i) => { const p = POSES.angosta[i]; p.alto = Math.min(TOPE[i], (b - t) / H); p.y = 0.5 - (t + b) / 2 / H; });
  };

  /* Selectores de tamaño. El scroll es la única fuente de verdad: tocar un tamaño lleva a su punto */
  const PASOS = { fresas: [0.16, 0.46, 0.74, 1], matcha: [0.4, 0.62, 0.82, 1] };
  const selectores = {};
  for (const el of document.querySelectorAll('.selector')) {
    const grupo = el.dataset.grupo, acto = el.closest('.acto'), botones = [...el.querySelectorAll('button')];
    selectores[grupo] = { i: -1, botones, marca: $('.selector-marca', el), cinta: $('.cinta', acto) };
    botones.forEach((b, i) => b.addEventListener('click', () => irA(acto, (PASOS[grupo][i] + PASOS[grupo][i + 1]) / 2)));
  }
  const irA = (acto, p) => { const m = medidas[actos.indexOf(acto)]; scrollTo({ top: m.top + p * (m.alto - vh), behavior: 'smooth' }); };
  const elegir = (grupo, i) => {
    const s = selectores[grupo]; if (s.i === i) return; s.i = i;
    s.botones.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
    s.marca.style.transform = `translateX(${i * 100}%)`; s.cinta.style.transform = `translateY(${-i * 100 / 3}%)`;
  };
  /* Los enlaces del menú llevan al momento en que ya se ve el precio, no al inicio de la transición */
  const LLEGADA = { '#inicio': 0, '#fresas': 0.3, '#matcha': 0.5 };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'), h = a && a.getAttribute('href'); if (!a || !(h in LLEGADA)) return;
    e.preventDefault(); history.replaceState(null, '', h === '#inicio' ? location.pathname : h); irA($(h), LLEGADA[h]);
    if (a.classList.contains('saltar')) $(`${h} button`).focus({ preventScroll: true });
  });

  /* Con teclado: si el foco llega a los tamaños de matcha antes de que se vean, la página va hacia ellos */
  panelTe.addEventListener('focusin', () => { if (!panelTe.classList.contains('visible')) irA(actos[3], LLEGADA['#matcha']); });

  medirActos(); elegir('fresas', 0); elegir('matcha', 0);

  const [{ crearEscena }] = await Promise.all([import('./escena.js?v=3'), document.fonts.load('400 100px "Bagel Fat One"').catch(() => {})]);
  const escena = crearEscena(lienzo, { ligero: matchMedia('(pointer: coarse)').matches });
  let nitidez, sucio = true, porAjustar = false;
  const ajustar = () => { const w = lienzo.clientWidth, h = lienzo.clientHeight; angosta = matchMedia('(max-width: 59.99rem) and (min-height: 31.01rem), (max-width: 34.99rem)').matches; escena.medir(w, h, nitidez); medirActos(); porAjustar = false; sucio = true; };
  ajustar(); await escena.compilar();
  new ResizeObserver(() => { porAjustar = true; }).observe(lienzo);
  document.fonts.ready.then(medirActos);

  /* Resorte (amortiguación y respuesta, como en iOS) */
  const resorte = (x, respuesta, amortigua) => ({ x, v: 0, meta: x, paso(dt) { const w = (2 * Math.PI) / respuesta, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let k = 0; k < n; k++) { this.v += (w * w * (this.meta - this.x) - 2 * amortigua * w * this.v) * h; this.x += this.v * h; } return this.x; } });
  const tam = resorte(1, 0.55, 0.72), mx = resorte(0, 0.9, 1), my = resorte(0, 0.9, 1), propio = resorte(0, 1.1, 0.8);

  /* Girar el vaso con el mouse o el dedo: sigue la mano, conserva el impulso y vuelve al frente */
  let toma = null;
  historia.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { mx.meta = e.clientX / innerWidth - 0.5; my.meta = e.clientY / innerHeight - 0.5; }
    if (!toma || e.pointerId !== toma.id) return;
    if (!toma.firme) {
      if (Math.abs(e.clientX - toma.x) < 8) return;
      toma.firme = true; toma.x = e.clientX; toma.base = propio.x; historia.setPointerCapture(e.pointerId); historia.classList.add('girando'); return;
    }
    const t = e.timeStamp, g = toma.base + (e.clientX - toma.x) * 0.009;
    toma.v = mezclar(toma.v, ((g - propio.x) / Math.max(1, t - toma.t)) * 1000, 0.5); toma.t = t; propio.x = propio.meta = g; propio.v = 0;
  });
  historia.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('a, button')) return; toma = { id: e.pointerId, x: e.clientX, t: e.timeStamp, base: propio.x, v: 0 }; });
  const soltar = (e) => {
    if (!toma || e.pointerId !== toma.id) return;
    if (toma.firme) { if (e.timeStamp - toma.t > 90) toma.v = 0; propio.v = limitar(toma.v, -22, 22); propio.meta = Math.round((propio.x + propio.v * 0.22) / (2 * Math.PI)) * 2 * Math.PI; }
    toma = null; historia.classList.remove('girando');
  };
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);

  const COLORES = [[255, 198, 212], [255, 255, 255], [255, 225, 233], [255, 198, 212]];
  const TAM = { fresas: [0.76, 0.88, 1], matcha: [0.66, 0.83, 1] };

  let y = scrollY, antes = 0, inicio = 0, colorPrevio = '', lentos = 0, cuadros = 0, enVista = true, corriendo = true;
  new IntersectionObserver(([e]) => { enVista = e.isIntersecting; if (enVista && !corriendo) { corriendo = true; antes = 0; requestAnimationFrame(cuadro); } }).observe(historia);

  function cuadro(ahora) {
    if (!enVista) { corriendo = false; return; }
    requestAnimationFrame(cuadro);
    if (porAjustar) ajustar();
    if (!antes) { antes = ahora; if (!inicio) inicio = ahora; }
    const real = ahora - antes, dt = Math.min(0.05, real / 1000); antes = ahora;

    const meta = scrollY; y = Math.abs(meta - y) < 0.2 ? meta : mezclar(y, meta, 1 - Math.exp(-dt * 9));
    const av = medidas.map((m) => limitar((y - m.top) / Math.max(1, m.alto - vh)));
    const ll = medidas.map((m, i) => (i ? suave(tramo(y, m.top - vh * 0.85, m.top + vh * 0.1)) : 1));

    /* Pose: cada acto toma el relevo del anterior */
    const P = angosta ? POSES.angosta : POSES.ancha, pose = { ...P[0] }; let rgb = COLORES[0];
    for (let i = 1; i < 4; i++) { for (const k in pose) pose[k] = mezclar(pose[k], P[i][k], ll[i]); rgb = rgb.map((c, j) => mezclar(c, COLORES[i][j], ll[i])); }

    /* Acto 2: se abre capa por capa, se sostiene y se vuelve a armar */
    const c = av[1], abrir = [0, 1, 2, 3].map((i) => tramo(c, 0.02 + i * 0.145, 0.2 + i * 0.145) * (1 - tramo(c, 0.8 + (3 - i) * 0.03, 0.9 + (3 - i) * 0.03)));
    const activa = c < 0.04 ? -1 : Math.min(3, Math.floor((c - 0.04) / 0.145));
    lineas.forEach((l, i) => l.classList.toggle('activa', i === activa)); titulo.classList.toggle('completa', c > 0.68);

    /* Actos 3 y 4: tamaños, y la transformación en matcha */
    const paso = (g, v) => (v < PASOS[g][1] ? 0 : v < PASOS[g][2] ? 1 : 2);
    const iF = paso('fresas', av[2]), iM = paso('matcha', av[3]); elegir('fresas', iF); elegir('matcha', iM);
    const t = av[3], salida = tramo(t, 0, 0.17), llenado = suave(tramo(t, 0.13, 0.33)), hielo = tramo(t, 0.31, 0.39);
    const chorro = t > 0.1 && t < 0.335 ? tramo(t, 0.1, 0.14) : 0;
    tam.meta = t > 0.36 ? TAM.matcha[iM] : t > 0 ? 1 : ll[2] > 0.5 ? TAM.fresas[iF] : 1;
    llena.style.clipPath = `inset(${(100 - llenado * 100).toFixed(1)}% -5% -10% -5%)`; panelTe.classList.toggle('visible', t > 0.33);

    /* En celular el vaso se llena al centro y luego sube para dejar lugar al precio */
    if (angosta) pose.y -= 0.11 * ll[3] * (1 - suave(tramo(t, 0.25, 0.36)));

    /* Entrada: el vaso sube y las fresas caen sobre la crema */
    const s = (ahora - inicio) / 1000, sube = 1 - Math.pow(1 - tramo(s, 0, 1.1), 4), cae = 1 - Math.pow(1 - tramo(s, 0.55, 1.25), 3);

    /* Sin cambios no se dibuja: ahorra batería */
    if (!sucio && s > 1.5 && y === meta && !toma && llenado < 0.01 && [tam, mx, my, propio].every((r) => Math.abs(r.v) < 0.002 && Math.abs(r.meta - r.x) < 0.0008)) { cuadros = lentos = 0; return; }
    sucio = false;

    /* Si el equipo va lento, baja la nitidez antes que la fluidez */
    if (real > 0 && real < 400 && s > 2.5) {
      cuadros++; if (real > 24) lentos++;
      if (cuadros >= 60) { const n = Math.min(nitidez ?? 2, devicePixelRatio); if (lentos > 24 && n > 1) { nitidez = Math.max(1, n - 0.35); ajustar(); } cuadros = lentos = 0; }
    }

    const color = `rgb(${rgb.map(Math.round)})`; if (color !== colorPrevio) { fondo.style.backgroundColor = color; barra.style.setProperty('--tono', color); colorPrevio = color; }
    escena.dibujar({
      abrir, salida, llenado, chorro, hielo, caida: 1 - cae, tiempo: ahora / 1000,
      x: pose.x, y: pose.y - (1 - sube) * 0.9, alto: pose.alto, ancho: pose.ancho, tam: tam.paso(dt),
      giro: pose.giro + (1 - sube) * -2.4 + c * 2.4 * (1 - ll[2]) + mx.paso(dt) * 0.5 + propio.paso(dt),
      inclinar: my.paso(dt) * 0.08, sombra: sube,
    });
    if (!lienzo.classList.contains('lista')) lienzo.classList.add('lista');
  }
  requestAnimationFrame(cuadro);
}
