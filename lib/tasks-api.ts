import type { CreateTaskInput, Task, UpdateTaskInput } from "./types";

// Cliente HTTP de la API de tareas para usar desde el navegador. Convierte las
// respuestas de error en excepciones con un mensaje en español listo para
// mostrar al usuario.

const BASE_URL = "/api/tasks";

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
    ) {
      return data.error;
    }
  } catch {
    // El cuerpo no era JSON: usamos el mensaje genérico.
  }
  return `Error inesperado del servidor (código ${response.status}).`;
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
    throw new Error("No se pudo conectar con el servidor.");
  }
  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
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
