/** Key events de Google Analytics 4. Si Analytics no está cargado, no hace nada. */
export type Evento =
  | 'carro_guardado'
  | 'notificaciones_activadas'
  | 'pwa_instalada'
  | 'clic_dekra'
  | 'clic_bernethe'
  | 'clic_donacion';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function registrarEvento(evento: Evento, parametros: Record<string, unknown> = {}): void {
  if (typeof window !== 'undefined') window.gtag?.('event', evento, parametros);
}
