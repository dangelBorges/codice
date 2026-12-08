# Códice Sync — despliegue del servidor (10 minutos, gratis)

El servidor de sincronización es un **Cloudflare Worker** con **KV**.
El plan gratuito de Cloudflare sobra con creces (100.000 peticiones/día;
Códice hará unas pocas al día por jugador).

## Pasos

1. Crea una cuenta gratuita en <https://dash.cloudflare.com>.

2. Instala Wrangler en cualquier PC con internet:

   ```bash
   npm install -g wrangler
   wrangler login
   ```

3. Dentro de esta carpeta (`workers/`):

   ```bash
   wrangler kv namespace create SYNC_KV
   ```

   Te devolverá algo como `id = "abc123…"`. Ponlo en `wrangler.toml`
   sustituyendo `PON_AQUI_EL_ID_DE_TU_NAMESPACE`.

4. Despliega:

   ```bash
   wrangler deploy
   ```

   Te dará la URL pública, por ejemplo:
   `https://codice-sync.TU-CUENTA.workers.dev`

5. Di a Códice dónde está el servidor — **cualquiera** de estas dos vías:

   - Permanente (recomendada): edita `src/lib/appMeta.ts` y pon la URL en
     `SYNC_API_URLS`, luego recompila (`npm run build` + electron-builder).
   - En caliente (sin recompilar): en la app, abre la consola de
     desarrollo y ejecuta
     `localStorage.setItem('codice-sync-url', 'https://codice-sync.TU-CUENTA.workers.dev')`
     y reinicia.

## Cómo se usa (jugador)

1. Perfil → «Sincronización y respaldo» → **Crear mi código**.
2. Anota el código `XXXX-XXXX-XXXX` (es la única llave: quien lo tenga
   puede leer y escribir el progreso — trátalo como una contraseña).
3. A partir de ahí, Códice sincroniza solo al abrirse con internet.
4. En otra PC: «Ya tengo un código» → escribirlo → «Sincronizar ahora».

## Qué se guarda

Solo el progreso del juego (XP, lecciones, racha, logros, nombre e
insignia elegidos). No se guarda nada más: ni IP, ni correo, ni datos
del equipo. Puedes borrar cualquier clave con:

```bash
wrangler kv key delete --binding=SYNC_KV "sync:XXXX-XXXX-XXXX"
```

## Coste

Con el plan gratuito: 0 USD. La app fusiona los datos de forma monótona
(unión de lecciones y logros, máximo de XP), así que dos PCs nunca se
pisan el progreso.
