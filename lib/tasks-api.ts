import { isApiErrorCode, type ApiErrorCode } from "./api-errors";
import type { CreateTaskInput, Task, UpdateTaskInput } from "./types";

// Cliente HTTP de la API de tareas para usar desde el navegador. Convierte las
// respuestas de error en excepciones `ApiError` con un código estable que la
// interfaz traduce a su idioma; `message` conserva el texto en español como
// alternativa cuando el código no se conoce.

const BASE_URL = "/api/tasks";

/** Código de los errores que se producen en el cliente, sin respuesta de la API. */
export type ClientErrorCode = "NETWORK_ERROR" | "UNEXPECTED_RESPONSE";

export class ApiError extends Error {
  constructor(
    message: string,
    /** Código de la API, del cliente o `null` si la API devolvió uno desconocido. */
    readonly code: ApiErrorCode | ClientErrorCode | null,
    /** Código HTTP de la respuesta (`0` si no llegó a haber respuesta). */
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const data: unknown = await response.json();
    if (
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
    ) {
      const code = "code" in data && isApiErrorCode(data.code) ? data.code : null;
      return new ApiError(data.error, code, response.status);
    }
  } catch {
    // El cuerpo no era JSON: usamos el mensaje genérico.
  }
  return new ApiError(
    `Error inesperado del servidor (código ${response.status}).`,
    "UNEXPECTED_RESPONSE",
    response.status,
  );
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError("No se pudo conectar con el servidor.", "NETWORK_ERROR", 0);
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  return response;
}

export async function fetchTasks(signal?: AbortSignal): Promise<Task[]> {
  const response = await request(BASE_URL, { signal });
  return response.json();
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const response = await request(BASE_URL, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return response.json();
}

export async function updateTask(
  id: string,
  changes: UpdateTaskInput,
): Promise<Task> {
  const response = await request(`${BASE_URL}/${id}`, {
    method: "PUT",
    body: JSON.stringify(changes),
  });
  return response.json();
}

export async function deleteTask(id: string): Promise<void> {
  await request(`${BASE_URL}/${id}`, { method: "DELETE" });
}
