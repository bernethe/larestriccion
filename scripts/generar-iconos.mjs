#!/usr/bin/env node
/**
 * Íconos de la PWA y favicon. Símbolo provisional mientras se define el logo
 * de La Restricción: el cuadrado redondeado celeste del ícono Bernethe con un
 * símbolo de "no circula" azul marino en lugar de la B.
 *
 * Uso: npm run iconos
 */
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const CELESTE = '#6DA6EC';
const MARINO = '#0F2A4A';

/** Símbolo centrado en un lienzo de 64 × 64. `escala` lo achica para la zona segura. */
const simbolo = (escala = 1) => `
  <g transform="translate(32 32) scale(${escala}) translate(-32 -32)"
     fill="none" stroke="${MARINO}" stroke-width="6" stroke-linecap="round">
    <circle cx="32" cy="32" r="18" />
    <path d="M19.3 19.3 44.7 44.7" />
  </g>`;

// Favicon e ícono normal: cuadrado con esquinas de 14 (como el ícono Bernethe).
const icono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${CELESTE}" />${simbolo()}
</svg>`;

// Maskable y Apple: fondo a sangre; el sistema recorta la forma.
const aSangre = (escala) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${CELESTE}" />${simbolo(escala)}
</svg>`;

const png = (svg, lado, archivo) =>
  sharp(Buffer.from(svg), { density: 72 * (lado / 64) * 2 }).resize(lado, lado).png().toFile(archivo);

await writeFile('public/favicon.svg', icono + '\n');
await png(icono, 32, 'public/iconos/favicon-32.png');
await png(icono, 192, 'public/iconos/icono-192.png');
await png(icono, 512, 'public/iconos/icono-512.png');
await png(aSangre(0.75), 512, 'public/iconos/icono-maskable-512.png');
await png(aSangre(0.85), 180, 'public/iconos/apple-touch-icon.png');
console.log('Íconos generados en public/ y public/iconos/');
