// Escena 3D del vaso. Todo se modela por código: no hay modelos ni texturas que descargar.
import * as THREE from 'three';

const ALTO = 2.3;                                   // altura del vaso
const radio = (y) => 0.74 + 0.26 * (y / ALTO);      // el vaso se abre hacia arriba
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => { const t = limitar(v); return t * t * t * (t * (t * 6 - 15) + 10); };
const mezclar = (a, b, t) => a + (b - a) * t;

/* Azar repetible: la escena sale igual en cada visita */
function azar(semilla) {
  let s = semilla;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const celda = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function ruido(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(celda(xi, yi, zi), celda(xi + 1, yi, zi), u), l(celda(xi, yi + 1, zi), celda(xi + 1, yi + 1, zi), u), v),
    l(l(celda(xi, yi, zi + 1), celda(xi + 1, yi, zi + 1), u), l(celda(xi, yi + 1, zi + 1), celda(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
}

/* Une geometrías no indexadas con posición y normal */
function unir(lista) {
  const partes = lista.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = partes.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of partes) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.count * 3; }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return r;
}

/* ---------- Fresa entera ---------- */
function perfilFresa(x, y, z) {
  const t = Math.max(0, (1 - y) / 2);
  const k = 1.07 - 0.6 * Math.pow(t, 1.75);
  const r2 = x * x + z * z;
  return [x * k, y * 1.24 - (y > 0 ? 0.2 * Math.exp(-r2 / 0.1) : 0), z * k];
}
function crearFresa(semilla) {
  const rnd = azar(semilla);
  const g = new THREE.SphereGeometry(1, 88, 64);
  const p = g.attributes.position;
  const puntos = [];
  const N = 150;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    if (y > 0.84) continue;
    const a = i * 2.399963 + (rnd() - 0.5) * 0.12, r = Math.sqrt(1 - y * y);
    puntos.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const color = new Float32Array(p.count * 3);
  const rojo = new THREE.Color('#d3122f'), claro = new THREE.Color('#f7a79a'), hondo = new THREE.Color('#a30a24'), c = new THREE.Color();
  const desv = semilla * 3.1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let hueco = 0;
    for (const s of puntos) { const d = (x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2; if (d < 0.02) hueco = Math.max(hueco, Math.exp(-d / 0.0031)); }
    const bulto = 1 + 0.045 * ruido(x * 1.7 + desv, y * 1.7, z * 1.7) - 0.03 * hueco;
    const q = perfilFresa(x * bulto, y * bulto, z * bulto);
    p.setXYZ(i, q[0], q[1], q[2]);
    c.copy(rojo).lerp(claro, suave((y - 0.7) / 0.32) * 0.75).lerp(hondo, hueco * 0.5 + 0.2 * limitar(-y));
    color.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();

  const semillaG = new THREE.SphereGeometry(1, 8, 6);
  const semillas = puntos.map((s) => {
    const q = perfilFresa(s[0] * 0.985, s[1] * 0.985, s[2] * 0.985);
    const m = new THREE.Matrix4(), n = new THREE.Vector3(s[0], s[1] * 0.75, s[2]).normalize();
    const abajo = new THREE.Vector3(0, -1, 0).addScaledVector(n, n.y).normalize();
    m.makeBasis(new THREE.Vector3().crossVectors(abajo, n), abajo, n);
    m.scale(new THREE.Vector3(0.022, 0.04, 0.016)); m.setPosition(q[0], q[1], q[2]);
    return semillaG.clone().applyMatrix4(m);
  });

  /* Hojas: tiras curvas con nervio al centro */
  const hojas = [];
  for (let capa = 0; capa < 2; capa++) {
    const n = capa ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const h = new THREE.PlaneGeometry(1, 1, 6, 12), hp = h.attributes.position;
      const largo = (capa ? 0.6 : 0.86) * (0.85 + rnd() * 0.3), ancho = 0.3 + rnd() * 0.06;
      const caida = (capa ? -0.5 : 0.22) + rnd() * 0.26, giro = (rnd() - 0.5) * 0.5;
      for (let j = 0; j < hp.count; j++) {
        const u = hp.getX(j) * 2, t = hp.getY(j) + 0.5;
        const w = ancho * Math.sin(Math.PI * Math.pow(t, 0.62)) * 0.5 + 0.02 * (1 - t);
        const punta = capa ? 0 : 0.34 * Math.pow(t, 3.2);
        hp.setXYZ(j, u * w + giro * t * t * 0.3, 1.1 - caida * t * t + Math.abs(u) * w * 0.35 + punta, 0.04 + t * largo);
      }
      h.rotateY((i / n) * Math.PI * 2 + capa * 0.4 + rnd() * 0.25);
      h.computeVertexNormals();
      hojas.push(h);
    }
  }
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.95, 0), new THREE.Vector3(0.03, 1.2, 0.02), new THREE.Vector3(0.12, 1.45, 0.05)]);
  hojas.push(new THREE.TubeGeometry(curva, 8, 0.055, 8));
  return { cuerpo: g, semillas: unir(semillas), hojas: unir(hojas) };
}

/* ---------- Rebanada: textura pintada sobre la silueta de la fresa ---------- */
function siluetaFresa(escala = 1) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const q = perfilFresa(Math.sin(a), Math.cos(a), 0);
    const hendidura = 0.1 * Math.exp(-(q[0] ** 2) / 0.05) * (Math.cos(a) > 0 ? 1 : 0);
    if (i === 0) s.moveTo(q[0] * escala, (q[1] - hendidura) * escala); else s.lineTo(q[0] * escala, (q[1] - hendidura) * escala);
  }
  return s;
}
function texturaRebanada() {
  const T = 320, c = document.createElement('canvas'); c.width = c.height = T;
  const x = c.getContext('2d'), rnd = azar(9);
  x.fillStyle = '#c8102c'; x.fillRect(0, 0, T, T);
  const dibujar = (k, color, desenfoque) => {
    x.save(); x.filter = `blur(${desenfoque}px)`; x.translate(T / 2, T / 2 + 4); x.scale(k * T * 0.4, -k * T * 0.4);
    x.fillStyle = color; x.beginPath(); siluetaFresa().getPoints().forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.fill(); x.restore();
  };
  dibujar(0.93, '#dc2c48', 5); dibujar(0.8, '#e8566b', 9); dibujar(0.62, '#f2909b', 12); dibujar(0.42, '#fbcfd0', 11); dibujar(0.24, '#fff6f3', 7);
  x.globalAlpha = 0.34; x.lineCap = 'round'; x.filter = 'blur(1px)';
  const borde = siluetaFresa().getPoints(), punto = (p, k) => [T / 2 + p.x * T * 0.4 * k, T / 2 + 4 - p.y * T * 0.4 * k];
  for (let i = 0; i < 46; i++) {
    const p = borde[Math.floor((i / 46) * borde.length)], a = punto(p, 0.3 + rnd() * 0.06), b = punto(p, 0.74 + rnd() * 0.12);
    x.strokeStyle = 'rgba(255,232,230,.75)'; x.lineWidth = 1 + rnd() * 1.4;
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function crearRebanada() {
  const g = new THREE.ExtrudeGeometry(siluetaFresa(), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 1 });
  g.translate(0, 0, -0.1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.5 + 0.5, p.getY(i) / 2.5 + 0.5);
  return g;
}

/* ---------- Crema ---------- */
function discoCrema(y0, y1, semilla, merma = 0.026) {
  const A = 96, H = 20, pos = [], idx = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const a = (i / A) * Math.PI * 2, t = j / H;
    let r, y;
    const ca = Math.cos(a), sa = Math.sin(a), alto = y1 - y0;
    const onda = 0.055 * ruido(ca * 1.6 + semilla, 0, sa * 1.6);
    if (t < 0.3) { const k = t / 0.3; r = Math.sin(k * Math.PI / 2); y = 0.12 * (1 - Math.cos(k * Math.PI / 2)); }
    else if (t < 0.7) { const k = (t - 0.3) / 0.4; r = 1; y = 0.12 + 0.76 * k; }
    else { const k = (t - 0.7) / 0.3; r = Math.cos(k * Math.PI / 2); y = 0.88 + 0.12 * Math.sin(k * Math.PI / 2); }
    const yy = y0 + y * alto + onda * (t < 0.5 ? 1 : 0.8);
    const rr = r * (radio(yy) - merma - 0.018 * (1 + ruido(ca * 3 + semilla, yy * 4, sa * 3)));
    pos.push(ca * rr, yy, sa * rr);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function cremaBatida() {
  // Espiral de manga pastelera: una cinta con estrías que sube girando
  const VUELTAS = 3.15, L = 300, S = 36, pos = [], idx = [];
  for (let i = 0; i <= L; i++) {
    const t = i / L, a = t * VUELTAS * Math.PI * 2;
    const R = 0.66 * Math.pow(1 - t, 0.82), grosor = mezclar(0.335, 0.06, Math.pow(t, 1.25)) * (t < 0.03 ? Math.sqrt(t / 0.03) : 1);
    const y = 0.2 + 0.92 * Math.pow(t, 1.12);
    for (let j = 0; j <= S; j++) {
      const b = (j / S) * Math.PI * 2;
      const e = grosor * (1 + 0.16 * Math.cos(b * 7 + a * 2.6) + 0.03 * ruido(a * 1.5, b * 2, 1));
      const rr = R + Math.cos(b) * e;
      pos.push(Math.cos(a) * rr, y + Math.sin(b) * e * 0.92, Math.sin(a) * rr);
    }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- Vaso, etiqueta y materiales ---------- */
function materialVaso(base, borde) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float filo = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.6);
      vec3 brillo = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
      float luz = dot(brillo, vec3(.333));
      vec3 tono = mix(vec3(1.0, .93, .95), vec3(1.0, .80, .86), filo);
      gl_FragColor = vec4(tono * .9 + brillo, clamp(${base.toFixed(2)} + ${borde.toFixed(2)} * filo + luz * .9, 0.0, 1.0));`);
  };
  return m;
}
function crearVaso() {
  const pts = [[0, 0], [0.66, 0], [0.71, 0.02], [0.745, 0.07]];
  for (let i = 1; i <= 24; i++) { const y = 0.07 + (ALTO - 0.07) * (i / 24); pts.push([radio(y), y]); }
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), 96);
}
function etiqueta() {
  const T = 1024, c = document.createElement('canvas'); c.width = c.height = T;
  const x = c.getContext('2d');
  x.fillStyle = '#fffafb'; x.beginPath(); x.arc(T / 2, T / 2, T * 0.49, 0, 7); x.fill();
  x.fillStyle = '#cf2149'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '400 262px "Bagel Fat One", sans-serif'; x.letterSpacing = '-6px';
  x.fillText('pick', T / 2, 352); x.fillText('and', T / 2, 568); x.fillText('berry', T / 2, 784);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const D = 0.98, yc = 1.12, g = new THREE.PlaneGeometry(D, D, 32, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = yc + p.getY(i), r = radio(y) + 0.02, a = p.getX(i) / radio(y);
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, envMapIntensity: 0.8 }));
}

/* Estudio de luz: paneles suaves para que el vaso y las fresas tengan reflejos limpios */
function estudio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#f7e6e8', side: THREE.BackSide })));
  const panel = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(5, 13, -11, 3, 5, 5); panel(2.2, 13, 12, 2, 3, 4.2); panel(12, 9, 0, 14, 2, 3.4); panel(14, 5, 0, 5, -14, 2.2);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#e9b7c2' })); piso.rotation.x = -Math.PI / 2; piso.position.y = -8; s.add(piso);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, 0.03).texture; gen.dispose(); return t;
}

export function crearEscena(lienzo, { ligero = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene(); escena.environment = estudio(renderer); escena.environmentIntensity = 0.7;
  const camara = new THREE.PerspectiveCamera(26, 1, 0.1, 60); camara.position.set(0, 2.3, 11); camara.lookAt(0, 0, 0);

  const sol = new THREE.DirectionalLight('#fff4ee', 2.3); sol.position.set(-3.6, 6.5, 5.2); sol.castShadow = true;
  sol.shadow.mapSize.setScalar(1024); sol.shadow.radius = 3; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4.5, bottom: -4.5, near: 1, far: 22 }); escena.add(sol);
  const contra = new THREE.DirectionalLight('#ffd0dc', 1.2); contra.position.set(5, 3, -5); escena.add(contra);

  const raiz = new THREE.Group(), giro = new THREE.Group(); raiz.add(giro); escena.add(raiz);

  const mFresa = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.22, emissive: '#5c0010', emissiveIntensity: 0.35 });
  const mSemilla = new THREE.MeshStandardMaterial({ color: '#f1cf7d', roughness: 0.5 });
  const mHoja = new THREE.MeshStandardMaterial({ color: '#5f9a3a', roughness: 0.62, side: THREE.DoubleSide });
  const mCrema = new THREE.MeshPhysicalMaterial({ color: '#fffaf3', roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#ffe1e4'), emissive: '#fff0e4', emissiveIntensity: 0.16 });
  const mJugo = new THREE.MeshPhysicalMaterial({ color: '#c3122f', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: '#5c0010', emissiveIntensity: 0.4 });
  const mCorte = new THREE.MeshPhysicalMaterial({ map: texturaRebanada(), roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25 });

  const sombra = (o, recibe = true) => { o.castShadow = true; o.receiveShadow = recibe; return o; };
  const modelos = [crearFresa(3), crearFresa(8)];
  const fresa = (i) => { const m = modelos[i % 2], g = new THREE.Group(); g.add(sombra(new THREE.Mesh(m.cuerpo, mFresa)), new THREE.Mesh(m.semillas, mSemilla), sombra(new THREE.Mesh(m.hojas, mHoja))); return g; };

  /* Capas, de abajo hacia arriba */
  const capa = { base: new THREE.Group(), crema: new THREE.Group(), medio: new THREE.Group(), copete: new THREE.Group(), fresas: new THREE.Group() };
  const gRebanada = crearRebanada();
  const capaFresa = (grupo, y0, y1, n, semilla) => {
    grupo.add(sombra(new THREE.Mesh(discoCrema(y0, y1, semilla, 0.17), mJugo)));
    const inst = sombra(new THREE.InstancedMesh(gRebanada, mCorte, n)), m = new THREE.Object3D(), rnd = azar(semilla * 77), yc = (y0 + y1) / 2 + 0.02;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.1, e = (y1 - y0) * (0.4 + rnd() * 0.04);
      const r = radio(yc) - 0.135; m.position.set(Math.sin(a) * r, yc + (rnd() - 0.5) * 0.03, Math.cos(a) * r);
      m.rotation.set(0, a, 0); m.rotateX(-0.11); m.rotateZ((rnd() - 0.5) * 0.7 + (i % 3 === 1 ? Math.PI : 0)); m.scale.set(e, e, 0.26); m.updateMatrix(); inst.setMatrixAt(i, m.matrix);
    }
    grupo.add(inst);
  };
  capaFresa(capa.base, 0.06, 0.66, 10, 2);
  capa.crema.add(sombra(new THREE.Mesh(discoCrema(0.6, 1.08, 5), mCrema)));
  capaFresa(capa.medio, 1.0, 1.62, 11, 4);
  capa.copete.add(sombra(new THREE.Mesh(discoCrema(1.54, 2.24, 7), mCrema)));
  const batida = sombra(new THREE.Mesh(cremaBatida(), mCrema)); batida.position.y = 2.08; capa.copete.add(batida);
  [[0.06, 2.92, 0.5, 0.36, 0.34, 0.16, 0.4, 0], [-0.52, 2.78, 0.02, 0.33, -0.1, 0.46, 1.9, 1], [0.5, 2.8, -0.1, 0.33, -0.16, -0.44, 4.2, 1]].forEach(([x, y, z, e, rx, rz, ry, v]) => {
    const f = fresa(v); f.position.set(x, y, z); f.scale.setScalar(e); f.rotation.set(rx, 0, rz); f.rotateY(ry); capa.fresas.add(f);
  });
  Object.values(capa).forEach((g) => giro.add(g));

  /* Vaso: primero la cara interior, luego la exterior */
  const gVaso = crearVaso(), vaso = new THREE.Group();
  const dentro = new THREE.Mesh(gVaso, materialVaso(0.05, 0.3)); dentro.material.side = THREE.BackSide; dentro.renderOrder = 1;
  const fuera = new THREE.Mesh(gVaso, materialVaso(0.03, 0.62)); fuera.renderOrder = 4;
  const labio = new THREE.Mesh(new THREE.TorusGeometry(radio(ALTO) + 0.012, 0.034, 14, 120), materialVaso(0.42, 0.5)); labio.rotation.x = Math.PI / 2; labio.position.y = ALTO; labio.renderOrder = 5;
  const sello = etiqueta(); sello.renderOrder = 6;
  vaso.add(dentro, fuera, labio, sello); giro.add(vaso);

  /* Matcha: leche abajo, matcha arriba, con mezcla viva */
  const TOPE = 1.98, u = { nivel: { value: 0 }, tiempo: { value: 0 } };
  const RUIDO = `
    uniform float nivel, tiempo; varying vec3 vP;
    float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
    float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fb(vec3 p){ return n3(p)*.55 + n3(p*2.1+3.)*.28 + n3(p*4.3+7.)*.17; }
    vec3 tinte(vec3 p){ vec3 q=p*vec3(1.5,.75,1.5)+vec3(0.,-tiempo*.05,0.); float d=fb(q+fb(q*1.4+tiempo*.04)*1.5);
      float k=smoothstep(.36,.64, p.y*.36 + (d-.5)*1.15 + .16);
      vec3 leche=vec3(.94,.93,.82), verde=vec3(.235,.40,.085), medio=vec3(.50,.63,.25);
      return mix(mix(leche,medio,smoothstep(0.,.55,k)),verde,smoothstep(.45,1.,k)); }`;
  const mMatcha = new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  mMatcha.onBeforeCompile = (s) => {
    s.uniforms.nivel = u.nivel; s.uniforms.tiempo = u.tiempo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${RUIDO}`)
      .replace('#include <color_fragment>', 'if (vP.y > nivel) discard;\ndiffuseColor.rgb = tinte(vP);');
  };
  const matcha = new THREE.Group(), ptsM = [[0, 0.06], [0.68, 0.06], [0.715, 0.1]];
  for (let i = 1; i <= 20; i++) { const y = 0.1 + (TOPE + 0.1) * (i / 20); ptsM.push([radio(y) - 0.028, y]); }
  const liquido = new THREE.Mesh(new THREE.LatheGeometry(ptsM.map((p) => new THREE.Vector2(p[0], p[1])), 96), mMatcha);
  const mEspuma = new THREE.MeshPhysicalMaterial({ color: '#8fae4e', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const gTapa = new THREE.CircleGeometry(1, 96, 0, Math.PI * 2); gTapa.rotateX(-Math.PI / 2);
  const tapa = new THREE.Mesh(gTapa, mEspuma); tapa.receiveShadow = true;
  const menisco = new THREE.Mesh(new THREE.TorusGeometry(1, 0.013, 10, 96), new THREE.MeshPhysicalMaterial({ color: '#93ad57', roughness: 0.5 })); menisco.rotation.x = Math.PI / 2;
  const chorro = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 1, 20, 1).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: '#6f9134', roughness: 0.2, clearcoat: 0.6 }));
  const hielos = new THREE.Group(), gHielo = new THREE.BoxGeometry(0.46, 0.46, 0.46, 14, 14, 14);
  { const p = gHielo.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.copy(v).clampScalar(-0.14, 0.14); v.sub(c).normalize(); gHielo.attributes.normal.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(0.09).add(c); p.setXYZ(i, v.x, v.y, v.z); } }
  const mHielo = materialVaso(0.4, 0.55);
  [[-0.3, 0.02, 0.26, 0.5, 0.3], [0.34, 0.05, 0.12, 1.2, -0.35], [-0.02, 0.0, -0.4, 2.3, 0.2]].forEach(([x, y, z, a, b], i) => { const h = new THREE.Mesh(gHielo, mHielo); h.position.set(x, y, z); h.rotation.set(b, a, b * 0.8); h.userData = { y, f: i * 2.1 }; h.renderOrder = 2; hielos.add(h); });
  matcha.add(liquido, tapa, menisco, chorro, hielos); giro.add(matcha);

  /* Sombra de contacto en el piso */
  const cs = document.createElement('canvas'); cs.width = cs.height = 256; const xs = cs.getContext('2d'), gr = xs.createRadialGradient(128, 128, 10, 128, 128, 126);
  gr.addColorStop(0, 'rgba(176,30,66,.5)'); gr.addColorStop(0.42, 'rgba(190,44,80,.26)'); gr.addColorStop(1, 'rgba(200,60,96,0)'); xs.fillStyle = gr; xs.fillRect(0, 0, 256, 256);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cs), transparent: true, depthWrite: false })); piso.rotation.x = -Math.PI / 2; piso.position.set(0.16, -0.015, -0.05); raiz.add(piso);

  let altoVisto = 1, anchoVisto = 1;
  function medir(w, h, nitidez = ligero ? 1.75 : 2) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, nitidez)); renderer.setSize(w, h, false);
    camara.aspect = w / h; camara.updateProjectionMatrix();
    altoVisto = 2 * camara.position.length() * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)); anchoVisto = altoVisto * camara.aspect;
  }

  /* Dibuja un estado. x, y: centro en fracción de pantalla; alto y ancho: cuánto puede ocupar */
  const ORDEN = ['fresas', 'copete', 'medio', 'crema'];
  const SUBE = { fresas: 3.15, copete: 2.5, medio: 2.12, crema: 1.8 };
  function dibujar(e) {
    let arriba = 3.42;
    ORDEN.forEach((k, i) => {
      const a = suave(e.abrir[i]), s = suave(limitar(e.salida * 1.5 - i * 0.14));
      capa[k].position.y = a * SUBE[k] + s * 9 + (k === 'fresas' ? (e.caida || 0) * 4.5 : 0); capa[k].rotation.y = a * (i % 2 ? -0.5 : 0.5) + s * 1.6;
      capa[k].visible = s < 0.995;
    });
    const sb = suave(limitar(e.salida * 1.5 - 0.5)); capa.base.position.y = sb * 9; capa.base.visible = sb < 0.995;
    arriba += suave(e.abrir[0]) * SUBE.fresas;
    const conMatcha = suave(limitar(e.salida)); arriba = mezclar(arriba, 2.42, conMatcha);

    const nivel = 0.08 + (TOPE - 0.08) * e.llenado; u.nivel.value = nivel; u.tiempo.value = e.tiempo;
    matcha.visible = e.llenado > 0.004 || e.chorro > 0.01;
    const rn = radio(nivel) - 0.03; liquido.visible = tapa.visible = menisco.visible = e.llenado > 0.004; tapa.position.y = nivel; tapa.scale.set(rn, 1, rn); menisco.position.y = nivel; menisco.scale.set(rn - 0.012, rn - 0.012, 1);
    chorro.visible = e.chorro > 0.01; chorro.position.y = nivel + (1 - Math.min(1, e.chorro * 2)) * 7; chorro.scale.set(1, 8, 1);
    hielos.visible = e.hielo > 0.01; hielos.position.y = nivel + (1 - suave(e.hielo)) * 5; hielos.children.forEach((h) => { h.position.y = h.userData.y + Math.sin(e.tiempo * 0.9 + h.userData.f) * 0.012 * e.hielo; });

    const s = Math.min((e.alto * altoVisto) / arriba, (e.ancho * anchoVisto) / 2.15) * e.tam;
    raiz.scale.setScalar(s); raiz.position.set(e.x * anchoVisto, e.y * altoVisto - (arriba * s) / 2 * 0.97, 0);
    raiz.rotation.set(e.inclinar || 0, 0, e.ladear || 0); giro.rotation.y = e.giro;
    piso.material.opacity = e.sombra; piso.visible = e.sombra > 0;
    renderer.render(escena, camara);
  }

  /* Solo para generar las imágenes fijas de respaldo */
  function soloFresa(i, giroX, giroY, giroZ) {
    const f = fresa(i); f.rotation.set(giroX, giroY, giroZ); raiz.visible = false; escena.add(f); f.scale.setScalar(1.35);
    renderer.render(escena, camara); const d = lienzo.toDataURL('image/webp', 0.9); escena.remove(f); raiz.visible = true; return d;
  }
  return { medir, dibujar, soloFresa, renderer, compilar: () => renderer.compileAsync(escena, camara) };
}
