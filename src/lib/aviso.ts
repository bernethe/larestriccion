/**
 * Arma el aviso de la noche anterior. Lo usa la tarea diaria de GitHub
 * Actions (scripts/aviso-diario.ts), que lo ejecuta Node directamente.
 */
import { type Calendario, diaSemanaDe, formatearHora, restriccionDelDia } from './estado.ts';

/** Etiqueta de OneSignal para un dígito: 7 → "digito_7". */
export const etiqueta = (digito: number) => `digito_${digito}`;

type Filtro = { field: 'tag'; key: string; relation: 'exists' } | { operator: 'OR' };

export interface Aviso {
  fecha: string;
  digitos: number[];
  titulo: string;
  mensaje: string;
  /** Filtros de OneSignal: suscriptores con la etiqueta de alguno de los dígitos. */
  filtros: Filtro[];
}

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** El aviso para la fecha indicada (YYYY-MM-DD), o null si ese día no hay restricción. */
export function armarAviso(fecha: string, cal: Calendario): Aviso | null {
  const dia = restriccionDelDia(fecha, cal);
  if (!dia.hay || dia.digitos.length === 0) return null;

  const filtros: Filtro[] = [];
  dia.digitos.forEach((d, i) => {
    if (i > 0) filtros.push({ operator: 'OR' });
    filtros.push({ field: 'tag', key: etiqueta(d), relation: 'exists' });
  });

  return {
    fecha,
    digitos: dia.digitos,
    titulo: `Mañana no circulan placas terminadas en ${dia.digitos.join(' y ')}`,
    mensaje: `El ${DIAS[diaSemanaDe(fecha) - 1]}, de ${formatearHora(cal.horario.inicio)} a ${formatearHora(cal.horario.fin)}, dentro de Circunvalación.`,
    filtros,
  };
}

/** Qué etiquetas agregar y cuáles quitar para que coincidan con los dígitos de los carros. */
export function etiquetasPara(digitos: number[]): { agregar: Record<string, string>; quitar: string[] } {
  const propios = new Set(digitos);
  const agregar: Record<string, string> = {};
  const quitar: string[] = [];
  for (let d = 0; d <= 9; d++) {
    if (propios.has(d)) agregar[etiqueta(d)] = '1';
    else quitar.push(etiqueta(d));
  }
  return { agregar, quitar };
}
