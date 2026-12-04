# La Restricción

[larestriccion.com](https://larestriccion.com) le dice en un segundo si su carro puede circular hoy en San José. Un producto de [Bernethe](https://bernethe.com).

Sitio estático hecho con [Astro](https://astro.build), React y Tailwind CSS, publicado en GitHub Pages.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # pruebas
npm run build    # compila en dist/
npm run preview  # sirve dist/ (con service worker)
```

## Mantenimiento

- **Fechas sin restricción:** edite `calendario.json` (es la única fuente de fechas) y actualice `actualizado`. Las pruebas revisan que el archivo esté bien.
- **Mapa:** `npm run mapa` lo regenera desde OpenStreetMap.
- **Íconos:** `npm run iconos`.

## Publicación

Cada push a `master` corre las pruebas, compila y publica en GitHub Pages (`.github/workflows/deploy.yml`). En **Settings → Pages**, el origen debe ser **GitHub Actions**.

Variables opcionales del repositorio (**Settings → Secrets and variables → Actions**):

| Nombre | Tipo | Para qué |
| --- | --- | --- |
| `GA_MEASUREMENT_ID` | Variable | Google Analytics 4 (`G-…`). Sin ella, no se carga Analytics. |
| `ONESIGNAL_APP_ID` | Variable | Activa los avisos de la noche anterior. |
| `ONESIGNAL_API_KEY` | Secreto | Clave de la API de OneSignal para la tarea `aviso-diario`. |

Datos del mapa © colaboradores de OpenStreetMap (ODbL).
