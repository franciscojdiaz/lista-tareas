import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { DELETE, PUT } from "@/app/api/tasks/[id]/route";
import { MAX_BODY_BYTES } from "@/lib/http";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import { findTask, insertTask, tasksCollection } from "../helpers/db";
import { chunkedRequest, jsonRequest, routeContext, taskUrl } from "../helpers/requests";

const CREATED_AT = new Date("2026-01-01T10:00:00.000Z");

/** Llama a PUT como lo haría Next.js para `/api/tasks/[id]`. */
function put(id: string, body: unknown, headers?: Record<string, string>) {
  return PUT(jsonRequest("PUT", taskUrl(id), body, headers), routeContext(id));
}

function del(id: string) {
  return DELETE(new Request(taskUrl(id), { method: "DELETE" }), routeContext(id));
}

const INVALID_IDS = [
  ["texto cualquiera", "abc"],
  ["12 caracteres (válido para ObjectId.isValid)", "abcdefghijkl"],
  ["24 caracteres no hexadecimales", "zzzzzzzzzzzzzzzzzzzzzzzz"],
  ["25 caracteres hexadecimales", "aaaaaaaaaaaaaaaaaaaaaaaaa"],
];

describe("PUT /api/tasks/[id]", () => {
  it("marca la tarea como completada y devuelve la tarea actualizada", async () => {
    const doc = await insertTask({ title: "Leer", createdAt: CREATED_AT });
    const id = doc._id.toHexString();

    const response = await put(id, { completed: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      _id: id,
      title: "Leer",
      completed: true,
      createdAt: CREATED_AT.toISOString(),
    });
    expect(await findTask(doc._id)).toMatchObject({ completed: true });
  });

  it("puede volver a marcarla como pendiente", async () => {
    const doc = await insertTask({ completed: true });

    const response = await put(doc._id.toHexString(), { completed: false });

    expect((await response.json()).completed).toBe(false);
    expect(await findTask(doc._id)).toMatchObject({ completed: false });
  });

  it("renombra la tarea recortando el título y sin tocar completed", async () => {
    const doc = await insertTask({ title: "Viejo", completed: true });

    const response = await put(doc._id.toHexString(), { title: "  Nuevo  " });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ title: "Nuevo", completed: true });
    expect(await findTask(doc._id)).toMatchObject({ title: "Nuevo", completed: true });
  });

  it("actualiza título y completed a la vez", async () => {
    const doc = await insertTask({ title: "A" });

    const response = await put(doc._id.toHexString(), { title: "B", completed: true });

    expect(await response.json()).toMatchObject({ title: "B", completed: true });
  });

  it("aplica la lista blanca: con _id, $set y campos extra solo cambia el título", async () => {
    const doc = await insertTask({ title: "Original", completed: false, createdAt: CREATED_AT });
    const other = await insertTask({ title: "Otra" });

    const response = await put(doc._id.toHexString(), {
      title: "Cambiado",
      _id: other._id.toHexString(),
      $set: { completed: true, title: "Inyectado" },
      createdAt: "2000-01-01T00:00:00.000Z",
      extra: "no debería guardarse",
    });

    expect(response.status).toBe(200);
    expect(await findTask(doc._id)).toEqual({
      _id: doc._id,
      title: "Cambiado",
      completed: false,
      createdAt: CREATED_AT,
    });
    expect(await findTask(other._id)).toMatchObject({ title: "Otra" });
    expect(await (await tasksCollection()).countDocuments()).toBe(2);
  });

  it.each(INVALID_IDS)("responde 400 si el id no es válido (%s)", async (_, id) => {
    const response = await put(id, { completed: true });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "El identificador de la tarea no es válido.",
      code: "INVALID_ID",
    });
  });

  it("con id inválido responde INVALID_ID aunque el cuerpo también sea inválido", async () => {
    const response = await put("abc", "{");

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_ID" });
  });

  it("responde 404 si la tarea no existe", async () => {
    const response = await put(new ObjectId().toHexString(), { completed: true });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "La tarea no existe.", code: "NOT_FOUND" });
  });

  it.each([
    [
      "sin campos actualizables",
      { foo: 1 },
      "Indica al menos un campo a actualizar: «title» o «completed».",
      "NO_VALID_FIELDS",
    ],
    [
      "completed no booleano",
      { completed: "true" },
      "El campo «completed» debe ser booleano.",
      "COMPLETED_NOT_BOOLEAN",
    ],
    ["título vacío", { title: "   " }, "El título no puede estar vacío.", "TITLE_EMPTY"],
    ["título no textual", { title: 7 }, "El título debe ser un texto.", "TITLE_NOT_STRING"],
    [
      "título demasiado largo",
      { title: "a".repeat(TITLE_MAX_LENGTH + 1) },
      `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
      "TITLE_TOO_LONG",
    ],
    [
      "cuerpo que es un array",
      [{ completed: true }],
      "El cuerpo de la petición debe ser un objeto JSON.",
      "BODY_NOT_OBJECT",
    ],
    ["JSON inválido", "{", "El cuerpo de la petición debe ser JSON válido.", "INVALID_JSON"],
  ])("responde 400 con su código y no modifica nada si el cuerpo es inválido (%s)", async (_, body, error, code) => {
    const doc = await insertTask({ title: "Intacta" });

    const response = await put(doc._id.toHexString(), body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error, code });
    expect(await findTask(doc._id)).toEqual(doc);
  });

  it("responde 415 si el cuerpo no es application/json", async () => {
    const doc = await insertTask();

    const response = await put(
      doc._id.toHexString(),
      { completed: true },
      { "Content-Type": "text/plain" },
    );

    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({
      error: "El cuerpo debe enviarse como application/json.",
      code: "UNSUPPORTED_MEDIA_TYPE",
    });
    expect(await findTask(doc._id)).toMatchObject({ completed: false });
  });

  it("responde 413 si el Content-Length declarado supera el límite", async () => {
    const doc = await insertTask();

    const response = await put(
      doc._id.toHexString(),
      { completed: true },
      { "Content-Length": String(MAX_BODY_BYTES + 1) },
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "El cuerpo de la petición es demasiado grande.",
      code: "PAYLOAD_TOO_LARGE",
    });
    expect(await findTask(doc._id)).toMatchObject({ completed: false });
  });

  it("responde 413 si el cuerpo real (chunked) supera el límite", async () => {
    const doc = await insertTask();
    const id = doc._id.toHexString();
    const big = JSON.stringify({ completed: true, padding: "a".repeat(MAX_BODY_BYTES) });

    const response = await PUT(chunkedRequest(taskUrl(id), [big], "PUT"), routeContext(id));

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "El cuerpo de la petición es demasiado grande.",
      code: "PAYLOAD_TOO_LARGE",
    });
    expect(await findTask(doc._id)).toMatchObject({ completed: false });
  });
});

describe("DELETE /api/tasks/[id]", () => {
  it("elimina la tarea y responde 204 sin cuerpo", async () => {
    const doc = await insertTask();
    const keep = await insertTask({ title: "Se queda" });

    const response = await del(doc._id.toHexString());

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(await findTask(doc._id)).toBeNull();
    expect(await findTask(keep._id)).not.toBeNull();
  });

  it("responde 404 si la tarea no existe", async () => {
    const response = await del(new ObjectId().toHexString());

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "La tarea no existe.", code: "NOT_FOUND" });
  });

  it("responde 404 al borrar dos veces la misma tarea", async () => {
    const doc = await insertTask();
    const id = doc._id.toHexString();

    expect((await del(id)).status).toBe(204);
    const second = await del(id);
    expect(second.status).toBe(404);
    expect(await second.json()).toMatchObject({ code: "NOT_FOUND" });
  });

  it.each(INVALID_IDS)("responde 400 si el id no es válido (%s)", async (_, id) => {
    const response = await del(id);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "El identificador de la tarea no es válido.",
      code: "INVALID_ID",
    });
  });
});
