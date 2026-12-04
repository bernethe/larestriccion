#!/usr/bin/env node
/**
 * Tarea diaria: si mañana hay restricción, envía el aviso por OneSignal solo
 * a quienes tienen guardados los dígitos restringidos.
 *
 * Uso:
 *   node scripts/aviso-diario.ts            # envía (necesita las credenciales)
 *   node scripts/aviso-diario.ts --prueba   # muestra el aviso sin enviarlo
 *   node scripts/aviso-diario.ts --prueba --fecha 2027-01-07
 *
 * Variables: ONESIGNAL_APP_ID (variable del repositorio) y ONESIGNAL_API_KEY
 * (secreto del repositorio). Sin ellas, no envía nada y termina sin error.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { armarAviso } from '../src/lib/aviso.ts';
import { type Calendario, momentoCR, sumarDias } from '../src/lib/estado.ts';

/** UUID estable a partir de un texto (formato v5, con SHA-256). */
function uuidDeTexto(texto: string): string {
  const h = createHash('sha256').update(texto).digest('hex');
  const variante = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variante}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const args = process.argv.slice(2);
const prueba = args.includes('--prueba');
const iFecha = args.indexOf('--fecha');
const manana = iFecha >= 0 ? args[iFecha + 1] : sumarDias(momentoCR(new Date()).fecha, 1);

const cal: Calendario = JSON.parse(await readFile(new URL('../calendario.json', import.meta.url), 'utf8'));
const aviso = armarAviso(manana, cal);

if (!aviso) {
  console.log(`${manana}: no hay restricción. No se envía nada.`);
  process.exit(0);
}

console.log(`${manana}: ${aviso.titulo}. ${aviso.mensaje}`);
if (prueba) {
  console.log(JSON.stringify(aviso.filtros));
  process.exit(0);
}

const appId = process.env.ONESIGNAL_APP_ID;
const clave = process.env.ONESIGNAL_API_KEY;
if (!appId || !clave) {
  console.log('Avisos desactivados: faltan ONESIGNAL_APP_ID u ONESIGNAL_API_KEY.');
  process.exit(0);
}

const respuesta = await fetch('https://api.onesignal.com/notifications', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Key ${clave}` },
  body: JSON.stringify({
    app_id: appId,
    target_channel: 'push',
    filters: aviso.filtros,
    headings: { en: aviso.titulo, es: aviso.titulo },
    contents: { en: aviso.mensaje, es: aviso.mensaje },
    url: 'https://larestriccion.com/?origen=aviso',
    // Misma clave para la misma fecha: si la tarea se repite, OneSignal no envía dos veces.
    idempotency_key: uuidDeTexto(`larestriccion-aviso-${aviso.fecha}`),
  }),
});

const cuerpo = await respuesta.text();
if (!respuesta.ok) {
  console.error(`OneSignal respondió ${respuesta.status}: ${cuerpo}`);
  process.exit(1);
}
console.log(`Enviado: ${cuerpo}`);
