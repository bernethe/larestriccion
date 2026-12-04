/**
 * Registro de páginas: título, descripción y texto de la imagen para
 * compartir. Lo usan el Layout, la navegación y el generador de imágenes.
 */
export interface Pagina {
  ruta: string;
  /** Texto corto para el menú. */
  menu: string;
  /** <title> y og:title. */
  titulo: string;
  /** meta description (unos 150 caracteres). */
  descripcion: string;
  /** Titular de la imagen para compartir. */
  titular: string;
}

export const PAGINAS = {
  inicio: {
    ruta: '/',
    menu: 'Hoy',
    titulo: 'La Restricción — Restricción vehicular en San José',
    descripcion:
      'Consulte si su carro puede circular hoy en San José: placas restringidas por día, horario de 6:00 a.m. a 7:00 p.m. y feriados sin restricción.',
    titular: '¿Puede circular hoy en San José?',
  },
  mapa: {
    ruta: '/mapa/',
    menu: 'Mapa',
    titulo: 'Mapa de la restricción vehicular en San José | La Restricción',
    descripcion:
      'Mapa de la zona de restricción vehicular en San José: dentro del anillo de Circunvalación y el centro, de lunes a viernes de 6:00 a.m. a 7:00 p.m.',
    titular: 'Mapa de la zona de restricción',
  },
  feriados: {
    ruta: '/feriados/',
    menu: 'Feriados',
    titulo: 'Feriados y días sin restricción vehicular 2026–2027 | La Restricción',
    descripcion:
      'Calendario de feriados y suspensiones de la restricción vehicular en San José: fin de año, Semana Santa, vacaciones de medio año y más.',
    titular: 'Días sin restricción en 2026 y 2027',
  },
  excepciones: {
    ruta: '/excepciones/',
    menu: 'Excepciones',
    titulo: 'Excepciones a la restricción vehicular en San José | La Restricción',
    descripcion:
      'Quiénes no tienen restricción vehicular en San José: emergencias, transporte público, motocicletas, personas con discapacidad y el permiso para dos carros.',
    titular: 'Quiénes no tienen restricción',
  },
  multa: {
    ruta: '/multa/',
    menu: 'Multa',
    titulo: 'Multa por restricción vehicular en San José | La Restricción',
    descripcion:
      'Cuánto es la multa por circular con restricción en San José, los puntos en la licencia y cómo evitarla.',
    titular: 'Multa por restricción vehicular',
  },
  revisionTecnica: {
    ruta: '/revision-tecnica/',
    menu: 'Revisión técnica',
    titulo: 'Revisión técnica (Dekra) por número de placa | La Restricción',
    descripcion:
      'En qué mes le toca la revisión técnica vehicular según el último dígito de su placa, y dónde sacar cita en Dekra.',
    titular: 'Mes de revisión técnica por placa',
  },
  preguntas: {
    ruta: '/preguntas/',
    menu: 'Preguntas',
    titulo: 'Preguntas frecuentes sobre la restricción vehicular | La Restricción',
    descripcion:
      'Respuestas sobre la restricción vehicular en San José: horario, días, feriados, motocicletas, Circunvalación Norte y multa.',
    titular: 'Preguntas frecuentes',
  },
  acerca: {
    ruta: '/acerca/',
    menu: 'Acerca',
    titulo: 'Acerca de La Restricción',
    descripcion: 'Quién hace La Restricción, de dónde salen los datos y cómo se mantienen al día.',
    titular: 'Acerca de La Restricción',
  },
  privacidad: {
    ruta: '/privacidad/',
    menu: 'Privacidad',
    titulo: 'Privacidad | La Restricción',
    descripcion:
      'Qué datos usa La Restricción: sus carros se guardan solo en su navegador, y cómo se usan los avisos y la analítica.',
    titular: 'Privacidad',
  },
} satisfies Record<string, Pagina>;

export type ClavePagina = keyof typeof PAGINAS;

/** Enlaces del menú principal, en orden. */
export const MENU: ClavePagina[] = ['inicio', 'mapa', 'feriados', 'excepciones', 'multa', 'revisionTecnica', 'preguntas'];
/** Enlaces del pie. */
export const PIE: ClavePagina[] = ['acerca', 'privacidad'];

/** Ruta de la imagen para compartir de una página. */
export const rutaImagen = (clave: ClavePagina) => `/og/${clave}.png`;
