import { describe, expect, it } from 'vitest';
import { presentar } from './EstadoHoy';

describe('textos del estado', () => {
  it('puede circular', () => {
    expect(presentar({ tipo: 'puede-circular' }, 3)).toMatchObject({
      titulo: 'Puede circular',
      detalle: 'Hoy no hay restricción para placas terminadas en 3.',
      fondo: 'bg-celeste',
    });
  });

  it('no circula, con el tiempo restante', () => {
    expect(presentar({ tipo: 'no-circula', fase: 'durante', minutosRestantes: 135 }, 1)).toMatchObject({
      titulo: 'No circula hoy',
      detalle: 'La restricción termina en 2 h 15 min, a las 7:00 p.m.',
      fondo: 'bg-naranja',
    });
  });

  it('después de las 7:00 p.m. ya puede circular', () => {
    expect(
      presentar({ tipo: 'sin-restriccion', motivo: 'fuera-de-horario', probable: false }, 1).detalle,
    ).toBe('Ya puede circular. La restricción terminó a las 7:00 p.m.');
  });

  it('un vehículo eléctrico no tiene restricción', () => {
    expect(presentar({ tipo: 'sin-restriccion', motivo: 'electrico', probable: false }, 5)).toMatchObject({
      titulo: 'Sin restricción',
      detalle: 'Los vehículos eléctricos no tienen restricción ningún día.',
      fondo: 'bg-amarillo',
    });
  });

  it('una suspensión sin confirmar lleva la nota de probable', () => {
    const p = presentar(
      {
        tipo: 'sin-restriccion',
        motivo: 'suspension',
        probable: true,
        suspension: { desde: '2026-12-21', hasta: '2027-01-01', motivo: 'Fin de año', confirmado: false },
      },
      1,
    );
    expect(p).toMatchObject({
      titulo: 'Sin restricción',
      detalle: 'Hoy no hay restricción: Fin de año.',
      nota: 'Probable, pendiente de anuncio oficial.',
      fondo: 'bg-amarillo',
    });
  });
});
