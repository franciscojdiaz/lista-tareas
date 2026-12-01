// Constructores de `Request` para invocar los route handlers directamente.

const BASE_URL = "http://localhost/api/tasks";

export function taskUrl(id?: string): string {
  return id === undefined ? BASE_URL : `${BASE_URL}/${id}`;
}

/** Petición con cuerpo JSON (serializa `body` salvo que ya sea un string). */
export function jsonRequest(
  method: "POST" | "PUT",
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/**
 * Petición cuyo cuerpo es un stream (sin `Content-Length`), como una subida
 * con `Transfer-Encoding: chunked`.
 */
export function chunkedRequest(
  url: string,
  chunks: string[],
  method: "POST" | "PUT" = "POST",
): Request {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: stream,
    // Obligatorio en Node para cuerpos de tipo stream.
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

/** Segundo argumento de los handlers de `/api/tasks/[id]`. */
export function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}
