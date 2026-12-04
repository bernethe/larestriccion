/**
 * Integración de Astro que escribe dist/sw.js al terminar la compilación.
 *
 * - Precarga todas las páginas y archivos del sitio para que funcione sin
 *   conexión (incluido el calendario, que va dentro del JavaScript).
 * - Páginas: primero la red (para ver cambios del calendario), y si no hay
 *   conexión, la copia guardada.
 * - Archivos con hash (/_astro/…), íconos y fuentes: primero la copia guardada.
 * - La versión cambia con el contenido; al publicar, se borra la caché vieja.
 * - Si hay App ID de OneSignal, carga su worker dentro de este mismo.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXCLUIR = [/^og\//, /^\.well-known\//, /^sitemap/, /^robots\.txt$/, /^CNAME$/, /^sw\.js$/, /\.map$/, /\.woff$/];

async function listar(dir) {
  const salida = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) salida.push(...(await listar(ruta)));
    else salida.push(ruta);
  }
  return salida;
}

/** dist/mapa/index.html → /mapa/ ; dist/_astro/x.js → /_astro/x.js */
function aUrl(rel) {
  const url = '/' + rel.split(sep).join('/');
  return url.endsWith('/index.html') ? url.slice(0, -'index.html'.length) : url;
}

const plantilla = ({ version, archivos, oneSignal }) => `/* Generado por integraciones/service-worker.mjs. No editar. */
${oneSignal ? "importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');\n" : ''}
const CACHE = 'lr-${version}';
const PRECARGA = ${JSON.stringify(archivos, null, 2)};

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith('lr-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function primeroRed(peticion) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok) cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch {
    const url = new URL(peticion.url);
    const ruta = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
    return (
      (await cache.match(peticion, { ignoreSearch: true, ignoreVary: true })) ||
      (await cache.match(ruta, { ignoreVary: true })) ||
      (await cache.match('/', { ignoreVary: true }))
    );
  }
}

async function primeroCache(peticion) {
  const guardada = await caches.match(peticion, { ignoreSearch: true, ignoreVary: true });
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) (await caches.open(CACHE)).put(peticion, respuesta.clone());
  return respuesta;
}

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  evento.respondWith(request.mode === 'navigate' ? primeroRed(request) : primeroCache(request));
});
`;

export default function serviceWorker() {
  return {
    name: 'la-restriccion:service-worker',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const raiz = fileURLToPath(dir);
        const rutas = (await listar(raiz))
          .map((r) => relative(raiz, r))
          .filter((r) => !EXCLUIR.some((x) => x.test(r.split(sep).join('/'))))
          .sort();

        const hash = createHash('sha256').update(plantilla.toString());
        for (const r of rutas) hash.update(r).update(await readFile(join(raiz, r)));
        const version = hash.digest('hex').slice(0, 10);

        const oneSignal = Boolean(process.env.PUBLIC_ONESIGNAL_APP_ID);
        await writeFile(join(raiz, 'sw.js'), plantilla({ version, archivos: rutas.map(aUrl), oneSignal }));
        logger.info(`sw.js ${version}: ${rutas.length} archivos${oneSignal ? ', con OneSignal' : ''}`);
      },
    },
  };
}
