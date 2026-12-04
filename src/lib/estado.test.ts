import { describe, expect, it } from 'vitest';
import calendarioReal from '../../calendario.json';
import {
  type Calendario,
  diaSemanaDe,
  estadoCarro,
  estadoDigito,
  formatearDuracion,
  momentoCR,
  restriccionDelDia,
  sumarDias,
} from './estado';

const cal = calendarioReal as Calendario;

/** Instante a partir de una hora local de Costa Rica (UTC−6). */
const cr = (fechaHora: string) => new Date(`${fechaHora}:00-06:00`);

// Lunes 4 de enero de 2027: día hábil sin suspensión. Restringe 1 y 2.
const LUNES = '2027-01-04';

describe('hora de Costa Rica', () => {
  it('convierte UTC a la fecha y hora de Costa Rica', () => {
    // 5 ene 00:30 UTC = 4 ene 18:30 en Costa Rica.
    expect(momentoCR(new Date('2027-01-05T00:30:00Z'))).toEqual({
      fecha: '2027-01-04',
      diaSemana: 1,
      minutos: 18 * 60 + 30,
    });
  });

  it('usa la fecha de Costa Rica y no la de UTC', () => {
    // Ya es martes en UTC, pero en Costa Rica sigue siendo lunes 6:30 p.m.
    expect(estadoDigito(1, new Date('2027-01-05T00:30:00Z'), cal)).toEqual({
      tipo: 'no-circula',
      fase: 'durante',
      minutosRestantes: 30,
    });
  });

  it('calcula el día de la semana de una fecha', () => {
    expect(diaSemanaDe('2027-01-04')).toBe(1);
    expect(diaSemanaDe('2027-01-09')).toBe(6);
    expect(diaSemanaDe('2027-01-10')).toBe(7);
  });

  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2027-02-28', 1)).toBe('2027-03-01');
  });
});

describe('horario de 6:00 a 19:00', () => {
  it('a las 5:59 a.m. todavía no empieza', () => {
    expect(estadoDigito(1, cr(`${LUNES}T05:59`), cal)).toEqual({
      tipo: 'no-circula',
      fase: 'antes',
      minutosRestantes: 1,
    });
  });

  it('a las 6:00 a.m. ya aplica', () => {
    expect(estadoDigito(2, cr(`${LUNES}T06:00`), cal)).toEqual({
      tipo: 'no-circula',
      fase: 'durante',
      minutosRestantes: 13 * 60,
    });
  });

  it('a las 4:45 p.m. termina en 2 h 15 min', () => {
    const estado = estadoDigito(1, cr(`${LUNES}T16:45`), cal);
    expect(estado).toMatchObject({ tipo: 'no-circula', fase: 'durante', minutosRestantes: 135 });
    if (estado.tipo === 'no-circula') expect(formatearDuracion(estado.minutosRestantes)).toBe('2 h 15 min');
  });

  it('a las 6:59 p.m. falta 1 minuto', () => {
    expect(estadoDigito(1, cr(`${LUNES}T18:59`), cal)).toMatchObject({ minutosRestantes: 1 });
  });

  it('a las 7:00 p.m. ya puede circular', () => {
    expect(estadoDigito(1, cr(`${LUNES}T19:00`), cal)).toEqual({
      tipo: 'sin-restriccion',
      motivo: 'fuera-de-horario',
      probable: false,
    });
  });

  it('los dígitos que no tocan ese día pueden circular', () => {
    for (const d of [0, 3, 4, 5, 6, 7, 8, 9]) {
      expect(estadoDigito(d, cr(`${LUNES}T10:00`), cal)).toEqual({ tipo: 'puede-circular' });
    }
  });
});

describe('rotación por día', () => {
  const semana: [string, number[]][] = [
    ['2027-01-04', [1, 2]],
    ['2027-01-05', [3, 4]],
    ['2027-01-06', [5, 6]],
    ['2027-01-07', [7, 8]],
    ['2027-01-08', [9, 0]],
  ];
  it.each(semana)('%s restringe %j', (fecha, digitos) => {
    expect(restriccionDelDia(fecha, cal)).toEqual({ hay: true, digitos });
    for (const d of digitos) {
      expect(estadoDigito(d, cr(`${fecha}T12:00`), cal).tipo).toBe('no-circula');
    }
  });
});

describe('fines de semana', () => {
  it.each(['2027-01-09', '2027-01-10'])('%s no hay restricción para ningún dígito', (fecha) => {
    for (let d = 0; d <= 9; d++) {
      expect(estadoDigito(d, cr(`${fecha}T12:00`), cal)).toEqual({
        tipo: 'sin-restriccion',
        motivo: 'fin-de-semana',
        suspension: undefined,
        probable: false,
      });
    }
  });
});

describe('feriados y suspensiones', () => {
  it('Jueves Santo es feriado confirmado', () => {
    expect(estadoDigito(7, cr('2027-03-25T09:00'), cal)).toMatchObject({
      tipo: 'sin-restriccion',
      motivo: 'suspension',
      suspension: { motivo: 'Semana Santa' },
      probable: false,
    });
  });

  it('el fin de año sin anuncio del MOPT se marca como probable', () => {
    expect(estadoDigito(1, cr('2026-12-21T09:00'), cal)).toMatchObject({
      tipo: 'sin-restriccion',
      motivo: 'suspension',
      probable: true,
    });
  });

  it('incluye el primer y el último día del período', () => {
    expect(restriccionDelDia('2026-12-21', cal).hay).toBe(false);
    expect(restriccionDelDia('2027-01-01', cal).hay).toBe(false);
  });

  it('el día hábil antes y después del período sí tiene restricción', () => {
    expect(restriccionDelDia('2026-12-18', cal).hay).toBe(true);
    expect(restriccionDelDia('2027-01-04', cal).hay).toBe(true);
  });

  it('un feriado de un día solo cubre ese día', () => {
    expect(restriccionDelDia('2027-09-15', cal)).toMatchObject({ hay: false, motivo: 'suspension' });
    expect(restriccionDelDia('2027-09-14', cal).hay).toBe(true);
    expect(restriccionDelDia('2027-09-16', cal).hay).toBe(true);
  });
});

describe('formatearDuracion', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [135, '2 h 15 min'],
    [780, '13 h'],
  ])('%i → %s', (min, texto) => {
    expect(formatearDuracion(min)).toBe(texto);
  });
});

describe('vehículos eléctricos', () => {
  it('no tienen restricción en el día de su placa', () => {
    expect(estadoCarro({ digito: 1, electrico: true }, cr(`${LUNES}T10:00`), cal)).toEqual({
      tipo: 'sin-restriccion',
      motivo: 'electrico',
      probable: false,
    });
  });

  it('los demás carros siguen la regla normal', () => {
    expect(estadoCarro({ digito: 1, electrico: false }, cr(`${LUNES}T10:00`), cal).tipo).toBe('no-circula');
    expect(estadoCarro({ digito: 1 }, cr(`${LUNES}T10:00`), cal).tipo).toBe('no-circula');
  });
});

it('rechaza dígitos inválidos', () => {
  expect(() => estadoDigito(10, cr(`${LUNES}T10:00`), cal)).toThrow(RangeError);
  expect(() => estadoDigito(-1, cr(`${LUNES}T10:00`), cal)).toThrow(RangeError);
});

// Protege el archivo que se edita a mano unas 4 o 5 veces al año.
describe('calendario.json', () => {
  const fechaValida = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f) && sumarDias(f, 0) === f;

  it('la rotación cubre los dígitos 0–9 una sola vez, de lunes a viernes', () => {
    expect(Object.keys(cal.rotacion).sort()).toEqual(['1', '2', '3', '4', '5']);
    expect(Object.values(cal.rotacion).flat().sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('el horario es de 06:00 a 19:00 en Costa Rica', () => {
    expect(cal.horario).toEqual({ inicio: '06:00', fin: '19:00', zona: 'America/Costa_Rica' });
  });

  it('cada suspensión tiene fechas válidas, en orden y con motivo', () => {
    for (const s of cal.sinRestriccion) {
      expect(fechaValida(s.desde), s.desde).toBe(true);
      expect(fechaValida(s.hasta), s.hasta).toBe(true);
      expect(s.desde <= s.hasta, `${s.desde} > ${s.hasta}`).toBe(true);
      expect(s.motivo.length).toBeGreaterThan(0);
      expect(typeof s.confirmado).toBe('boolean');
    }
  });

  it('las suspensiones no se traslapan', () => {
    const orden = [...cal.sinRestriccion].sort((a, b) => a.desde.localeCompare(b.desde));
    for (let i = 1; i < orden.length; i++) {
      expect(orden[i - 1].hasta < orden[i].desde, `${orden[i - 1].motivo} / ${orden[i].motivo}`).toBe(true);
    }
  });
});
