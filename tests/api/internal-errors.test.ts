import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "@/app/api/tasks/[id]/route";
import { GET, POST } from "@/app/api/tasks/route";
import { jsonRequest, routeContext, taskUrl } from "../helpers/requests";

// Simula una caída de la base de datos: el repositorio (límite externo) lanza
// en todas sus operaciones. `parseTaskId` se conserva real para que los ids
// válidos lleguen hasta el acceso a datos.
vi.mock("@/lib/tasks-repository", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/tasks-repository")>();
  const fail = async () => {
    throw new Error("MongoNetworkError simulado");
  };
  return {
    ...original,
    listTasks: fail,
    createTask: fail,
    updateTask: fail,
    deleteTask: fail,
  };
});

vi.mock("next/server", () => ({ connection: async () => {} }));

const INTERNAL_ERROR = { error: "Error interno del servidor.", code: "INTERNAL_ERROR" };

describe("errores internos de la API", () => {
  beforeEach(() => {
    // El handler registra el error; se silencia para no ensuciar la salida.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("GET /api/tasks responde 500 con INTERNAL_ERROR si falla la BD", async () => {
    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL_ERROR);
  });

  it("POST /api/tasks responde 500 con INTERNAL_ERROR si falla la BD", async () => {
    const response = await POST(jsonRequest("POST", taskUrl(), { title: "Leer" }));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL_ERROR);
  });

  it("PUT /api/tasks/[id] responde 500 con INTERNAL_ERROR si falla la BD", async () => {
    const id = new ObjectId().toHexString();

    const response = await PUT(
      jsonRequest("PUT", taskUrl(id), { completed: true }),
      routeContext(id),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL_ERROR);
  });

  it("DELETE /api/tasks/[id] responde 500 con INTERNAL_ERROR si falla la BD", async () => {
    const id = new ObjectId().toHexString();

    const response = await DELETE(new Request(taskUrl(id), { method: "DELETE" }), routeContext(id));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL_ERROR);
  });

  it("no filtra el detalle del error interno al cliente", async () => {
    const body = await (await GET()).text();

    expect(body).not.toContain("MongoNetworkError");
  });
});
