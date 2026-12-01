// Utilidades HTTP compartidas por los route handlers de la API.

/** Tamaño máximo aceptado para el cuerpo de una petición (4 KiB). */
export const MAX_BODY_BYTES = 4 * 1024;

export const INTERNAL_ERROR_MESSAGE = "Error interno del servidor.";

/** Respuesta JSON de error con la forma `{ error }` que usa toda la API. */
export function jsonError(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export type JsonBodyResult =
  | { ok: true; body: unknown }
  | { ok: false; response: Response };

/**
 * Lee el cuerpo de la petición como JSON aplicando tres comprobaciones:
 * 1. `Content-Type: application/json` (415). Así se rechazan las peticiones
 *    «simples» (p. ej. `text/plain`) que un formulario de otro sitio podría
 *    enviar sin preflight CORS.
 * 2. Tamaño máximo de `MAX_BODY_BYTES` (413), tanto el declarado en
 *    `Content-Length` como el realmente recibido (cubre `chunked`).
 * 3. JSON sintácticamente válido (400).
 */
export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      response: jsonError("El cuerpo debe enviarse como application/json.", 415),
    };
  }

  const tooLarge = () => ({
    ok: false as const,
    response: jsonError("El cuerpo de la petición es demasiado grande.", 413),
  });

  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return tooLarge();
  }

  const text = await readTextWithLimit(request, MAX_BODY_BYTES);
  if (text === null) {
    return tooLarge();
  }

  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: jsonError("El cuerpo de la petición debe ser JSON válido.", 400),
    };
  }
}

/**
 * Lee el cuerpo por fragmentos y deja de leer en cuanto supera `limit` bytes,
 * sin cargarlo entero en memoria. Devuelve `null` si se superó el límite.
 */
async function readTextWithLimit(
  request: Request,
  limit: number,
): Promise<string | null> {
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
