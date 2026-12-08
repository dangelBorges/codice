# AGENTS.md — Códice

Guía para agentes de IA que trabajen en este repositorio. Asume que el lector no conoce el proyecto.

## 1. Descripción del proyecto

**Códice** es una plataforma RPG de aprendizaje de programación (Python), **100 % offline**, pensada para un solo estudiante (currículo de primer semestre de Ingeniería Informática). Se distribuye como aplicación de escritorio para Windows (Electron, exe portable) y también funciona como PWA instalable.

- Narrativa actual: **«Proyecto Génesis»** — la IA **NEX** (con la memoria dañada) guía al estudiante; cada misión completada desbloquea fragmentos de historia en «Archivos de NEX».
- Versión actual: **0.19.2** (ver sección «Versionado»: la versión vive en varios sitios a la vez).
- **Idioma del proyecto: español.** Toda la interfaz, los comentarios del código, la documentación y los identificadores de contenido están en español. Escribe comentarios y textos nuevos en español, coherentes con el estilo existente (voz narrativa de NEX, tono cercano).

## 2. Estructura del repositorio

```
├── electron/main.cjs       Proceso principal de Electron (CommonJS)
├── src/                    Código fuente React/TypeScript
├── public/                 Estáticos: pyodide/, fonts/, icons/, content/
├── scripts/                gen-content-pack.mjs (prebuild)
├── supabase/               Migraciones SQL: esquema multi-estudiante + RPC de sync
├── build/icon.png          Recurso de empaquetado
├── package.json            Scripts y configuración de electron-builder
├── propuesta-visual/       Propuesta de identidad visual en HTML/CSS estático
│   │                       (referencia de diseño, no forma parte de la app)
│   └── capturas/           Capturas de referencia del diseño (mapa, taller, HUD)
└── Codice-*-win-x64.exe    Último exe portable publicado (copia local; se distribuye
                            como asset del GitHub Release, no por git)
```

El proyecto vive directamente en la raíz del repositorio (antes estaba anidado en `app/`).

### Dentro de `src/`

| Ruta | Contenido |
|---|---|
| `App.tsx` | Componente raíz: navegación por vistas (sin router real), efectos de actualización/sincronización/logros |
| `content/` | **El currículo son datos, no código** (`types.ts`). `mundo1.ts` (~3000 líneas) define el mundo completo; `registry.ts` es la fuente única en runtime; `validate.ts` valida packs descargados; `archivosNex.ts` la historia desbloqueable |
| `components/` | Vistas principales: `WorldMap`, `LessonView`, `TerminalView`, `TallerView`, `ArchivosView`, `ParentPanel` (panel del mentor), `Onboarding`, `ProfilePanel`, `TopBar` |
| `components/hud/` | Efectos visuales del HUD: partículas, fondo animado, voz de NEX, cinemática de jefe, chip de actualización… |
| `components/taller/` | Taller libre (no puntúa): conversor numérico, constructor de flujogramas, editor de ecuaciones, guías visuales |
| `components/ui/` | Componentes shadcn/ui (estilo *new-york*, iconos lucide). No editar a mano salvo necesidad; se regeneran con la CLI de shadcn |
| `lib/` | Lógica de apoyo: `pyodideRunner.ts` + `pyodide.worker.js` (Python en Web Worker), `monacoSetup.ts`, `sound.ts` (Howler), `achievements.ts`, `syncProtocol.ts`, `backupCode.ts` (respaldo QR gzip+base64url), `appMeta.ts` (versión y URLs), `devFlags.ts` |
| `store/` | Estado global con **zustand + persist** (localStorage): `progress.ts` (XP, racha, lecciones), `profile.ts` (nombre, avatar, logros), `sync.ts` (vinculación y sincronización), `update.ts` (descarga de packs de contenido) |
| `theme/genesis.css` | Tema «Proyecto Génesis»: HUD de ciencia ficción con CSS puro. Paleta funcional (cada color tiene un propósito, ver comentarios en el archivo) |
| `assets/` | Audio (`.ogg`) e ilustraciones de zonas (`.webp`) |

## 3. Pila tecnológica

- **React 19 + TypeScript (estricto) + Vite 7**, ESM (`"type": "module"`). Alias de rutas `@/` → `src/`.
- **Electron 41** para escritorio. El proceso principal (`electron/main.cjs`, CommonJS) sirve `dist/` por HTTP local en el **puerto fijo 43110**: el progreso (localStorage) se asocia al origen y un puerto estable lo conserva entre sesiones. `contextIsolation: true`, `nodeIntegration: false`; los enlaces externos se abren en el navegador del sistema.
- **Pyodide** (runtime Python WASM, vendorizado en `public/pyodide/`) corre en un Web Worker con cola de ejecuciones, streaming de salida y **timeout de 12 s** que reinicia el worker ante bucles infinitos (`lib/pyodideRunner.ts`).
- **Monaco Editor** para escribir código; **xterm.js** para el REPL de la Terminal.
- **Tailwind CSS v3 + shadcn/ui** (Radix UI), `motion` (animaciones), `sonner` (toasts), `howler` (sonido), `@tsparticles` (partículas), `zustand` (estado), `qrcode` (respaldos QR), `vite-plugin-pwa` (Workbox precachea TODO, incluido el runtime de Python, con límite de 16 MB por archivo).

## 4. Comandos

Node 20 recomendado (ver `info.md`). El gestor de paquetes es **pnpm** (fijado en el campo `packageManager` de `package.json`; los scripts de build de dependencias —electron, esbuild— se aprueban en `pnpm-workspace.yaml` → `allowBuilds`).

```bash
pnpm install           # instalar dependencias
pnpm dev               # servidor de desarrollo Vite (puerto 3000)
pnpm build             # prebuild (genera pack de contenido) + tsc -b + vite build → dist/
pnpm lint              # ESLint (flat config: js + typescript-eslint + react-hooks + react-refresh)
pnpm preview           # previsualizar el build
pnpm electron:dev      # lanzar Electron contra el último dist/ (requiere pnpm build antes)
pnpm dist:win          # pnpm build + electron-builder → exe portable Windows en release/
```

El hook `prebuild` ejecuta `scripts/gen-content-pack.mjs`: compila `src/content/mundo1.ts` con esbuild y escribe `public/content/pack.json` + `manifest.json` (con `CONTENT_VERSION` y la versión de la app). Esos archivos se copian a `dist/content/` y pueden publicarse en un hosting estático para actualizar el contenido sin reinstalar el exe.

## 5. Pruebas y verificación

**No hay suite de tests automatizados.** La verificación estándar es:

1. `pnpm build` — `tsc -b` en modo estricto (`noUnusedLocals`, `noUnusedParameters`, etc.) debe pasar sin errores.
2. `pnpm lint` — sin errores.
3. Prueba manual en `pnpm dev` y/o `pnpm electron:dev`: recorrer la vista afectada, ejecutar código Python real en una lección de tipo `code` (la salida se compara normalizada contra `expectedOutput`) y comprobar que el progreso persiste tras recargar.

No crees archivos de test ni scaffolding de pruebas: el proyecto no los tiene y no se piden por defecto.

## 6. Convenciones de código

- **Contenido como datos**: para añadir o cambiar lecciones se edita `src/content/mundo1.ts` respetando el modelo de `src/content/types.ts` (`World → Zone → Mission → Lesson → Block[]/Exercise[]`). Tipos de ejercicio: `quiz`, `code` (salida exacta esperada, con `stdin` opcional para `input()`) e `input` (respuestas aceptadas normalizadas). Incrementa `CONTENT_VERSION` al cambiar el contenido para que los clientes descarguen el pack nuevo.
- **Estado**: siempre zustand con `persist`; las claves de localStorage llevan prefijo `codice-` (`codice-progress`, `codice-profile`, `codice-sync`, `codice-content-pack`, `codice-update-url`, `codice-sync-url`, `codice-sync-key`, `codice-diag`, `codice-nofx`…).
- **Configuración en caliente**: la sincronización (Supabase) y las actualizaciones (contenido y aviso de versión) vienen configuradas de fábrica en `lib/appMeta.ts` (`SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY`, públicas por diseño; `APP_UPDATE_URL` + `CONTENT_UPDATE_URLS` apuntando a Vercel) y se pueden sobrescribir sin recompilar vía localStorage.
- **Offline primero**: nada puede depender de red para funcionar. Todo recurso nuevo debe quedar precacheado por el PWA (extensiones cubiertas en `vite.config.ts` → `globPatterns`).
- **Fusiones monótonas**: cualquier dato sincronizable sigue el protocolo de `lib/syncProtocol.ts` (unión de lecciones/logros, máximo de XP/racha, timestamps para nombre/avatar) para que dos PCs nunca se pisen el progreso.
- Comentarios en español, estilo sobrio, explicando el *porqué* (ver los existentes). TypeScript estricto; respeta las reglas de `tsconfig.app.json` (`erasableSyntaxOnly`, `verbatimModuleSyntax`…).
- Bandera de diagnóstico `?nofx=1` (o panel Mentor): desactiva todos los efectos visuales para depurar el temblor de scroll en WebViews de Android (`lib/devFlags.ts`).

## 7. Versionado y despliegue

Al publicar una versión hay que mantener **tres sitios sincronizados**:

1. `package.json` → `version` (de ahí salen el nombre del exe y el manifiesto de contenido).
2. `src/lib/appMeta.ts` → `APP_VERSION` (la usa la app para comparar con el `version.json` remoto).
3. `public/version.json` → `{ version, downloadUrl, notes }`; se despliega con la web y la app lo consulta en `APP_UPDATE_URL` para avisar de nuevas versiones. `downloadUrl` apunta al exe del GitHub Release correspondiente.

Despliegue:

- **Web (PWA + contenido + version.json)**: push a `main` → Vercel despliega producción en `https://codice-ten.vercel.app` (los push a `dev` generan previews con protección SSO). Sin pasos manuales.
- **App de escritorio**: `pnpm dist:win` genera `Codice-<versión>-win-x64.exe` portable (electron-builder, salida en `release/`). El exe se copia a la raíz del repo y se sube como asset del GitHub Release `vX.Y.Z` (al que apunta `downloadUrl`).
- **Contenido**: `dist/content/` se despliega con la web; `CONTENT_UPDATE_URLS` ya apunta al `manifest.json` de Vercel y la app aplica el pack nuevo al reiniciar (si está corrupto se descarta y vuelve al contenido integrado, `content/validate.ts`).
- **Sincronización en la nube**: Supabase (proyecto `codice`, plan Free). El esquema vive en `supabase/migrations/` y se aplica pegándolo en el SQL Editor del dashboard (el MCP de Supabase está ligado a otra cuenta). La URL y la publishable key van embebidas en `lib/appMeta.ts`; overrides en caliente con `codice-sync-url` / `codice-sync-key`.

## 8. Flujo de trabajo con git

- **`dev` es la rama de desarrollo**: todo el trabajo se hace y se commitea aquí. Nunca se trabaja directamente sobre `main`.
- **`main` es exclusivamente producción**: solo recibe merges desde `dev` al publicar una versión (con las tres versiones sincronizadas, ver sección 7).
- Después de cada `git push origin main`, volver inmediatamente a `dev` (`git checkout dev`) para seguir desarrollando ahí.

## 9. Seguridad y privacidad

- Todo el dato del estudiante vive en localStorage del equipo; la única vía de salida es la sincronización opt-in y los códigos de respaldo/QR.
- El **código de operador** (`XXXX-XXXX-XXXX`) es la única llave de sincronización: quien lo tenga puede leer y escribir el progreso. Tratarlo como contraseña; nunca registrarlo ni subirlo a ningún sitio.
- El servidor de sync (Supabase) solo guarda el progreso del juego (sin IP, correo ni datos del equipo). Las tablas están cerradas con RLS: el único acceso son las RPC `sync_pull`/`sync_push`, que validan el formato del código y limitan el cuerpo a 200 KB (`supabase/migrations/0001_init.sql`).
- La publishable key de Supabase **no es un secreto**: es pública por diseño y va embebida en la app. Lo que jamás debe entrar al repo ni al chat: la `service_role` key ni la contraseña de la base de datos.
- El servidor HTTP interno de Electron solo sirve archivos bajo `dist/` (guarda contra *path traversal*) y escucha únicamente en `127.0.0.1`.
- No hay telemetría ni cuentas. No introducir secretos en el repo: la única credencial embebida es la publishable key (pública por diseño, ver arriba).
