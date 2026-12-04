/**
 * Imagen para compartir (1200 × 630 px) de cada página, generada al compilar
 * con Satori (HTML → SVG) y resvg (SVG → PNG), con Poppins.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { PAGINAS, type ClavePagina } from '../../lib/paginas';

const require = createRequire(import.meta.url);
const fuente = (peso: number) =>
  readFile(require.resolve(`@fontsource/poppins/files/poppins-latin-${peso}-normal.woff`));

export const getStaticPaths: GetStaticPaths = () =>
  Object.keys(PAGINAS).map((clave) => ({ params: { clave } }));

type Nodo = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Nodo => ({
  type,
  props: { style, children },
});

const MARINO = '#0F2A4A';
const CELESTE = '#6DA6EC';
const NARANJA = '#EDAD6D';
const AMARILLO = '#EDCF6D';

function etiqueta(texto: string, fondo: string) {
  return el(
    'div',
    { background: fondo, color: MARINO, borderRadius: 8, padding: '10px 20px', fontSize: 26, fontWeight: 700 },
    texto,
  );
}

export const GET: APIRoute = async ({ params }) => {
  const pagina = PAGINAS[params.clave as ClavePagina];
  if (!pagina) return new Response('No existe', { status: 404 });

  const arbol = el(
    'div',
    {
      // Satori suma el padding al tamaño: 1056 + 2 × 72 = 1200 y 486 + 2 × 72 = 630.
      width: 1200 - 2 * 72,
      height: 630 - 2 * 72,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 72,
      background: MARINO,
      color: 'white',
      fontFamily: 'Poppins',
    },
    [
      el('div', { display: 'flex', alignItems: 'center', gap: 20 }, [
        el(
          'div',
          {
            width: 64,
            height: 64,
            borderRadius: 14,
            background: CELESTE,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
          // Símbolo provisional de "no circula" mientras se define el logo.
          el(
            'div',
            {
              width: 38,
              height: 38,
              borderRadius: 19,
              border: `5px solid ${MARINO}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            },
            el('div', { width: 30, height: 5, background: MARINO, transform: 'rotate(45deg)' }),
          ),
        ),
        el('div', { fontSize: 40, fontWeight: 700 }, 'La Restricción'),
      ]),
      el('div', { fontSize: 76, fontWeight: 700, lineHeight: 1.15, maxWidth: 1000 }, pagina.titular),
      el('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        el('div', { display: 'flex', gap: 14 }, [
          etiqueta('Puede circular', CELESTE),
          etiqueta('No circula hoy', NARANJA),
          etiqueta('Sin restricción', AMARILLO),
        ]),
        el('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: 24 }, [
          el('div', { fontWeight: 700 }, 'larestriccion.com'),
          el('div', { display: 'flex', alignItems: 'center', gap: 8, color: '#B4B2A9' }, [
            el('div', {}, 'Made with'),
            // Corazón dibujado: Satori no tiene fuente de emojis.
            {
              type: 'svg',
              props: {
                width: 24,
                height: 24,
                viewBox: '0 0 24 24',
                children: {
                  type: 'path',
                  props: {
                    fill: '#E5484D',
                    d: 'M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3.1 4.5 6.8 4.5c2.1 0 3.5 1.1 5.2 3 1.7-1.9 3.1-3 5.2-3 3.7 0 5.9 3.8 4.4 7.2C19.5 16.4 12 21 12 21z',
                  },
                },
              },
            },
            el('div', {}, 'by Bernethe'),
          ]),
        ]),
      ]),
    ],
  );

  const svg = await satori(arbol as never, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Poppins', data: await fuente(400), weight: 400, style: 'normal' },
      { name: 'Poppins', data: await fuente(700), weight: 700, style: 'normal' },
    ],
  });
  const png = new Resvg(svg).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
