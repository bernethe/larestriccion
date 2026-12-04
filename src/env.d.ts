interface ImportMetaEnv {
  /** App ID de OneSignal. Sin él, los avisos quedan apagados. */
  readonly PUBLIC_ONESIGNAL_APP_ID?: string;
  /** ID de medición de Google Analytics 4 (G-…). Sin él, no se carga Analytics. */
  readonly PUBLIC_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
