#!/usr/bin/env node
/**
 * Genera los trazos del mapa de la zona de restricción a partir de
 * OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL).
 *
 * Uso:
 *   node scripts/generar-mapa.mjs                 # descarga de Overpass
 *   node scripts/generar-mapa.mjs datos.json      # usa una descarga previa
 *
 * Escribe src/data/mapa.json con los trazos ya proyectados y simplificados.
 * El componente src/components/MapaZona.astro los dibuja con los colores de
 * marca, en modo claro y oscuro.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// Encuadre: San José dentro de Circunvalación, con un poco de margen.
const CAJA = { sur: 9.895, oeste: -84.135, norte: 9.97, este: -84.025 };
const ANCHO = 800;
const TOLERANCIA = 0.9; // px, para simplificar (Douglas–Peucker)

const CONSULTA = `[out:json][timeout:120];
(
  way["highway"~"^(motorway|trunk|primary|secondary)$"](${CAJA.sur - 0.01},${CAJA.oeste - 0.01},${CAJA.norte + 0.01},${CAJA.este + 0.01});
  way["name"~"Circunvalaci"](9.86,-84.18,10.0,-84.0);
  rel["route"="road"]["ref"="39"](9.86,-84.18,10.0,-84.0);
  node["place"]["name"~"^(La Uruca|Pavas|Hatillo|Zapote|Guadalupe|San Pedro|Desamparados|Tibás|San Francisco|Sabana)$"](${CAJA.sur},${CAJA.oeste},${CAJA.norte},${CAJA.este});
);
out geom;`;

// Barrios que se rotulan como referencia, con un ajuste opcional en px.
const BARRIOS = ['La Uruca', 'Pavas', 'Hatillo', 'Zapote', 'Guadalupe', 'San Pedro', 'Tibás', 'Desamparados'];

async function descargar() {
  const url = 'https://overpass-api.de/api/interpreter';
  for (let intento = 1, espera = 10; intento <= 6; intento++, espera *= 2) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'User-Agent': 'larestriccion-map-builder' },
      body: new URLSearchParams({ data: CONSULTA }),
    });
    const texto = await r.text();
    if (r.ok && texto.startsWith('{')) return JSON.parse(texto);
    console.error(`Overpass no respondió (intento ${intento}); reintento en ${espera} s`);
    await new Promise((ok) => setTimeout(ok, espera * 1000));
  }
  throw new Error('Overpass no está disponible. Intente más tarde.');
}

// ── Proyección ───────────────────────────────────────────────────────────────
const latMedia = ((CAJA.sur + CAJA.norte) / 2) * (Math.PI / 180);
const escala = ANCHO / ((CAJA.este - CAJA.oeste) * Math.cos(latMedia));
const ALTO = Math.round((CAJA.norte - CAJA.sur) * escala);
const proyectar = ({ lat, lon }) => [
  (lon - CAJA.oeste) * Math.cos(latMedia) * escala,
  (CAJA.norte - lat) * escala,
];

// Mantiene solo los tramos dentro del encuadre (con margen), cortando la línea
// donde sale de él.
const MARGEN = 30;
const dentro = ([x, y]) => x > -MARGEN && x < ANCHO + MARGEN && y > -MARGEN && y < ALTO + MARGEN;
function recortar(puntos) {
  const tramos = [];
  let actual = [];
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const vecinoDentro = (puntos[i - 1] && dentro(puntos[i - 1])) || (puntos[i + 1] && dentro(puntos[i + 1]));
    if (dentro(p) || vecinoDentro) actual.push(p);
    else if (actual.length) (tramos.push(actual), (actual = []));
  }
  if (actual.length) tramos.push(actual);
  return tramos.filter((t) => t.length > 1);
}

// ── Douglas–Peucker ──────────────────────────────────────────────────────────
function distancia([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const largo = dx * dx + dy * dy;
  const t = largo ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function simplificar(puntos, tol = TOLERANCIA) {
  if (puntos.length < 3) return puntos;
  let max = 0;
  let indice = 0;
  for (let i = 1; i < puntos.length - 1; i++) {
    const d = distancia(puntos[i], puntos[0], puntos[puntos.length - 1]);
    if (d > max) (max = d), (indice = i);
  }
  if (max <= tol) return [puntos[0], puntos[puntos.length - 1]];
  return [...simplificar(puntos.slice(0, indice + 1), tol).slice(0, -1), ...simplificar(puntos.slice(indice), tol)];
}

const n = (v) => Math.round(v * 10) / 10;
const aRuta = (tramos) =>
  tramos.map((t) => 'M' + t.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')).join('');

// ── Clasificación ────────────────────────────────────────────────────────────

// En OSM toda la Ruta 39 tiene el mismo nombre, así que Circunvalación Norte
// (La Uruca–Calle Blancos) se separa por ubicación: el tramo al norte del
// centro entre la Rotonda Juan Pablo II y la Rotonda Calle Blancos.
const NORTE = { oeste: -84.1116, este: -84.0627, latMin: 9.943 };
function esNorte(geometria) {
  const lat = geometria.reduce((s, p) => s + p.lat, 0) / geometria.length;
  const lon = geometria.reduce((s, p) => s + p.lon, 0) / geometria.length;
  return lat > NORTE.latMin && lon > NORTE.oeste && lon < NORTE.este;
}
function clasificar(datos) {
  const idsRuta39 = new Set();
  for (const e of datos.elements) {
    if (e.type === 'relation') for (const m of e.members ?? []) if (m.type === 'way') idsRuta39.add(m.ref);
  }

  const vias = new Map(); // id → way con geometría
  for (const e of datos.elements) {
    if (e.type === 'way' && e.geometry) vias.set(e.id, e);
    if (e.type === 'relation') {
      for (const m of e.members ?? []) {
        if (m.type === 'way' && m.geometry && !vias.has(m.ref)) vias.set(m.ref, { id: m.ref, tags: {}, geometry: m.geometry });
      }
    }
  }

  const grupos = { circunvalacion: [], norte: [], principales: [], secundarias: [] };
  for (const via of vias.values()) {
    const t = via.tags ?? {};
    const nombre = t.name ?? '';
    const esCirc = idsRuta39.has(via.id) || /Circunvalaci/i.test(nombre) || t.ref === '39';
    let grupo;
    if (esCirc) grupo = esNorte(via.geometry) || /Norte/i.test(nombre) ? 'norte' : 'circunvalacion';
    else if (/^(motorway|trunk|primary)$/.test(t.highway)) grupo = 'principales';
    else if (t.highway === 'secondary') grupo = 'secundarias';
    else continue;
    const tramos = recortar(via.geometry.map(proyectar)).map((t) => simplificar(t));
    grupos[grupo].push(...tramos);
  }
  const etiquetas = [];
  for (const e of datos.elements) {
    const nombre = e.tags?.name;
    if (e.type !== 'node' || !BARRIOS.includes(nombre) || etiquetas.some((t) => t.nombre === nombre)) continue;
    const [x, y] = proyectar(e);
    if (x > 40 && x < ANCHO - 40 && y > 20 && y < ALTO - 10) etiquetas.push({ nombre, x: n(x), y: n(y) });
  }
  return { grupos, etiquetas };
}

const archivo = process.argv[2];
const datos = archivo ? JSON.parse(await readFile(archivo, 'utf8')) : await descargar();
const { grupos, etiquetas } = clasificar(datos);

const salida = {
  generado: new Date().toISOString().slice(0, 10),
  caja: CAJA,
  ancho: ANCHO,
  alto: ALTO,
  osm: `https://www.openstreetmap.org/#map=14/${((CAJA.sur + CAJA.norte) / 2).toFixed(4)}/${((CAJA.oeste + CAJA.este) / 2).toFixed(4)}`,
  etiquetas,
  rutas: Object.fromEntries(Object.entries(grupos).map(([k, tramos]) => [k, aRuta(tramos)])),
};

await mkdir(new URL('../src/data/', import.meta.url), { recursive: true });
await writeFile(new URL('../src/data/mapa.json', import.meta.url), JSON.stringify(salida, null, 2) + '\n');
for (const [k, tramos] of Object.entries(grupos)) console.log(`${k}: ${tramos.length} tramos`);
console.log(`etiquetas: ${etiquetas.map((e) => e.nombre).join(', ')}`);
console.log(`src/data/mapa.json (${ANCHO}×${ALTO})`);
