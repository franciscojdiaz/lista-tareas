import { describe, expect, it } from "vitest";
import {
  TITLE_MAX_LENGTH,
  parseCreateTaskInput,
  parseUpdateTaskInput,
  validateTitle,
} from "@/lib/task-validation";

describe("validateTitle", () => {
  it("acepta un título normal y lo devuelve recortado", () => {
    expect(validateTitle("  Comprar pan  ")).toEqual({ ok: true, data: "Comprar pan" });
  });

  it.each([
    ["número", 42],
    ["null", null],
    ["undefined", undefined],
    ["booleano", true],
    ["objeto", { title: "x" }],
    ["array", ["x"]],
  ])("rechaza un título que no es texto (%s)", (_, value) => {
    expect(validateTitle(value)).toEqual({
      ok: false,
      error: "El título debe ser un texto.",
      code: "TITLE_NOT_STRING",
    });
  });

  it.each([
    ["cadena vacía", ""],
    ["solo espacios", "   "],
    ["tabuladores y saltos de línea", "\t\n  \r\n"],
  ])("rechaza un título vacío tras recortar (%s)", (_, value) => {
    expect(validateTitle(value)).toEqual({
      ok: false,
      error: "El título no puede estar vacío.",
      code: "TITLE_EMPTY",
    });
  });

  it(`acepta exactamente ${TITLE_MAX_LENGTH} caracteres`, () => {
    const title = "a".repeat(TITLE_MAX_LENGTH);
    expect(validateTitle(title)).toEqual({ ok: true, data: title });
  });

  it(`rechaza ${TITLE_MAX_LENGTH + 1} caracteres`, () => {
    expect(validateTitle("a".repeat(TITLE_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
      code: "TITLE_TOO_LONG",
    });
  });

  it("mide la longitud después de recortar los espacios", () => {
    const title = "a".repeat(TITLE_MAX_LENGTH);
    expect(validateTitle(`   ${title}   `)).toEqual({ ok: true, data: title });
  });
});

describe("parseCreateTaskInput", () => {
  it("devuelve solo el título recortado e ignora otros campos", () => {
    expect(parseCreateTaskInput({ title: " Leer ", completed: true, _id: "x" })).toEqual({
      ok: true,
      data: { title: "Leer" },
    });
  });

  it.each([
    ["null", null],
    ["array", [{ title: "x" }]],
    ["texto", "Leer"],
    ["número", 1],
  ])("rechaza un cuerpo que no es un objeto (%s)", (_, body) => {
    expect(parseCreateTaskInput(body)).toEqual({
      ok: false,
      error: "El cuerpo de la petición debe ser un objeto JSON.",
      code: "BODY_NOT_OBJECT",
    });
  });

  it("rechaza un objeto sin título", () => {
    expect(parseCreateTaskInput({})).toEqual({
      ok: false,
      error: "El título debe ser un texto.",
      code: "TITLE_NOT_STRING",
    });
  });

  it("propaga el error de un título vacío", () => {
    expect(parseCreateTaskInput({ title: "  " })).toEqual({
      ok: false,
      error: "El título no puede estar vacío.",
      code: "TITLE_EMPTY",
    });
  });
});

describe("parseUpdateTaskInput", () => {
  it("acepta solo el título, recortado", () => {
    expect(parseUpdateTaskInput({ title: "  Nuevo  " })).toEqual({
      ok: true,
      data: { title: "Nuevo" },
    });
  });

  it.each([true, false])("acepta solo completed=%s", (completed) => {
    expect(parseUpdateTaskInput({ completed })).toEqual({ ok: true, data: { completed } });
  });

  it("acepta título y completed a la vez", () => {
    expect(parseUpdateTaskInput({ title: "x", completed: true })).toEqual({
      ok: true,
      data: { title: "x", completed: true },
    });
  });

  it("ignora los campos fuera de la lista blanca", () => {
    expect(
      parseUpdateTaskInput({
        title: "x",
        _id: "507f1f77bcf86cd799439011",
        createdAt: "2000-01-01",
        $set: { completed: true },
        extra: 1,
      }),
    ).toEqual({ ok: true, data: { title: "x" } });
  });

  it.each([
    ["objeto vacío", {}],
    ["solo campos desconocidos", { foo: "bar", $set: { title: "x" } }],
    ["campos explícitamente undefined", { title: undefined, completed: undefined }],
  ])("rechaza un cuerpo sin campos actualizables (%s)", (_, body) => {
    expect(parseUpdateTaskInput(body)).toEqual({
      ok: false,
      error: "Indica al menos un campo a actualizar: «title» o «completed».",
      code: "NO_VALID_FIELDS",
    });
  });

  it.each([
    ["texto", "true"],
    ["número", 1],
    ["null", null],
  ])("rechaza completed no booleano (%s)", (_, completed) => {
    expect(parseUpdateTaskInput({ completed })).toEqual({
      ok: false,
      error: "El campo «completed» debe ser booleano.",
      code: "COMPLETED_NOT_BOOLEAN",
    });
  });

  it("rechaza un título inválido aunque completed sea válido", () => {
    expect(parseUpdateTaskInput({ title: "   ", completed: true })).toEqual({
      ok: false,
      error: "El título no puede estar vacío.",
      code: "TITLE_EMPTY",
    });
  });

  it("rechaza title: null como título no textual", () => {
    expect(parseUpdateTaskInput({ title: null })).toEqual({
      ok: false,
      error: "El título debe ser un texto.",
      code: "TITLE_NOT_STRING",
    });
  });

  it.each([
    ["null", null],
    ["array", []],
    ["texto", "x"],
  ])("rechaza un cuerpo que no es un objeto (%s)", (_, body) => {
    expect(parseUpdateTaskInput(body)).toEqual({
      ok: false,
      error: "El cuerpo de la petición debe ser un objeto JSON.",
      code: "BODY_NOT_OBJECT",
    });
  });
});
