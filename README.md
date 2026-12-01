# ✅ Lista de Tareas — Next.js + MongoDB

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
  layout.tsx                    # Layout raíz (lang="es", fuente, metadatos)
  components/TaskList.tsx       # Lista interactiva: alta, estados de carga/vacío/error
  components/TaskItem.tsx       # Una tarea: completar, edición inline, confirmar borrado
  components/useTasks.ts        # Hook con el estado de la lista y las llamadas a la API
  api/tasks/route.ts            # GET (listar) + POST (crear)
  api/tasks/[id]/route.ts       # PUT (actualizar) + DELETE (borrar)
lib/
  mongodb.ts                    # Conexión singleton a MongoDB
  tasks-repository.ts           # Acceso a la colección `tasks` (solo servidor)
  task-validation.ts            # Validación pura de los cuerpos (cliente y servidor)
  http.ts                       # readJsonBody (415/413/400) y respuestas de error
  tasks-api.ts                  # Cliente HTTP de la API para el navegador
  types.ts                      # Tipos Task, TaskDocument y entradas de la API
tests/
  unit/                         # Validación y utilidades HTTP (sin BD)
  api/                          # Route handlers contra MongoDB real (BD de test)
  components/                   # TaskList con Testing Library y fetch simulado
  helpers/ · setup/             # Utilidades y configuración comunes de los tests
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
  - Error de una acción: alerta con el detalle del servidor y botón «Cerrar».
  - Mientras una operación está en curso, los botones muestran «Añadiendo…», «Guardando…» o «Eliminando…» y no admiten un segundo envío.
- **Accesibilidad:**
  - Todos los controles tienen nombre accesible (`<label>` o `aria-label` con el título de la tarea).
  - Errores con `role="alert"`; filas ocupadas con `aria-busy`.
  - Gestión del foco: al salir de la edición o de la confirmación vuelve al botón de origen; tras borrar pasa a la tarea vecina (o al campo «Nueva tarea»).
  - Objetivos táctiles de 44 px en móvil y modo oscuro.

## 💡 Solución

1. `lib/mongodb.ts` exporta una conexión **singleton**: en desarrollo Next.js recarga los módulos constantemente y sin este patrón se abrirían decenas de conexiones.
2. Las rutas API siguen la convención REST: la colección (`/api/tasks`) acepta `GET` y `POST`; el recurso individual (`/api/tasks/[id]`) acepta `PUT` y `DELETE`.
3. El componente `TaskList` es un **Client Component** (`'use client'`). El hook `useTasks` mantiene el estado local de las tareas y llama a la API en cada operación, actualizando la UI con la respuesta (sin recargar la lista completa).
4. Los `_id` de MongoDB son `ObjectId`: en la ruta `[id]` se valida el string de la URL y se convierte con `new ObjectId(id)` (`parseTaskId` en `lib/tasks-repository.ts`). La API devuelve el `_id` como string hexadecimal y `createdAt` en ISO 8601.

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
| `unit` | Node | `lib/task-validation.ts` y `lib/http.ts` | No |
| `api` | Node | Los route handlers, invocados con `Request` reales | **Sí** |
| `components` | jsdom | `TaskList` con Testing Library y un `fetch` simulado en memoria | No |

El project `api` usa siempre la BD **`lista-tareas-test`** (nunca la de desarrollo). Vacía la colección `tasks` antes de cada test y se niega a arrancar si `MONGODB_DB` apunta a otra BD. Por defecto conecta a `mongodb://localhost:27017`; para otro servidor, define `MONGODB_URI_TEST`. Sus archivos se ejecutan en serie porque comparten colección.

```bash
npm test                                  # todos los projects
npx vitest run --project unit             # un solo project (unit no necesita Mongo)
npx vitest run tests/unit/http.test.ts    # un solo archivo
npx vitest run -t "413"                   # tests cuyo nombre contiene el texto
```

## 🔌 API REST

Todas las respuestas son JSON salvo el `204`. Los errores tienen siempre la forma `{ "error": "<mensaje en español>" }`.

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

| Código | Cuándo | Mensaje |
|--------|--------|---------|
| `400` | El JSON está mal formado | `El cuerpo de la petición debe ser JSON válido.` |
| `400` | El cuerpo no es un objeto (p. ej. un array) | `El cuerpo de la petición debe ser un objeto JSON.` |
| `400` | `title` no es un string | `El título debe ser un texto.` |
| `400` | `title` vacío o solo espacios | `El título no puede estar vacío.` |
| `400` | `title` con más de 200 caracteres | `El título no puede superar los 200 caracteres.` |
| `400` | `completed` no es booleano | `El campo «completed» debe ser booleano.` |
| `400` | `PUT` sin `title` ni `completed` | `Indica al menos un campo a actualizar: «title» o «completed».` |
| `400` | `[id]` no es un ObjectId de 24 caracteres hexadecimales | `El identificador de la tarea no es válido.` |
| `404` | No existe una tarea con ese `[id]` | `La tarea no existe.` |
| `413` | El cuerpo supera 4 KiB | `El cuerpo de la petición es demasiado grande.` |
| `415` | `Content-Type` distinto de `application/json` | `El cuerpo debe enviarse como application/json.` |
| `500` | Fallo de MongoDB u otro error inesperado | `Error interno del servidor.` |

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
# 415 {"error":"El cuerpo debe enviarse como application/json."}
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
# 400 {"error":"El campo «completed» debe ser booleano."}
```

### `DELETE /api/tasks/[id]`

Sin body. Respuestas: `204` sin cuerpo, `400`, `404`, `500`.

```bash
curl -i -X DELETE http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73
# HTTP/1.1 204 No Content

curl -X DELETE http://localhost:3000/api/tasks/6b0f0ac765f4817282307f73
# 404 {"error":"La tarea no existe."}

curl -X DELETE http://localhost:3000/api/tasks/abc
# 400 {"error":"El identificador de la tarea no es válido."}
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
  - `http.ts`: lectura segura del cuerpo y formato de error común.
  - `tasks-api.ts`: cliente `fetch` que convierte errores HTTP en `Error` con mensaje en español.
  - `useTasks.ts`: estado de la lista y operaciones; `TaskList` y `TaskItem` solo pintan.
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
- **Decisión:** los route handlers capturan la excepción, la registran con `console.error` y responden `{"error":"Error interno del servidor."}`.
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
