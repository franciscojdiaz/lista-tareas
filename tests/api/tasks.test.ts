import { ObjectId } from "mongodb";
import { describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/tasks/route";
import { MAX_BODY_BYTES } from "@/lib/http";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import { findTask, insertTask, tasksCollection } from "../helpers/db";
import { chunkedRequest, jsonRequest, taskUrl } from "../helpers/requests";

// `connection()` solo funciona dentro del ciclo de petición de Next.js; fuera de
// él lanza un error. En los tests basta con que no haga nada.
vi.mock("next/server", () => ({ connection: async () => {} }));

const HEX_ID = /^[0-9a-f]{24}$/;

describe("GET /api/tasks", () => {
  it("devuelve una lista vacía si no hay tareas", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/application\/json/);
    expect(await response.json()).toEqual([]);
  });

  it("devuelve las tareas serializadas con _id y createdAt como strings", async () => {
    const doc = await insertTask({
      title: "Comprar pan",
      completed: true,
      createdAt: new Date("2026-01-02T03:04:05.000Z"),
    });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      {
        _id: doc._id.toHexString(),
        title: "Comprar pan",
        completed: true,
        createdAt: "2026-01-02T03:04:05.000Z",
      },
    ]);
  });

  it("ordena por createdAt ascendente, independientemente del orden de inserción", async () => {
    await insertTask({ title: "Tercera", createdAt: new Date("2026-03-01") });
    await insertTask({ title: "Primera", createdAt: new Date("2026-01-01") });
    await insertTask({ title: "Segunda", createdAt: new Date("2026-02-01") });

    const tasks: { title: string }[] = await (await GET()).json();

    expect(tasks.map((t) => t.title)).toEqual(["Primera", "Segunda", "Tercera"]);
  });

  it("desempata por _id si dos tareas tienen el mismo createdAt", async () => {
    const createdAt = new Date("2026-01-01");
    await insertTask({ _id: new ObjectId("bbbbbbbbbbbbbbbbbbbbbbbb"), title: "B", createdAt });
    await insertTask({ _id: new ObjectId("aaaaaaaaaaaaaaaaaaaaaaaa"), title: "A", createdAt });

    const tasks: { title: string }[] = await (await GET()).json();

    expect(tasks.map((t) => t.title)).toEqual(["A", "B"]);
  });
});

describe("POST /api/tasks", () => {
  it("crea la tarea (201), recorta el título y la guarda en la BD", async () => {
    const before = Date.now();

    const response = await POST(jsonRequest("POST", taskUrl(), { title: "  Comprar pan  " }));

    expect(response.status).toBe(201);
    const task = await response.json();
    expect(task).toEqual({
      _id: expect.stringMatching(HEX_ID),
      title: "Comprar pan",
      completed: false,
      createdAt: expect.any(String),
    });
    expect(Date.parse(task.createdAt)).toBeGreaterThanOrEqual(before - 1000);

    const stored = await findTask(new ObjectId(task._id as string));
    expect(stored).toMatchObject({ title: "Comprar pan", completed: false });
  });

  it("ignora los campos que no son el título", async () => {
    const forcedId = new ObjectId().toHexString();

    const response = await POST(
      jsonRequest("POST", taskUrl(), {
        title: "Leer",
        completed: true,
        _id: forcedId,
        createdAt: "2000-01-01T00:00:00.000Z",
        extra: "x",
      }),
    );

    expect(response.status).toBe(201);
    const task = await response.json();
    expect(task._id).not.toBe(forcedId);
    expect(task.completed).toBe(false);
    expect(task.createdAt).not.toBe("2000-01-01T00:00:00.000Z");
    const stored = await findTask(new ObjectId(task._id as string));
    expect(stored).not.toHaveProperty("extra");
  });

  it("la tarea creada aparece al final de GET", async () => {
    await insertTask({ title: "Antigua", createdAt: new Date("2020-01-01") });

    await POST(jsonRequest("POST", taskUrl(), { title: "Nueva" }));
    const tasks: { title: string }[] = await (await GET()).json();

    expect(tasks.map((t) => t.title)).toEqual(["Antigua", "Nueva"]);
  });

  it.each([
    ["título vacío", { title: "" }, "El título no puede estar vacío."],
    ["título solo con espacios", { title: "   " }, "El título no puede estar vacío."],
    ["sin título", {}, "El título debe ser un texto."],
    ["título numérico", { title: 5 }, "El título debe ser un texto."],
    [
      "título demasiado largo",
      { title: "a".repeat(TITLE_MAX_LENGTH + 1) },
      `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
    ],
    ["cuerpo que es un array", [{ title: "x" }], "El cuerpo de la petición debe ser un objeto JSON."],
    ["cuerpo null", "null", "El cuerpo de la petición debe ser un objeto JSON."],
    ["JSON inválido", "{title:", "El cuerpo de la petición debe ser JSON válido."],
  ])("responde 400 sin crear nada si el cuerpo es inválido (%s)", async (_, body, error) => {
    const response = await POST(jsonRequest("POST", taskUrl(), body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(await (await tasksCollection()).countDocuments()).toBe(0);
  });

  it("responde 415 si el cuerpo no se envía como application/json", async () => {
    const response = await POST(
      jsonRequest("POST", taskUrl(), { title: "x" }, { "Content-Type": "text/plain" }),
    );

    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({
      error: "El cuerpo debe enviarse como application/json.",
    });
    expect(await (await tasksCollection()).countDocuments()).toBe(0);
  });

  it("responde 413 si el Content-Length declarado supera el límite", async () => {
    const response = await POST(
      jsonRequest(
        "POST",
        taskUrl(),
        { title: "x" },
        { "Content-Length": String(MAX_BODY_BYTES + 1) },
      ),
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "El cuerpo de la petición es demasiado grande.",
    });
  });

  it("responde 413 si el cuerpo real (chunked) supera el límite", async () => {
    const big = JSON.stringify({ title: "x", padding: "a".repeat(MAX_BODY_BYTES) });
    const half = Math.floor(big.length / 2);

    const response = await POST(chunkedRequest(taskUrl(), [big.slice(0, half), big.slice(half)]));

    expect(response.status).toBe(413);
    expect(await (await tasksCollection()).countDocuments()).toBe(0);
  });
});
