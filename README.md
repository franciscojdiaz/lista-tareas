# ✅ Lista de Tareas — Next.js + MongoDB

**Repositorio en GitHub:** <https://github.com/franciscojdiaz/lista-tareas>

## 🎯 Objetivo del proyecto

Construir el clásico **CRUD de tareas** como primera toma de contacto con el stack Next.js + MongoDB. Es el proyecto base sobre el que se apoyan los demás: si entiendes este, entiendes el patrón que repiten todos.

Con este proyecto el alumno aprende:

- Qué es el **App Router** de Next.js y cómo se organizan las páginas.
- Cómo crear un **API REST** con API Routes (`app/api/...`).
- Cómo conectar con **MongoDB usando el driver nativo** (sin Mongoose ni ORM).
- Cómo un componente React cliente consume la API con `fetch`.

## 🏗️ Arquitectura

```
┌──────────────────────┐  fetch   ┌────────────────────┐        ┌─────────────────────┐  driver  ┌─────────┐
│ TaskList · TaskItem  │ ───────► │ /api/tasks         │ ─────► │ tasks-repository    │ ───────► │ MongoDB │
│ useTasks · tasks-api │          │ /api/tasks/[id]    │        │ mongodb (singleton) │          │  local  │
│ (Client Components)  │          │ http · validation  │        └─────────────────────┘          └─────────┘
└──────────────────────┘          └────────────────────┘
```

La validación (`lib/task-validation.ts`) es código puro: la usan el servidor para validar y el cliente para limitar la longitud del título.

El layout raíz envuelve la interfaz en dos proveedores de contexto: `ThemeProvider` (tema claro/oscuro) e `I18nProvider` (idioma). Los códigos de error (`lib/api-errors.ts`), los diccionarios (`lib/i18n/`) y la configuración del tema (`lib/theme.ts`) también son código compartido entre servidor y cliente. La excepción es `lib/i18n/server.ts`, que lee cookies y cabeceras y solo funciona en el servidor.

| Capa | Tecnología |
|------|------------|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Backend | API Routes de Next.js |
| Base de datos | MongoDB 7 (driver nativo `mongodb` 7) |
| Tests | Vitest 4, Testing Library, jsdom |

### Estructura de carpetas

```
app/
  page.tsx                      # Página principal
  layout.tsx                    # Layout raíz dinámico: <html lang>, clase dark, metadatos traducidos
  globals.css                   # Tailwind y variante `dark` basada en la clase de <html>
  components/TaskList.tsx       # Lista interactiva: alta, estados de carga/vacío/error
  components/TaskItem.tsx       # Una tarea: completar, edición inline, confirmar borrado
  components/useTasks.ts        # Hook con el estado de la lista y las llamadas a la API
  components/task-errors.ts     # Traduce los errores por `code` y decide si sugerir reintentar
  components/PageHeader.tsx     # Título y subtítulo traducidos
  components/PreferenceControls.tsx  # Botón sol/luna de tema y selector de idioma
  components/ThemeProvider.tsx  # Preferencia de tema (localStorage + cookie) y clase `dark`
  components/I18nProvider.tsx   # Idioma actual, diccionario y cambio de idioma
  api/tasks/route.ts            # GET (listar) + POST (crear)
  api/tasks/[id]/route.ts       # PUT (actualizar) + DELETE (borrar)
lib/
  mongodb.ts                    # Conexión singleton a MongoDB
  tasks-repository.ts           # Acceso a la colección `tasks` (solo servidor)
  task-validation.ts            # Validación pura de los cuerpos (cliente y servidor)
  http.ts                       # readJsonBody (415/413/400) y respuestas { error, code }
  api-errors.ts                 # Lista de códigos de error estables de la API
  tasks-api.ts                  # Cliente HTTP de la API para el navegador (lanza ApiError)
  theme.ts                      # Temas, cookie y script inline anti-parpadeo
  i18n/config.ts                # Idiomas soportados, cookie `locale` y resolución del idioma
  i18n/es.ts · i18n/en.ts       # Diccionarios (es.ts define el tipo Dictionary)
  i18n/index.ts                 # getDictionary y format (interpolación de {marcadores})
  i18n/server.ts                # getLocale: idioma de la petición (solo servidor)
  types.ts                      # Tipos Task, TaskDocument y entradas de la API
tests/
  unit/                         # Validación, HTTP, códigos de error, i18n y cliente de la API (sin BD)
  api/                          # Route handlers contra MongoDB real (BD de test) y errores 500 simulados
  components/                   # TaskList y PreferenceControls con Testing Library y fetch simulado
  helpers/ · setup/             # Utilidades comunes (fetch, matchMedia y next/navigation simulados)
next.config.ts                  # Cache Components y cabeceras de seguridad
vitest.config.mts               # Projects de Vitest: unit, api, components
.env.example                    # Plantilla de variables de entorno
```

## ⚙️ Funcionalidades

- **Crear** una tarea con su título (1–200 caracteres; se eliminan los espacios de los extremos).
- **Listar** todas las tareas, de la más antigua a la más reciente.
- **Marcar como completada** / pendiente con la casilla de cada tarea.
- **Editar** el título en línea: botón del lápiz, **Intro** guarda y **Escape** cancela. Si el guardado falla, sigue en modo edición para reintentar.
- **Eliminar** una tarea con **confirmación** en la propia fila («Eliminar» / «Cancelar»; **Escape** cancela).
- **Estados de la lista:**
  - Carga: esqueleto animado y aviso «Cargando tareas…» para lectores de pantalla.
  - Vacío: mensaje «Aún no hay tareas» con una indicación de qué hacer.
  - Error de carga: mensaje con el motivo y botón «Reintentar».
  - Error de una acción: alerta con qué falló y por qué, y botón «Cerrar». Solo añade «Inténtalo de nuevo.» si el error es transitorio (red, error interno o respuesta inesperada).
  - Mientras una operación está en curso, los botones muestran «Añadiendo…», «Guardando…» o «Eliminando…» y no admiten un segundo envío.
- **Accesibilidad:**
  - Todos los controles tienen nombre accesible (`<label>` o `aria-label` con el título de la tarea).
  - Errores con `role="alert"`; filas ocupadas con `aria-busy`.
  - Gestión del foco: al salir de la edición o de la confirmación vuelve al botón de origen; tras borrar pasa a la tarea vecina (o al campo «Nueva tarea»).
  - Objetivos táctiles de 44 px en móvil y modo oscuro.
- **Tema** (botón sol/luna, arriba a la derecha): alterna entre **claro** y **oscuro**. En modo claro muestra la luna y en oscuro el sol, con una transición suave (desactivada si el sistema pide reducir el movimiento). Su nombre accesible describe la acción: «Activar modo oscuro» / «Activar modo claro».
  - Mientras no se pulse, sigue en vivo el tema del sistema operativo (`prefers-color-scheme`). Al pulsarlo, guarda el tema contrario al que se ve en ese momento.
  - La elección se guarda en `localStorage` y en la cookie `theme` (un año), así que se conserva entre visitas.
  - Sin parpadeo: un script inline en `<head>` aplica la clase `dark` antes del primer pintado. Con un tema elegido, el servidor ya envía `<html class="dark">`. El icono y el nombre accesible se alternan por CSS (variante `dark:`), así que el HTML del servidor y el del cliente coinciden.
  - Se sincroniza entre pestañas (evento `storage`).
- **Idioma** (selector «Idioma»): **Español** o **English**.
  - Detección: cookie `locale` → cabecera `Accept-Language` del navegador → español por defecto.
  - El cambio es inmediato y sin recargar: se conservan el texto escrito y la lista. Se guarda en la cookie `locale` (un año) y actualiza `<html lang>`.
  - El `<title>` y la descripción de la página también se traducen.
  - Los mensajes de error de la API se muestran en el idioma elegido, incluso uno ya visible al cambiar de idioma.
  - La URL no cambia: no hay rutas `/es` ni `/en`.

## 💡 Solución

1. `lib/mongodb.ts` exporta una conexión **singleton**: en desarrollo Next.js recarga los módulos constantemente y sin este patrón se abrirían decenas de conexiones.
2. Las rutas API siguen la convención REST: la colección (`/api/tasks`) acepta `GET` y `POST`; el recurso individual (`/api/tasks/[id]`) acepta `PUT` y `DELETE`.
3. El componente `TaskList` es un **Client Component** (`'use client'`). El hook `useTasks` mantiene el estado local de las tareas y llama a la API en cada operación, actualizando la UI con la respuesta (sin recargar la lista completa).
4. Los `_id` de MongoDB son `ObjectId`: en la ruta `[id]` se valida el string de la URL y se convierte con `new ObjectId(id)` (`parseTaskId` en `lib/tasks-repository.ts`). La API devuelve el `_id` como string hexadecimal y `createdAt` en ISO 8601.
5. El layout raíz resuelve el idioma (`getLocale` en `lib/i18n/server.ts`) y lee la cookie de tema en cada petición. Con eso fija `<html lang>`, la clase `dark` y los metadatos. Los Client Components obtienen los textos con `useTranslations()`, y el botón de tema llama a `toggleTheme()` de `ThemeProvider`.
6. La API responde los errores como `{ error, code }`. El cliente (`lib/tasks-api.ts`) los convierte en `ApiError` y `app/components/task-errors.ts` los traduce por `code` al idioma de la interfaz.

## 🚀 Cómo ejecutar

### Requisitos previos

- **Node.js ≥ 20.9** (mínimo de Next.js 16). Para los tests hace falta **≥ 20.19** (lo exige Vite 8, que usa Vitest).
- **MongoDB** accesible en `mongodb://localhost:27017`. Con Docker:

  ```bash
  # Primera vez: crea el contenedor con un volumen para conservar los datos
  docker run -d --name mongo -p 27017:27017 -v mongo-data:/data/db mongo:7

  # Tras reiniciar el equipo: arranca el contenedor existente
  docker start mongo
  ```

  (No es obligatorio usar Docker: vale cualquier MongoDB accesible en ese puerto.)

### Obtener el código

```bash
git clone https://github.com/franciscojdiaz/lista-tareas.git
cd lista-tareas
```

### Variables de entorno

Copia la plantilla y ajústala si hace falta:

```bash
cp .env.example .env.local
```

```dotenv
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=lista-tareas
```

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `MONGODB_URI` | Sí | Cadena de conexión. Si falta, la API responde 500 y el servidor registra el motivo. |
| `MONGODB_DB` | No | Nombre de la base de datos. Por defecto, `lista-tareas`. |

`.env.local` está en `.gitignore`; solo se versiona `.env.example`.

### Arrancar la aplicación

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

### Scripts disponibles

| Script | Qué hace |
|--------|----------|
| `npm run dev` | Servidor de desarrollo con recarga en caliente. |
| `npm run build` | Compila la aplicación para producción. |
| `npm run start` | Sirve la versión compilada (ejecuta antes `npm run build`). |
| `npm run lint` | Analiza el código con ESLint (`eslint-config-next`). |
| `npm test` | Ejecuta todos los tests una vez (`vitest run`). |
| `npm run test:watch` | Ejecuta los tests en modo vigilancia. |

## 🧪 Tests

Los tests se organizan en tres *projects* de Vitest (`vitest.config.mts`):

| Project | Entorno | Qué prueba | ¿Necesita MongoDB? |
|---------|---------|------------|--------------------|
| `unit` | Node | Validación, `lib/http.ts`, códigos de error, i18n, cliente de la API y traducción de errores | No |
| `api` | Node | Los route handlers, invocados con `Request` reales | **Sí** |
| `components` | jsdom | `TaskList` y `PreferenceControls` con Testing Library y un `fetch` simulado en memoria | No |

En total, **275 tests** en 12 archivos (`unit` 167, `api` 51, `components` 57).

| Archivo | Qué cubre |
|---------|-----------|
| `unit/task-validation.test.ts` | Reglas de `title` y `completed`, lista blanca y `code` de cada error |
| `unit/http.test.ts` | `readJsonBody` (415, 413, 400) y forma `{ error, code }` |
| `unit/api-errors.test.ts` | Lista de códigos y `isApiErrorCode` |
| `unit/i18n.test.ts` | `Accept-Language` con pesos `q`, prioridad de la cookie, `format` y paridad de claves entre diccionarios |
| `unit/tasks-api.test.ts` | `ApiError`: código de la API, código desconocido, error de red y respuesta no JSON |
| `unit/task-errors.test.ts` | Traducción por `code` y reintento sugerido solo en errores transitorios |
| `api/tasks.test.ts` · `api/task-by-id.test.ts` | CRUD contra MongoDB: éxito, validación, 404 y códigos de error |
| `api/internal-errors.test.ts` | Caída simulada del repositorio: todas las rutas responden `500` con `INTERNAL_ERROR` |
| `components/TaskList.test.tsx` | Alta, edición, completado, borrado, estados de la lista, foco y accesibilidad |
| `components/TaskList.i18n.test.tsx` | La lista en inglés, incluidos los mensajes de error traducidos |
| `components/PreferenceControls.test.tsx` | Cambio de idioma sin recargar, cookies, `<html lang>`, botón de tema (claro/oscuro, `localStorage`, cookie, seguimiento del sistema sin preferencia) |

El project `api` usa siempre la BD **`lista-tareas-test`** (nunca la de desarrollo). Vacía la colección `tasks` antes de cada test y se niega a arrancar si `MONGODB_DB` apunta a otra BD. Por defecto conecta a `mongodb://localhost:27017`; para otro servidor, define `MONGODB_URI_TEST`. Sus archivos se ejecutan en serie porque comparten colección.

```bash
npm test                                  # todos los projects
npx vitest run --project unit             # un solo project (unit no necesita Mongo)
npx vitest run tests/unit/http.test.ts    # un solo archivo
npx vitest run -t "413"                   # tests cuyo nombre contiene el texto
```

## 🔌 API REST

Todas las respuestas son JSON salvo el `204`. Los errores tienen siempre la forma:

```json
{ "error": "<mensaje en español>", "code": "<CÓDIGO_ESTABLE>" }
```

- `error` sigue en español, sea cual sea el idioma de la interfaz. Sirve a clientes como `curl` que no usan `code`.
- `code` es un identificador fijo (lista en `lib/api-errors.ts`). La interfaz lo traduce con el diccionario del idioma activo (`errors.api` en `lib/i18n/es.ts` y `en.ts`). Si llega un código desconocido, muestra el `error` en español o, en inglés, un mensaje genérico.
- `NETWORK_ERROR` y `UNEXPECTED_RESPONSE` los genera solo el cliente (`lib/tasks-api.ts`): no hubo respuesta o no tenía la forma `{ error, code }`. La API nunca los devuelve.

Una tarea tiene esta forma:

```json
{
  "_id": "6b0f0ac765f4817282307f73",
  "title": "Comprar pan",
  "completed": false,
  "createdAt": "2026-12-01T17:58:31.226Z"
}
```

| Método | Ruta | Descripción | Éxito |
|--------|------|-------------|-------|
| `GET` | `/api/tasks` | Lista todas las tareas (orden de creación) | `200` |
| `POST` | `/api/tasks` | Crea una tarea | `201` |
| `PUT` | `/api/tasks/[id]` | Actualiza `title` y/o `completed` | `200` |
| `DELETE` | `/api/tasks/[id]` | Elimina la tarea | `204` |

### Errores comunes

| HTTP | `code` | Cuándo | `error` |
|------|--------|--------|---------|
| `400` | `INVALID_JSON` | El JSON está mal formado | `El cuerpo de la petición debe ser JSON válido.` |
| `400` | `BODY_NOT_OBJECT` | El cuerpo no es un objeto (p. ej. un array) | `El cuerpo de la petición debe ser un objeto JSON.` |
| `400` | `TITLE_NOT_STRING` | `title` no es un string | `El título debe ser un texto.` |
| `400` | `TITLE_EMPTY` | `title` vacío o solo espacios | `El título no puede estar vacío.` |
| `400` | `TITLE_TOO_LONG` | `title` con más de 200 caracteres | `El título no puede superar los 200 caracteres.` |
| `400` | `COMPLETED_NOT_BOOLEAN` | `completed` no es booleano | `El campo «completed» debe ser booleano.` |
| `400` | `NO_VALID_FIELDS` | `PUT` sin `title` ni `completed` | `Indica al menos un campo a actualizar: «title» o «completed».` |
| `400` | `INVALID_ID` | `[id]` no es un ObjectId de 24 caracteres hexadecimales (se comprueba antes que el cuerpo) | `El identificador de la tarea no es válido.` |
| `404` | `NOT_FOUND` | No existe una tarea con ese `[id]` | `La tarea no existe.` |
| `413` | `PAYLOAD_TOO_LARGE` | El cuerpo supera 4 KiB | `El cuerpo de la petición es demasiado grande.` |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` distinto de `application/json` | `El cuerpo debe enviarse como application/json.` |
| `500` | `INTERNAL_ERROR` | Fallo de MongoDB u otro error inesperado | `Error interno del servidor.` |

Los ejemplos usan `npm run dev` en el puerto 3000.

### `GET /api/tasks`

Devuelve un array (vacío si no hay tareas). Respuestas: `200`, `500`.

```bash
curl http://localhost:3000/api/tasks
```

```json
[
  {
    "_id": "6b0f0ac765f4817282307f73",
    "title": "Comprar pan",
    "completed": false,
    "createdAt": "2026-12-01T17:58:31.226Z"
  }
]
```

### `POST /api/tasks`

Body: `{ "title": string }`. Solo se lee `title`; `completed` empieza en `false` y `createdAt` lo fija el servidor. Respuestas: `201` con la tarea creada, `400`, `413`, `415`, `500`.

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"  Comprar pan  "}'
```

```json
{
  "_id": "6b0f0ac765f4817282307f73",
  "title": "Comprar pan",
  "completed": false,
  "createdAt": "2026-12-01T17:58:31.226Z"
}
```

Sin cabecera JSON se rechaza:

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: text/plain" \
  -d '{"title":"Comprar pan"}'
# 415 {"error":"El cuerpo debe enviarse como application/json.","code":"UNSUPPORTED_MEDIA_TYPE"}
```

Un título vacío (tras recortar espacios) también:

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"   "}'
# 400 {"error":"El título no puede estar vacío.","code":"TITLE_EMPTY"}
```

### `PUT /api/tasks/[id]`

Body: `{ "title"?: string, "completed"?: boolean }`, al menos uno. El resto de campos se ignora. Respuestas: `200` con la tarea actualizada, `400`, `404`, `413`, `415`, `500`.

```bash
curl -X PUT http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73 \
  -H "Content-Type: application/json" \
  -d '{"title":"Comprar pan integral","completed":true}'
```

```json
{
  "_id": "6b0f0ac765f4817282307f73",
  "title": "Comprar pan integral",
  "completed": true,
  "createdAt": "2026-12-01T17:58:31.226Z"
}
```

Un intento de inyección NoSQL se rechaza en la validación:

```bash
curl -X PUT http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73 \
  -H "Content-Type: application/json" \
  -d '{"completed":{"$ne":null}}'
# 400 {"error":"El campo «completed» debe ser booleano.","code":"COMPLETED_NOT_BOOLEAN"}
```

### `DELETE /api/tasks/[id]`

Sin body. Respuestas: `204` sin cuerpo, `400`, `404`, `500`.

```bash
curl -i -X DELETE http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73
# HTTP/1.1 204 No Content

curl -X DELETE http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73
# 404 {"error":"La tarea no existe.","code":"NOT_FOUND"}

curl -X DELETE http://localhost:3000/api/tasks/abc
# 400 {"error":"El identificador de la tarea no es válido.","code":"INVALID_ID"}
```

## 🧭 Decisiones de diseño

Formato breve: **contexto · decisión · consecuencia**.

### 1. Driver nativo de MongoDB, sin Mongoose

- **Contexto:** el enunciado pide el driver nativo, y el modelo es un único documento con cuatro campos.
- **Decisión:** usar `mongodb` directamente, con tipos de TypeScript (`TaskDocument` para la BD, `Task` para la API) y validación propia.
- **Consecuencia:** menos dependencias y control total de las consultas. A cambio, la validación y la conversión documento → JSON (`toTask`) se escriben a mano.

### 2. Conexión singleton

- **Contexto:** en desarrollo, el HMR de Next.js reevalúa los módulos en cada cambio; un `new MongoClient()` por módulo abriría conexiones sin cerrar las anteriores.
- **Decisión:** `lib/mongodb.ts` cachea la *promesa* de conexión. En desarrollo la guarda en `globalThis` (sobrevive al HMR); en producción, en una variable del módulo. Si la conexión falla, se descarta la promesa para reintentar en la siguiente petición.
- **Consecuencia:** un solo pool de conexiones por proceso. Si MongoDB arranca después que la app, no hace falta reiniciar Next.js.

### 3. Capas separadas

- **Contexto:** sin separación, los route handlers y el componente mezclarían HTTP, validación, acceso a datos y estado de la UI.
- **Decisión:**
  - `task-validation.ts`: funciones puras, sin dependencias de servidor; las usa la API y el cliente (límite de 200 caracteres en los `<input>`).
  - `tasks-repository.ts`: único punto de acceso a la colección; solo servidor.
  - `http.ts`: lectura segura del cuerpo y formato de error común (`{ error, code }`).
  - `tasks-api.ts`: cliente `fetch` que convierte errores HTTP en `ApiError` (mensaje, `code` y estado HTTP).
  - `useTasks.ts`: estado de la lista y operaciones. Guarda los errores sin formatear.
  - `task-errors.ts`: convierte esos errores en texto del idioma actual; `TaskList` y `TaskItem` solo pintan.
- **Consecuencia:** route handlers de pocas líneas y cada capa testeable por separado (`unit`, `api`, `components`).

### 4. Lista blanca de campos y validación estricta del `ObjectId`

- **Contexto:** pasar el body tal cual a MongoDB permite inyección NoSQL (`{"completed": {"$ne": null}}`) o sobrescribir `_id`/`createdAt`.
- **Decisión:** solo se aceptan `title` (string) y `completed` (booleano), con tipo comprobado; el resto se ignora. El `$set` se construye campo a campo. El `[id]` debe tener exactamente 24 caracteres hexadecimales: `ObjectId.isValid` por sí solo también acepta cualquier cadena de 12 caracteres.
- **Consecuencia:** ningún operador de MongoDB llega a la consulta y los ids mal formados devuelven `400` en lugar de un `500` o un falso `404`.

### 5. `readJsonBody`: 415 y 413

- **Contexto:** un formulario de otro sitio puede enviar una petición «simple» (`text/plain`) sin *preflight* CORS (riesgo de CSRF). Un cuerpo enorme consume memoria del servidor.
- **Decisión:** `lib/http.ts` exige `Content-Type: application/json` (`415`) y limita el cuerpo a 4 KiB (`413`). Comprueba tanto el `Content-Length` declarado como los bytes realmente leídos (cubre `chunked`) y deja de leer al superar el límite.
- **Consecuencia:** un navegador solo puede enviar JSON a la API desde otro origen tras un *preflight*, que Next.js no autoriza. 4 KiB sobra para un título de 200 caracteres.

### 6. Errores 500 genéricos

- **Contexto:** los errores del driver pueden revelar detalles internos (host, nombres de colección, trazas).
- **Decisión:** los route handlers capturan la excepción, la registran con `console.error` y responden `{"error":"Error interno del servidor.","code":"INTERNAL_ERROR"}`.
- **Consecuencia:** el cliente no recibe información sensible; el detalle queda en el log del servidor.

### 7. `DELETE` responde `204 No Content`

- **Contexto:** tras borrar no hay recurso que devolver.
- **Decisión:** `204` sin cuerpo; `404` si la tarea no existía.
- **Consecuencia:** respuesta REST estándar. El cliente (`tasks-api.ts`) no intenta parsear JSON en el borrado.

### 8. `await connection()` en `GET /api/tasks`

- **Contexto:** `next.config.ts` activa `cacheComponents`. Con él, un `GET` sin datos dinámicos puede prerenderizarse en el build y servir siempre la misma lista.
- **Decisión:** el handler llama a `await connection()` antes de consultar la BD.
- **Consecuencia:** la ruta es dinámica (`ƒ` en la salida de `npm run build`) y cada `GET` lee el estado real de MongoDB.

### 9. Cabeceras de seguridad

- **Contexto:** la app no necesita incrustarse en otros sitios ni cargar plugins.
- **Decisión:** `next.config.ts` añade a todas las rutas `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` y una CSP mínima (`frame-ancestors 'none'; object-src 'none'; base-uri 'self'`). Además desactiva `X-Powered-By`.
- **Consecuencia:** protección frente a *clickjacking* y *MIME sniffing*. La CSP no incluye `script-src` para no romper los scripts de Next.js.

### 10. Tests contra MongoDB real en una BD separada

- **Contexto:** `mongodb-memory-server` descarga un binario de MongoDB y su versión puede no coincidir con la de desarrollo.
- **Decisión:** el project `api` usa el mismo MongoDB local, pero con la BD `lista-tareas-test`, y una salvaguarda impide ejecutarlo contra otra BD.
- **Consecuencia:** los tests prueban el driver y la versión de MongoDB reales y nunca tocan los datos de desarrollo. A cambio, el project `api` necesita MongoDB arrancado.

### 11. Vitest 4

- **Contexto:** Vitest 5 exige `@types/node` ≥ 22 y Node ≥ 22.12. El proyecto usa `@types/node` 20, alineado con el mínimo de Next.js 16 (Node 20.9).
- **Decisión:** fijar `vitest` en `^4`, cuyo rango de *peer dependencies* admite `@types/node` 20.
- **Consecuencia:** instalación sin conflictos de dependencias. Actualizar a Vitest 5 implicaría subir también `@types/node` y el Node mínimo.

### 12. i18n sin dependencias, con diccionarios tipados

- **Contexto:** solo hay dos idiomas y unas decenas de textos. Librerías como `next-intl` o `react-i18next` añaden dependencias, configuración y, en general, rutas por idioma.
- **Decisión:** dos objetos TypeScript (`lib/i18n/es.ts` y `en.ts`). El español es la fuente de verdad: `Dictionary = typeof es`, y `en` se declara como `Dictionary`. Los marcadores `{title}`, `{max}` o `{status}` se rellenan con `format()`. `errors.api` usa `satisfies Record<ApiErrorCode, string>`.
- **Consecuencia:** si falta o sobra una clave en inglés, o un código de error no tiene traducción, `tsc` falla. `tests/unit/i18n.test.ts` comprueba además que ambos diccionarios tienen las mismas claves y marcadores. Pluralización y formato de fechas no están cubiertos (la app no los necesita).

### 13. Idioma por cookie y `Accept-Language`, sin cambiar las URL

- **Contexto:** la guía de Next.js (`node_modules/next/dist/docs/01-app/02-guides/internationalization.md`) propone un segmento `/[lang]` y redirigir desde `proxy`. Para una sola página, eso duplica rutas y obliga a reescribir los enlaces.
- **Decisión:** `resolveLocale` (`lib/i18n/config.ts`) elige el idioma en este orden: cookie `locale` válida, primer idioma soportado de `Accept-Language` (respeta los pesos `q`), español. Al cambiar de idioma, `I18nProvider` actualiza el estado de React al instante, escribe la cookie y `<html lang>`, y lanza `router.refresh()` en una transición para que el servidor regenere `<title>` y la descripción.
- **Consecuencia:** la URL es la misma en ambos idiomas y el cambio no pierde el estado de la página. A cambio, no hay URL distinta por idioma para buscadores, algo irrelevante en esta app.

### 14. Layout raíz dinámico con `instant = false`

- **Contexto:** con `cacheComponents` activado, el layout raíz lee `cookies()` y `headers()` para fijar `<html lang>` y la clase `dark`. La guía `node_modules/next/dist/docs/01-app/02-guides/migrating-to-cache-components.md` lo explica: si una cookie o cabecera decide un atributo de `<html>` en el layout raíz, todo el árbol depende de la petición y «no hay un hijo que envolver en `<Suspense>`». La referencia de `instant` (`.../03-api-reference/03-file-conventions/02-route-segment-config/instant.md`) indica que `instant = false` marca un segmento como «autorizado a bloquear» y lo excluye de la validación.
- **Decisión:** `app/layout.tsx` exporta `export const instant = false` y se renderiza en cada petición.
- **Consecuencia:** el HTML llega ya en el idioma correcto, con el `<title>` traducido y la clase `dark` si el tema es fijo. Se pierde el *shell* estático y, al estar en el layout raíz, la validación de *shell* estático de toda la app. Es aceptable porque solo hay una página y la lista ya se cargaba en el cliente. Se descartó la alternativa de esa misma guía (un script inline que fije `lang` antes del primer pintado): el texto renderizado en el servidor y los metadatos seguirían en el idioma por defecto.

### 15. `code` estable en los errores de la API

- **Contexto:** la interfaz ya no puede mostrar el `error` en español tal cual. Traducir comparando el texto sería frágil: cualquier cambio de redacción rompería la traducción.
- **Decisión:** todas las respuestas de error son `{ error, code }` (`jsonError` en `lib/http.ts`). Los códigos están en `lib/api-errors.ts`, sin importaciones de servidor, y los comparten API y cliente. `error` se mantiene en español por compatibilidad.
- **Consecuencia:** el cliente traduce por `code` y el texto en español puede cambiar sin romper nada. Además, la interfaz puede dar un mensaje más útil que la API (p. ej. para `NOT_FOUND`: «Esta tarea ya no existe; puede que se eliminara en otra pestaña.»). Los tests de la API comprueban el `code` de cada caso.

### 16. Tema con clase `dark`, script inline y cookie

- **Contexto:** antes el modo oscuro dependía solo de `prefers-color-scheme`. Para elegirlo a mano, Tailwind debe activarse con una clase, y una preferencia guardada solo en `localStorage` no la conoce el servidor: se vería un destello del tema equivocado.
- **Decisión:**
  - `globals.css` redefine la variante: `@custom-variant dark (&:where(.dark, .dark *))`.
  - `THEME_INIT_SCRIPT` (`lib/theme.ts`) se ejecuta en `<head>` antes del primer pintado. Lee `localStorage`, aplica `dark` (sin preferencia guardada, según la media query) y sincroniza la cookie `theme`.
  - El layout lee esa cookie: con oscuro envía ya `<html class="dark">`.
  - La interfaz es un botón sol/luna, no un selector: sin preferencia sigue al sistema y, al pulsar, guarda el tema contrario al aplicado. El icono y el texto accesible dependen solo de la clase `dark` (CSS), no del estado de React, para que el HTML del servidor y el del cliente coincidan.
  - `ThemeProvider` mantiene la clase al día con `useSyncExternalStore` y escucha la media query mientras no haya preferencia.
- **Consecuencia:** sin parpadeo ni errores de hidratación (`suppressHydrationWarning` en `<html>`, porque el script puede cambiar la clase antes de hidratar). Leer la cookie no tiene coste extra: el layout ya es dinámico por el idioma (decisión 14). El script y `applyTheme` repiten la misma lógica y deben mantenerse alineados.

### 17. Reintento sugerido solo en errores transitorios

- **Contexto:** antes cada alerta terminaba en «Inténtalo de nuevo.», aunque reintentar no arregla un título demasiado largo ni una tarea borrada.
- **Decisión:** `isTransientError` (`app/components/task-errors.ts`) solo considera transitorios los fallos de red, las respuestas inesperadas, `INTERNAL_ERROR` y los errores sin código conocido. Solo en esos casos se añade `actions.tryAgain`.
- **Consecuencia:** el usuario recibe una indicación útil: corregir el dato o reintentar, según el caso.

### Riesgos aceptados

Quedan fuera del enunciado y no se han implementado:

- **Sin autenticación:** cualquiera con acceso a la URL puede leer y modificar todas las tareas.
- **Sin *rate limiting*:** la API no limita el número de peticiones por cliente.
- **Sin paginación:** `GET /api/tasks` devuelve todas las tareas de una vez.

<!-- BEGIN cc:que-se-valora -->
¡Hola! Aquí te explico qué es lo que miraremos con lupa cuando corrijamos tu proyecto "Lista Tareas".

## 📋 Qué se valora

Nos fijaremos muchísimo en que tu aplicación funcione correctamente y cumpla con todo lo que se pide en el enunciado, esto es, sin duda, lo que más pesa en la evaluación. También es muy importante que tu código esté bien escrito, sea fácil de entender y que la estructura general de tu proyecto tenga sentido. Le daremos un peso importante a la demo en vídeo que nos envíes, ya que nos ayuda a ver tu proyecto en acción. Por último, aunque con un peso menor, valoraremos cómo has documentado tu trabajo y las decisiones que has tomado durante el desarrollo.

Recuerda que el enunciado del proyecto es la guía principal, y la evaluación no penalizará por cosas que no se pidan explícitamente en él.
<!-- END cc:que-se-valora -->
