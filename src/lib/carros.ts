/**
 * "Mis carros": se guardan solo en este navegador (localStorage) y solo con
 * el último dígito de la placa, nunca la placa completa.
 */

export interface Carro {
  id: string;
  nombre: string;
  digito: number;
  /** Los vehículos eléctricos no tienen restricción (Ley 9518). */
  electrico: boolean;
}

export const CLAVE = 'carros';
export const LARGO_NOMBRE = 30;

const esDigito = (d: unknown): d is number =>
  typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 9;

/** Limpia lo leído de localStorage: descarta entradas dañadas o con datos de más. */
export function normalizar(datos: unknown): Carro[] {
  if (!Array.isArray(datos)) return [];
  const carros: Carro[] = [];
  for (const c of datos) {
    if (!c || typeof c !== 'object') continue;
    const { id, nombre, digito, electrico } = c as Record<string, unknown>;
    if (typeof id !== 'string' || !id || !esDigito(digito)) continue;
    const limpio = typeof nombre === 'string' ? nombre.trim().slice(0, LARGO_NOMBRE) : '';
    carros.push({ id, nombre: limpio || `Carro ${digito}`, digito, electrico: electrico === true });
  }
  return carros;
}

export function cargarCarros(almacen: Pick<Storage, 'getItem'> = localStorage): Carro[] {
  try {
    return normalizar(JSON.parse(almacen.getItem(CLAVE) ?? '[]'));
  } catch {
    return [];
  }
}

export function guardarCarros(carros: Carro[], almacen: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    almacen.setItem(CLAVE, JSON.stringify(normalizar(carros)));
  } catch {
    // Modo privado o almacenamiento lleno: la lista vive solo en esta visita.
  }
}

export function nuevoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Mes de la revisión técnica (Dekra) según el último dígito: 1 = enero …
 * 9 = setiembre y 0 = octubre. Se puede adelantar un mes.
 * Pendiente: confirmar la tabla completa en dekra.cr.
 */
export function mesRevision(digito: number): number {
  return digito === 0 ? 10 : digito;
}

/** Dígitos de los carros que sí tienen restricción (sin los eléctricos). */
export function digitosRestringibles(carros: Carro[]): number[] {
  return [...new Set(carros.filter((c) => !c.electrico).map((c) => c.digito))];
}

export const URL_DEKRA = 'https://www.dekra.cr';
