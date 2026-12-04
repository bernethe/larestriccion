import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import calendarioJson from '../../calendario.json';
import {
  type Calendario,
  type Estado,
  estadoCarro,
  formatearDuracion,
  formatearFecha,
  formatearHora,
  nombreMes,
} from '../lib/estado';
import {
  type Carro,
  LARGO_NOMBRE,
  URL_DEKRA,
  cargarCarros,
  guardarCarros,
  digitosRestringibles,
  mesRevision,
  nuevoId,
} from '../lib/carros';
import {
  Ban,
  Bell,
  BellOff,
  CalendarCheck,
  CircleCheck,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { registrarEvento } from '../lib/analitica';
import {
  activarAvisos,
  avisosActivos,
  avisosDisponibles,
  desactivarAvisos,
  sincronizarDigitos,
} from '../lib/avisos';

const cal = calendarioJson as Calendario;
const INICIO = formatearHora(cal.horario.inicio);
const FIN = formatearHora(cal.horario.fin);

const btnPrincipal =
  'inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-medium bg-marino text-white hover:bg-celeste hover:text-marino dark:bg-celeste dark:text-marino dark:hover:bg-white';
const btnSecundario =
  'inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-medium border border-linea hover:bg-celeste-20 dark:hover:bg-noche-2';
const btnTexto =
  'inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-sm font-medium underline decoration-celeste decoration-2 underline-offset-4 hover:bg-celeste-20 dark:hover:bg-noche-2';

/** La hora actual, refrescada cada 30 s y al volver a la pestaña. */
function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const actualizar = () => setAhora(new Date());
    const intervalo = setInterval(actualizar, 30_000);
    const alVolver = () => document.visibilityState === 'visible' && actualizar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, []);
  return ahora;
}

// ── Íconos (Lucide): línea de 2 px, puntas redondeadas ──────────────────────

const grande = { className: 'size-9 shrink-0', strokeWidth: 2, 'aria-hidden': true } as const;
const chico = { className: 'size-4 shrink-0', strokeWidth: 2, 'aria-hidden': true } as const;

// ── Estado ───────────────────────────────────────────────────────────────────

interface Presentacion {
  titulo: string;
  detalle: string;
  fondo: string;
  icono: ReactNode;
  nota?: string;
}

export function presentar(estado: Estado, digito: number): Presentacion {
  switch (estado.tipo) {
    case 'puede-circular':
      return {
        titulo: 'Puede circular',
        detalle: `Hoy no hay restricción para placas terminadas en ${digito}.`,
        fondo: 'bg-celeste',
        icono: <CircleCheck {...grande} />,
      };
    case 'no-circula':
      return {
        titulo: 'No circula hoy',
        detalle:
          estado.fase === 'antes'
            ? `La restricción empieza a las ${INICIO}, en ${formatearDuracion(estado.minutosRestantes)}, y termina a las ${FIN}`
            : `La restricción termina en ${formatearDuracion(estado.minutosRestantes)}, a las ${FIN}`,
        fondo: 'bg-naranja',
        icono: <Ban {...grande} />,
      };
    case 'sin-restriccion': {
      const base = { titulo: 'Sin restricción', fondo: 'bg-amarillo', icono: <CalendarCheck {...grande} /> };
      if (estado.motivo === 'fin-de-semana') {
        return { ...base, detalle: 'Los fines de semana no hay restricción.' };
      }
      if (estado.motivo === 'electrico') {
        return { ...base, detalle: 'Los vehículos eléctricos no tienen restricción ningún día.' };
      }
      if (estado.motivo === 'fuera-de-horario') {
        return { ...base, detalle: `Ya puede circular. La restricción terminó a las ${FIN}` };
      }
      return {
        ...base,
        detalle: `Hoy no hay restricción: ${estado.suspension?.motivo ?? 'suspensión'}.`,
        nota: estado.probable ? 'Probable, pendiente de anuncio oficial.' : undefined,
      };
    }
  }
}

function BloqueEstado({ digito, electrico = false, ahora }: { digito: number; electrico?: boolean; ahora: Date }) {
  const p = presentar(estadoCarro({ digito, electrico }, ahora, cal), digito);
  return (
    <div className={`${p.fondo} text-marino rounded-md p-4 flex gap-3 items-start`}>
      {p.icono}
      <div>
        <p className="text-2xl font-bold leading-tight">{p.titulo}</p>
        <p className="mt-1">{p.detalle}</p>
        {p.nota && <p className="mt-2 text-sm font-semibold">{p.nota}</p>}
      </div>
    </div>
  );
}

function Dekra({ digito }: { digito: number }) {
  const mes = mesRevision(digito);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
      <p className="text-sm">
        <span className="font-semibold">Revisión técnica:</span> {nombreMes(mes)}.{' '}
        <span className="text-gris dark:text-linea">Puede adelantarla a {nombreMes(mes - 1)}.</span>
      </p>
      <a
        href={URL_DEKRA}
        target="_blank"
        rel="noopener"
        className={btnSecundario + ' text-sm py-1.5'}
        onClick={() => registrarEvento('clic_dekra', { origen: 'inicio' })}
      >
        Sacar cita<span className="sr-only"> en Dekra (se abre en una pestaña nueva)</span>
        <ExternalLink {...chico} />
      </a>
    </div>
  );
}

// ── Formularios ──────────────────────────────────────────────────────────────

function SelectorDigito({
  valor,
  onCambio,
  leyenda,
}: {
  valor: number | null;
  onCambio: (d: number) => void;
  leyenda: string;
}) {
  const nombre = useId();
  return (
    <fieldset>
      <legend className="font-medium mb-2">{leyenda}</legend>
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
          <label
            key={d}
            className="cursor-pointer rounded-sm border border-linea py-2.5 text-center text-lg font-semibold
              hover:bg-celeste-20 dark:hover:bg-noche-2
              has-[input:checked]:border-marino has-[input:checked]:bg-marino has-[input:checked]:text-white
              dark:has-[input:checked]:border-celeste dark:has-[input:checked]:bg-celeste dark:has-[input:checked]:text-marino
              has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2
              has-[input:focus-visible]:outline-marino dark:has-[input:focus-visible]:outline-white"
          >
            <input
              type="radio"
              name={nombre}
              value={d}
              checked={valor === d}
              onChange={() => onCambio(d)}
              className="sr-only"
            />
            {d}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FormCarro({
  inicial,
  onGuardar,
  onCancelar,
}: {
  inicial: { nombre: string; digito: number | null; electrico: boolean };
  onGuardar: (nombre: string, digito: number, electrico: boolean) => void;
  onCancelar: () => void;
}) {
  const idNombre = useId();
  const idElectrico = useId();
  const [electrico, setElectrico] = useState(inicial.electrico);
  const [nombre, setNombre] = useState(inicial.nombre);
  const [digito, setDigito] = useState<number | null>(inicial.digito);
  const [error, setError] = useState('');

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (digito === null) {
      setError('Elija el último dígito de la placa.');
      return;
    }
    onGuardar(nombre.trim() || `Carro ${digito}`, digito, electrico);
  };

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div>
        <label htmlFor={idNombre} className="block font-medium mb-1">
          Nombre del carro
        </label>
        <input
          id={idNombre}
          value={nombre}
          maxLength={LARGO_NOMBRE}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Por ejemplo: Corolla"
          autoComplete="off"
          className="w-full rounded-sm border border-linea bg-white px-3 py-2.5 text-marino placeholder:text-gris"
        />
      </div>
      <SelectorDigito
        leyenda="Último dígito de la placa"
        valor={digito}
        onCambio={(d) => {
          setDigito(d);
          setError('');
        }}
      />
      <div className="flex items-start gap-3">
        <input
          id={idElectrico}
          type="checkbox"
          checked={electrico}
          onChange={(e) => setElectrico(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-marino dark:accent-celeste"
        />
        <label htmlFor={idElectrico}>
          <span className="font-medium">Vehículo eléctrico</span>
          <span className="block text-sm text-gris dark:text-linea">
            Los vehículos eléctricos no tienen restricción (Ley 9518).
          </span>
        </label>
      </div>
      {error && (
        <p role="alert" className="font-medium">
          {error}
        </p>
      )}
      <p className="text-sm text-gris dark:text-linea">
        Se guarda solo en este navegador. Solo le pedimos el último dígito, nunca la placa completa.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrincipal}>
          Guardar
        </button>
        <button type="button" className={btnSecundario} onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

// ── Avisos (solo si OneSignal está configurado) ──────────────────────────────

function Avisos({ digitos }: { digitos: number[] }) {
  const [activos, setActivos] = useState(avisosActivos);
  const [estado, setEstado] = useState<'listo' | 'trabajando' | 'sin-permiso' | 'error'>('listo');

  const cambiar = async () => {
    setEstado('trabajando');
    try {
      if (activos) {
        await desactivarAvisos();
        setActivos(false);
        setEstado('listo');
      } else {
        const ok = await activarAvisos(digitos);
        setActivos(ok);
        setEstado(ok ? 'listo' : 'sin-permiso');
      }
    } catch {
      setEstado('error');
    }
  };

  return (
    <section className={tarjeta + ' space-y-3'} aria-labelledby="titulo-avisos">
      <h2 id="titulo-avisos" className="text-lg font-semibold">
        Avisos la noche anterior
      </h2>
      <p>
        {activos
          ? 'Le avisaremos la noche antes de cada día en que alguno de sus carros no circula.'
          : 'Reciba un aviso la noche antes de cada día en que alguno de sus carros no circula.'}
      </p>
      {estado === 'sin-permiso' && (
        <p role="alert" className="font-medium">
          Su navegador no dio permiso para los avisos. Puede cambiarlo en la configuración del sitio.
        </p>
      )}
      {estado === 'error' && (
        <p role="alert" className="font-medium">
          No pudimos cambiar los avisos. Revise su conexión e intente de nuevo.
        </p>
      )}
      <button
        type="button"
        className={activos ? btnSecundario : btnPrincipal}
        onClick={cambiar}
        disabled={estado === 'trabajando'}
      >
        {activos ? <BellOff {...chico} /> : <Bell {...chico} />}
        {estado === 'trabajando' ? 'Un momento…' : activos ? 'Desactivar avisos' : 'Activar avisos'}
      </button>
    </section>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────

const tarjeta = 'rounded-md border border-linea bg-white p-4 sm:p-5 dark:border-transparent dark:bg-noche-2';

type Edicion = { tipo: 'nuevo'; digito: number | null } | { tipo: 'editar'; id: string } | null;

export default function EstadoHoy() {
  const ahora = useAhora();
  const [carros, setCarros] = useState<Carro[]>(() => cargarCarros());
  const [digitoLibre, setDigitoLibre] = useState<number | null>(null);
  const [edicion, setEdicion] = useState<Edicion>(null);

  const actualizar = (nuevos: Carro[]) => {
    setCarros(nuevos);
    guardarCarros(nuevos);
    sincronizarDigitos(digitosRestringibles(nuevos)).catch(() => {});
  };

  const agregar = (nombre: string, digito: number, electrico: boolean) => {
    actualizar([...carros, { id: nuevoId(), nombre, digito, electrico }]);
    registrarEvento('carro_guardado');
    setEdicion(null);
  };

  const editar = (id: string, nombre: string, digito: number, electrico: boolean) => {
    actualizar(carros.map((c) => (c.id === id ? { ...c, nombre, digito, electrico } : c)));
    setEdicion(null);
  };

  const borrar = (carro: Carro) => {
    if (window.confirm(`¿Borrar ${carro.nombre} de su lista?`)) {
      actualizar(carros.filter((c) => c.id !== carro.id));
    }
  };

  return (
    <div className="space-y-4">
      {carros.length === 0 && edicion?.tipo !== 'nuevo' && (
        <section className={tarjeta + ' space-y-4'} aria-label="Consultar por dígito">
          <SelectorDigito
            leyenda="Elija el último dígito de su placa"
            valor={digitoLibre}
            onCambio={setDigitoLibre}
          />
          {digitoLibre !== null && (
            <>
              <BloqueEstado digito={digitoLibre} ahora={ahora} />
              <Dekra digito={digitoLibre} />
              <button
                type="button"
                className={btnPrincipal}
                onClick={() => setEdicion({ tipo: 'nuevo', digito: digitoLibre })}
              >
                <Plus {...chico} />
                Guardar este carro
              </button>
            </>
          )}
        </section>
      )}

      {carros.length > 0 && (
        <section aria-labelledby="titulo-mis-carros" className="space-y-4">
          <h2 id="titulo-mis-carros" className="text-xl font-semibold">
            Mis carros
          </h2>
          <ul className="space-y-4">
            {carros.map((carro) => (
              <li key={carro.id} className={tarjeta}>
                {edicion?.tipo === 'editar' && edicion.id === carro.id ? (
                  <FormCarro
                    inicial={carro}
                    onGuardar={(n, d, e) => editar(carro.id, n, d, e)}
                    onCancelar={() => setEdicion(null)}
                  />
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-lg font-semibold">
                        {carro.nombre} · {carro.digito}
                        {carro.electrico && (
                          <span className="ml-2 inline-flex items-center gap-1 align-middle rounded-sm bg-celeste-20 px-2 py-0.5 text-xs font-medium text-marino">
                            <Zap className="size-3.5" strokeWidth={2} aria-hidden="true" />
                            Eléctrico
                          </span>
                        )}
                      </h3>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className={btnTexto}
                          onClick={() => setEdicion({ tipo: 'editar', id: carro.id })}
                        >
                          <Pencil {...chico} />
                          Editar<span className="sr-only"> {carro.nombre}</span>
                        </button>
                        <button type="button" className={btnTexto} onClick={() => borrar(carro)}>
                          <Trash2 {...chico} />
                          Borrar<span className="sr-only"> {carro.nombre}</span>
                        </button>
                      </div>
                    </div>
                    <BloqueEstado digito={carro.digito} electrico={carro.electrico} ahora={ahora} />
                    <Dekra digito={carro.digito} />
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {edicion?.tipo === 'nuevo' ? (
        <section className={tarjeta} aria-labelledby="titulo-nuevo-carro">
          <h2 id="titulo-nuevo-carro" className="text-xl font-semibold mb-4">
            Agregar carro
          </h2>
          <FormCarro
            inicial={{ nombre: '', digito: edicion.digito, electrico: false }}
            onGuardar={agregar}
            onCancelar={() => setEdicion(null)}
          />
        </section>
      ) : (
        carros.length > 0 && (
          <button
            type="button"
            className={btnSecundario}
            onClick={() => setEdicion({ tipo: 'nuevo', digito: null })}
          >
            <Plus {...chico} />
            Agregar carro
          </button>
        )
      )}

      {digitosRestringibles(carros).length > 0 && avisosDisponibles() && (
        <Avisos digitos={digitosRestringibles(carros)} />
      )}

      <p className="text-sm text-gris dark:text-linea">
        Última verificación: {formatearFecha(cal.actualizado)}.{' '}
        <a target="_blank" rel="noopener" href={cal.fuente} className="underline decoration-celeste decoration-2 underline-offset-4">
          Fuente oficial: MOPT
        </a>
      </p>
    </div>
  );
}
