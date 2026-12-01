import { describe, expect, it, vi } from "vitest";
import { ApiError, createTask, deleteTask, fetchTasks } from "@/lib/tasks-api";

// Cliente HTTP del navegador: se sustituye `fetch` (límite de red) y se
// comprueba cómo se convierten las respuestas en `ApiError`.

function stubFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Se esperaba que la llamada fallara");
}

describe("tasks-api: errores", () => {
  it("convierte { error, code } en ApiError con code y status", async () => {
    stubFetch(async () =>
      Response.json({ error: "La tarea no existe.", code: "NOT_FOUND" }, { status: 404 }),
    );

    const error = await captureError(deleteTask("abc"));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "La tarea no existe.", code: "NOT_FOUND", status: 404 });
  });

  it.each([
    ["code desconocido", { error: "Algo raro.", code: "TEAPOT" }],
    ["sin code (API antigua)", { error: "Algo raro." }],
  ])("deja code en null y conserva el mensaje si hay %s", async (_, body) => {
    stubFetch(async () => Response.json(body, { status: 418 }));

    const error = await captureError(fetchTasks());

    expect(error).toMatchObject({ message: "Algo raro.", code: null, status: 418 });
  });

  it.each([
    ["HTML", () => new Response("<html>Bad Gateway</html>", { status: 502 })],
    ["JSON sin campo error", () => Response.json({ message: "x" }, { status: 502 })],
    ["cuerpo vacío", () => new Response(null, { status: 502 })],
  ])("usa UNEXPECTED_RESPONSE si el cuerpo de error es %s", async (_, response) => {
    stubFetch(async () => response());

    const error = await captureError(createTask({ title: "Leer" }));

    expect(error).toMatchObject({
      code: "UNEXPECTED_RESPONSE",
      status: 502,
      message: "Error inesperado del servidor (código 502).",
    });
  });

  it("usa NETWORK_ERROR con status 0 si fetch falla", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    const error = await captureError(fetchTasks());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "NETWORK_ERROR", status: 0 });
  });

  it("propaga la cancelación (AbortError) sin convertirla en error de red", async () => {
    stubFetch(async () => {
      throw new DOMException("Aborted", "AbortError");
    });

    const error = await captureError(fetchTasks(new AbortController().signal));

    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ name: "AbortError" });
  });
});
