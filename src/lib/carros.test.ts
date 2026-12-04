import { describe, expect, it } from 'vitest';
import { CLAVE, cargarCarros, guardarCarros, mesRevision, normalizar } from './carros';
import { formatearFecha, formatearHora, nombreMes } from './estado';

const memoria = () => {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    datos,
  };
};

describe('Mis carros', () => {
  it('guarda y recupera la lista', () => {
    const m = memoria();
    guardarCarros([{ id: 'a', nombre: 'Corolla', digito: 3 }, { id: 'b', nombre: 'Hilux', digito: 8 }], m);
    expect(cargarCarros(m)).toEqual([
      { id: 'a', nombre: 'Corolla', digito: 3 },
      { id: 'b', nombre: 'Hilux', digito: 8 },
    ]);
  });

  it('solo guarda id, nombre y dígito, nunca otros datos', () => {
    const m = memoria();
    guardarCarros([{ id: 'a', nombre: 'Corolla', digito: 3, placa: 'ABC123' } as never], m);
    expect(m.datos.get(CLAVE)).toBe('[{"id":"a","nombre":"Corolla","digito":3}]');
  });

  it('descarta entradas dañadas y recorta nombres', () => {
    expect(
      normalizar([
        { id: 'a', nombre: '  Corolla  ', digito: 3 },
        { id: 'b', nombre: 'X', digito: 10 },
        { id: 'c', nombre: 'Y', digito: '4' },
        { nombre: 'Sin id', digito: 1 },
        null,
        { id: 'd', nombre: '', digito: 0 },
        { id: 'e', nombre: 'x'.repeat(50), digito: 5 },
      ]),
    ).toEqual([
      { id: 'a', nombre: 'Corolla', digito: 3 },
      { id: 'd', nombre: 'Carro 0', digito: 0 },
      { id: 'e', nombre: 'x'.repeat(30), digito: 5 },
    ]);
  });

  it('devuelve una lista vacía si localStorage tiene basura', () => {
    const m = memoria();
    m.setItem(CLAVE, '{no es json');
    expect(cargarCarros(m)).toEqual([]);
    m.setItem(CLAVE, '{"a":1}');
    expect(cargarCarros(m)).toEqual([]);
  });
});

describe('revisión técnica', () => {
  it.each([
    [1, 'enero'],
    [3, 'marzo'],
    [9, 'setiembre'],
    [0, 'octubre'],
  ])('dígito %i → %s', (digito, mes) => {
    expect(nombreMes(mesRevision(digito))).toBe(mes);
  });

  it('el mes anterior a enero es diciembre', () => {
    expect(nombreMes(mesRevision(1) - 1)).toBe('diciembre');
  });
});

describe('formatos', () => {
  it.each([
    ['06:00', '6:00 a.m.'],
    ['19:00', '7:00 p.m.'],
    ['12:30', '12:30 p.m.'],
    ['00:15', '12:15 a.m.'],
  ])('%s → %s', (h, texto) => expect(formatearHora(h)).toBe(texto));

  it('escribe la fecha en español', () => {
    expect(formatearFecha('2026-12-03')).toBe('3 de diciembre de 2026');
  });
});
