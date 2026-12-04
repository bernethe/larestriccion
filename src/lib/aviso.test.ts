import { describe, expect, it } from 'vitest';
import calendario from '../../calendario.json';
import type { Calendario } from './estado';
import { armarAviso, etiquetasPara } from './aviso';

const cal = calendario as Calendario;

describe('aviso de la noche anterior', () => {
  it('avisa a los dígitos restringidos del día', () => {
    expect(armarAviso('2027-01-07', cal)).toEqual({
      fecha: '2027-01-07',
      digitos: [7, 8],
      titulo: 'Mañana no circulan placas terminadas en 7 y 8',
      mensaje: 'El jueves, de 6:00 a.m. a 7:00 p.m., dentro de Circunvalación.',
      filtros: [
        { field: 'tag', key: 'digito_7', relation: 'exists' },
        { operator: 'OR' },
        { field: 'tag', key: 'digito_8', relation: 'exists' },
      ],
    });
  });

  it('no avisa los fines de semana', () => {
    expect(armarAviso('2027-01-09', cal)).toBeNull();
    expect(armarAviso('2027-01-10', cal)).toBeNull();
  });

  it('no avisa en feriados ni suspensiones, confirmadas o probables', () => {
    expect(armarAviso('2027-09-15', cal)).toBeNull();
    expect(armarAviso('2026-12-21', cal)).toBeNull();
  });

  it('avisa el primer día hábil después de una suspensión', () => {
    expect(armarAviso('2027-01-04', cal)?.digitos).toEqual([1, 2]);
  });
});

describe('etiquetas de OneSignal', () => {
  it('agrega las de sus carros y quita las demás', () => {
    const { agregar, quitar } = etiquetasPara([3, 8, 3]);
    expect(agregar).toEqual({ digito_3: '1', digito_8: '1' });
    expect(quitar).toHaveLength(8);
    expect(quitar).not.toContain('digito_3');
  });

  it('sin carros, quita todas', () => {
    expect(etiquetasPara([]).quitar).toHaveLength(10);
  });
});
