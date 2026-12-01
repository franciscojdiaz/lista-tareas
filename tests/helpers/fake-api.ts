import { vi } from "vitest";
import type { ApiErrorCode } from "@/lib/api-errors";
import type { Task } from "@/lib/types";

// Sustituto de `fetch` para los tests de componentes: imita la API de
// `/api/tasks` sobre un array en memoria. Los tests pueden forzar respuestas
// concretas con `fetchMock.mockImplementationOnce(...)`.

let nextId = 1;

export function makeTask(overrides: Partial<Task> = {}): Task {
  const n = nextId++;
  return {
    _id: n.toString(16).padStart(24, "0"),
    title: `Tarea ${n}`,
    completed: false,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

/**
 * Respuesta de error con la forma de la API, `{ error, code }`. Sin `code`
 * imita a un servidor (o proxy) que no lo envía o envía uno desconocido: el
 * cliente debe mostrar entonces el mensaje `error` tal cual.
 */
export function errorResponse(error: string, status: number, code?: ApiErrorCode): Response {
  return jsonResponse(code === undefined ? { error } : { error, code }, status);
}

interface RecordedRequest {
  method: string;
  url: string;
  body: unknown;
  contentType: string | null;
}

export function installFakeApi(initialTasks: Task[] = []) {
  const tasks = initialTasks.map((task) => ({ ...task }));
  const requests: RecordedRequest[] = [];

  async function handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({
      method,
      url,
      body,
      contentType: new Headers(init?.headers).get("content-type"),
    });

    if (url === "/api/tasks" && method === "GET") return jsonResponse(tasks);

    if (url === "/api/tasks" && method === "POST") {
      const task = makeTask({ title: body.title });
      tasks.push(task);
      return jsonResponse(task, 201);
    }

    const id = url.replace("/api/tasks/", "");
    const index = tasks.findIndex((t) => t._id === id);
    if (index === -1) return errorResponse("La tarea no existe.", 404, "NOT_FOUND");

    if (method === "PUT") {
      tasks[index] = { ...tasks[index], ...body };
      return jsonResponse(tasks[index]);
    }
    if (method === "DELETE") {
      tasks.splice(index, 1);
      return new Response(null, { status: 204 });
    }
    // 405 no tiene código propio en la API: sin `code`.
    return errorResponse("Método no permitido", 405);
  }

  const fetchMock = vi.fn(handle);
  vi.stubGlobal("fetch", fetchMock);

  /** Peticiones que modifican datos (todo salvo GET). */
  const mutations = () => requests.filter((r) => r.method !== "GET");

  return { fetchMock, tasks, requests, mutations };
}

/** Promesa que el test resuelve cuando quiere (p. ej. para ver el estado de carga). */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
