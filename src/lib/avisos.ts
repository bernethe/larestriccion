/**
 * Avisos de la noche anterior con OneSignal (web push).
 *
 * Están apagados mientras no exista PUBLIC_ONESIGNAL_APP_ID al compilar: en ese
 * caso no se muestra el botón ni se carga ningún script de OneSignal.
 */
import { registrarEvento } from './analitica';
import { etiquetasPara } from './aviso';

const APP_ID = import.meta.env.PUBLIC_ONESIGNAL_APP_ID as string | undefined;
const SDK = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
const CLAVE = 'avisos';

/** Lo mínimo del SDK v16 que usamos. */
interface OneSignalSDK {
  init(opciones: Record<string, unknown>): Promise<void>;
  Notifications: { requestPermission(): Promise<void>; permission: boolean };
  User: {
    addTags(tags: Record<string, string>): void;
    removeTags(keys: string[]): void;
    PushSubscription: { optedIn?: boolean; optIn(): Promise<void>; optOut(): Promise<void> };
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: ((os: OneSignalSDK) => void)[];
  }
}

/** true si los avisos están configurados y el navegador los soporta. */
export function avisosDisponibles(): boolean {
  return (
    Boolean(APP_ID) &&
    import.meta.env.PROD &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator
  );
}

export function avisosActivos(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

let cargando: Promise<OneSignalSDK> | null = null;

function oneSignal(): Promise<OneSignalSDK> {
  cargando ??= new Promise((resolver, rechazar) => {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (os) => {
      try {
        await os.init({
          appId: APP_ID,
          // Comparte el service worker del sitio (sw.js importa el de OneSignal).
          serviceWorkerPath: 'sw.js',
          serviceWorkerParam: { scope: '/' },
        });
        resolver(os);
      } catch (e) {
        rechazar(e);
      }
    });
    const script = document.createElement('script');
    script.src = SDK;
    script.defer = true;
    script.onerror = () => rechazar(new Error('No se pudo cargar OneSignal'));
    document.head.append(script);
  });
  return cargando;
}

/** Deja en OneSignal solo las etiquetas de los dígitos de sus carros. */
export async function sincronizarDigitos(digitos: number[]): Promise<void> {
  if (!avisosDisponibles() || !avisosActivos()) return;
  const os = await oneSignal();
  const { agregar, quitar } = etiquetasPara(digitos);
  os.User.removeTags(quitar);
  if (Object.keys(agregar).length) os.User.addTags(agregar);
}

/** Pide permiso y activa los avisos. Devuelve false si la persona no dio permiso. */
export async function activarAvisos(digitos: number[]): Promise<boolean> {
  const os = await oneSignal();
  await os.Notifications.requestPermission();
  if (!os.Notifications.permission) return false;
  await os.User.PushSubscription.optIn();
  localStorage.setItem(CLAVE, '1');
  await sincronizarDigitos(digitos);
  registrarEvento('notificaciones_activadas');
  return true;
}

export async function desactivarAvisos(): Promise<void> {
  const os = await oneSignal();
  os.User.removeTags(etiquetasPara([]).quitar);
  await os.User.PushSubscription.optOut();
  localStorage.removeItem(CLAVE);
}
