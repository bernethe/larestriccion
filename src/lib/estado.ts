/**
 * Lógica de la restricción vehicular de San José.
 *
 * Todo se calcula con la hora de Costa Rica (America/Costa_Rica, UTC−6 sin
 * horario de verano), sin importar la zona horaria del navegador o del
 * servidor de GitHub Actions. Solo usa sintaxis de TypeScript que Node puede
 * ejecutar directamente, para reutilizarla en la tarea de avisos.
 */

export interface Suspension {
  desde: string; // YYYY-MM-DD, incluido
  hasta: string; // YYYY-MM-DD, incluido
  motivo: string;
  confirmado: boolean;
}

export interface Calendario {
  actualizado: string;
  fuente: string;
  horario: { inicio: string; fin: string; zona: string };
  /** Clave: día de la semana (1 = lunes … 5 = viernes). */
  rotacion: Record<string, number[]>;
  sinRestriccion: Suspension[];
}

/** Fecha y hora en Costa Rica. */
export interface MomentoCR {
  /** YYYY-MM-DD */
  fecha: string;
  /** 1 = lunes … 7 = domingo */
  diaSemana: number;
  /** Minutos desde la medianoche (0–1439). */
  minutos: number;
}

export type MotivoSinRestriccion = 'fin-de-semana' | 'suspension' | 'fuera-de-horario' | 'electrico';

export type Estado =
  | { tipo: 'puede-circular' }
  | {
      tipo: 'no-circula';
      /** 'antes': todavía no son las 6:00 a.m.; 'durante': la restricción está activa. */
      fase: 'antes' | 'durante';
      /** Minutos para que empiece (fase 'antes') o termine (fase 'durante'). */
      minutosRestantes: number;
    }
  | {
      tipo: 'sin-restriccion';
      motivo: MotivoSinRestriccion;
      /** Solo cuando motivo es 'suspension'. */
      suspension?: Suspension;
      /** true si la suspensión no está confirmada: "Probable, pendiente de anuncio oficial". */
      probable: boolean;
    };

const ZONA = 'America/Costa_Rica';
const DIAS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

const formato = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Convierte un instante a fecha, día y minutos en Costa Rica. */
export function momentoCR(instante: Date): MomentoCR {
  const p: Record<string, string> = {};
  for (const { type, value } of formato.formatToParts(instante)) p[type] = value;
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    diaSemana: DIAS[p.weekday],
    minutos: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** "06:00" → 360 */
export function aMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Día de la semana (1 = lunes … 7 = domingo) de una fecha YYYY-MM-DD. */
export function diaSemanaDe(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return dia === 0 ? 7 : dia;
}

/** Suma días a una fecha YYYY-MM-DD. */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** La suspensión que cubre la fecha, si hay alguna. */
export function suspensionEn(fecha: string, cal: Calendario): Suspension | undefined {
  // Las fechas YYYY-MM-DD se comparan bien como texto.
  return cal.sinRestriccion.find((s) => s.desde <= fecha && fecha <= s.hasta);
}

export type Dia =
  | { hay: true; digitos: number[] }
  | { hay: false; motivo: 'fin-de-semana' | 'suspension'; suspension?: Suspension };

/** Qué dígitos están restringidos en una fecha. Lo usa también la tarea de avisos. */
export function restriccionDelDia(fecha: string, cal: Calendario): Dia {
  const dia = diaSemanaDe(fecha);
  if (dia > 5) return { hay: false, motivo: 'fin-de-semana' };
  const suspension = suspensionEn(fecha, cal);
  if (suspension) return { hay: false, motivo: 'suspension', suspension };
  return { hay: true, digitos: cal.rotacion[String(dia)] ?? [] };
}

/** Estado de un carro según el último dígito de su placa. */
export function estadoDigito(digito: number, instante: Date, cal: Calendario): Estado {
  if (!Number.isInteger(digito) || digito < 0 || digito > 9) {
    throw new RangeError(`Dígito inválido: ${digito}`);
  }
  const ahora = momentoCR(instante);
  const dia = restriccionDelDia(ahora.fecha, cal);

  if (!dia.hay) {
    return {
      tipo: 'sin-restriccion',
      motivo: dia.motivo,
      suspension: dia.suspension,
      probable: dia.suspension ? !dia.suspension.confirmado : false,
    };
  }
  if (!dia.digitos.includes(digito)) return { tipo: 'puede-circular' };

  const inicio = aMinutos(cal.horario.inicio);
  const fin = aMinutos(cal.horario.fin);
  if (ahora.minutos < inicio) {
    return { tipo: 'no-circula', fase: 'antes', minutosRestantes: inicio - ahora.minutos };
  }
  if (ahora.minutos < fin) {
    return { tipo: 'no-circula', fase: 'durante', minutosRestantes: fin - ahora.minutos };
  }
  return { tipo: 'sin-restriccion', motivo: 'fuera-de-horario', probable: false };
}

/** 135 → "2 h 15 min"; 45 → "45 min"; 120 → "2 h". */
export function formatearDuracion(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** Estado de un carro: los eléctricos no tienen restricción ningún día. */
export function estadoCarro(
  carro: { digito: number; electrico?: boolean },
  instante: Date,
  cal: Calendario,
): Estado {
  if (carro.electrico) return { tipo: 'sin-restriccion', motivo: 'electrico', probable: false };
  return estadoDigito(carro.digito, instante, cal);
}

/** "19:00" → "7:00 p.m."; "06:00" → "6:00 a.m."; "12:30" → "12:30 p.m." */
export function formatearHora(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const sufijo = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "2026-12-03" → "3 de diciembre de 2026" */
export function formatearFecha(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Nombre del mes en español de Costa Rica (1 = enero). */
export function nombreMes(mes: number): string {
  return MESES[(((mes - 1) % 12) + 12) % 12];
}
