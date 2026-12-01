import { describe, expect, it } from "vitest";
import {
  describeActionFailure,
  describeError,
  isTransientError,
} from "@/app/components/task-errors";
import { API_ERROR_CODES } from "@/lib/api-errors";
import { getDictionary } from "@/lib/i18n";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import { ApiError } from "@/lib/tasks-api";

const es = getDictionary("es");
const en = getDictionary("en");

describe("describeError", () => {
  it.each([
    ["es", es, "NOT_FOUND", "Esta tarea ya no existe; puede que se eliminara en otra pestaña."],
    ["en", en, "NOT_FOUND", "This task no longer exists. It may have been deleted in another tab."],
    ["es", es, "INVALID_ID", "El identificador de la tarea no es válido."],
    ["en", en, "INVALID_ID", "The task ID isn't valid."],
    ["es", es, "INTERNAL_ERROR", "Algo ha fallado en el servidor."],
    ["en", en, "INTERNAL_ERROR", "Something went wrong on the server."],
    ["en", en, "PAYLOAD_TOO_LARGE", "The request body is too large."],
  ] as const)("traduce por code en %s (%s)", (_, t, code, expected) => {
    // El mensaje del servidor es irrelevante: manda el código.
    const error = new ApiError("mensaje del servidor", code, 400);
    expect(describeError(t, error)).toBe(expected);
  });

  it("traduce cada código de la API sin dejar marcadores sin rellenar", () => {
    for (const t of [es, en]) {
      for (const code of API_ERROR_CODES) {
        const message = describeError(t, new ApiError("x", code, 400));
        expect(message).toBe(message.trim());
        expect(message).not.toMatch(/\{\w+\}/);
        expect(message).not.toBe("x");
      }
    }
  });

  it("interpola max en TITLE_TOO_LONG", () => {
    const error = new ApiError("El título no puede superar los 200 caracteres.", "TITLE_TOO_LONG", 400);

    expect(describeError(en, error)).toBe(
      `The title can't be longer than ${TITLE_MAX_LENGTH} characters.`,
    );
    expect(describeError(es, error)).toBe(
      `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
    );
  });

  it("con code desconocido (null) usa el mensaje del servidor en español y uno genérico en inglés", () => {
    // El servidor siempre responde en español: en inglés no se mezcla idioma.
    const error = new ApiError("Mensaje que solo conoce el servidor.", null, 418);

    expect(describeError(es, error)).toBe("Mensaje que solo conoce el servidor.");
    expect(describeError(en, error)).toBe("An unexpected error occurred.");
  });

  it("traduce el fallo de red", () => {
    const error = new ApiError("No se pudo conectar con el servidor.", "NETWORK_ERROR", 0);

    expect(describeError(en, error)).toBe("Couldn't connect to the server.");
    expect(describeError(es, error)).toBe("No se pudo conectar con el servidor.");
  });

  it("traduce la respuesta inesperada con el status HTTP", () => {
    const error = new ApiError("Error inesperado del servidor (código 502).", "UNEXPECTED_RESPONSE", 502);

    expect(describeError(en, error)).toBe("Unexpected server error (status 502).");
    expect(describeError(es, error)).toBe("Error inesperado del servidor (código 502).");
  });

  it.each([
    ["un Error genérico", new Error("boom")],
    ["un TypeError", new TypeError("Failed to fetch")],
    ["un valor que no es un error", "boom"],
    ["undefined", undefined],
  ])("usa el mensaje genérico para %s", (_, error) => {
    expect(describeError(en, error)).toBe("An unexpected error occurred.");
    expect(describeError(es, error)).toBe("Ha ocurrido un error inesperado.");
  });
});

describe("describeActionFailure", () => {
  const notFound = new ApiError("La tarea no existe.", "NOT_FOUND", 404);

  it.each([
    [{ type: "create" } as const, "Couldn't add the task."],
    [{ type: "rename", title: "Leer" } as const, "Couldn't update the title of “Leer”."],
    [{ type: "complete", title: "Leer" } as const, "Couldn't mark “Leer” as complete."],
    [{ type: "uncomplete", title: "Leer" } as const, "Couldn't mark “Leer” as incomplete."],
    [{ type: "delete", title: "Leer" } as const, "Couldn't delete “Leer”."],
  ])("compone qué falló y por qué en inglés (%o)", (action, what) => {
    expect(describeActionFailure(en, { action, error: notFound })).toBe(
      `${what} This task no longer exists. It may have been deleted in another tab.`,
    );
  });

  it("compone el mensaje en español", () => {
    expect(
      describeActionFailure(es, { action: { type: "delete", title: "Leer" }, error: notFound }),
    ).toBe("No se pudo eliminar «Leer». Esta tarea ya no existe; puede que se eliminara en otra pestaña.");
  });

  it("no interpreta marcadores dentro del título de la tarea", () => {
    expect(
      describeActionFailure(en, { action: { type: "delete", title: "{max}" }, error: notFound }),
    ).toBe("Couldn't delete “{max}”. This task no longer exists. It may have been deleted in another tab.");
  });

  describe("sugiere reintentar solo si el error es transitorio", () => {
    const action = { type: "delete", title: "Leer" } as const;

    it.each([
      ["fallo de red", new ApiError("x", "NETWORK_ERROR", 0), "Couldn't connect to the server."],
      [
        "respuesta inesperada",
        new ApiError("x", "UNEXPECTED_RESPONSE", 502),
        "Unexpected server error (status 502).",
      ],
      ["error interno", new ApiError("x", "INTERNAL_ERROR", 500), "Something went wrong on the server."],
      ["code desconocido", new ApiError("x", null, 503), "An unexpected error occurred."],
      ["error que no es ApiError", new TypeError("boom"), "An unexpected error occurred."],
    ])("%s → añade «Please try again.»", (_, error, why) => {
      expect(isTransientError(error)).toBe(true);
      expect(describeActionFailure(en, { action, error })).toBe(
        `Couldn't delete “Leer”. ${why} Please try again.`,
      );
    });

    it("en español añade «Inténtalo de nuevo.» y conserva el mensaje del servidor sin code", () => {
      const error = new ApiError("Servicio en mantenimiento.", null, 503);
      expect(describeActionFailure(es, { action, error })).toBe(
        "No se pudo eliminar «Leer». Servicio en mantenimiento. Inténtalo de nuevo.",
      );
    });

    it.each(API_ERROR_CODES.filter((code) => code !== "INTERNAL_ERROR"))(
      "%s no es transitorio → sin sugerencia de reintento",
      (code) => {
        const error = new ApiError("x", code, 400);
        expect(isTransientError(error)).toBe(false);
        expect(describeActionFailure(es, { action, error })).not.toContain("Inténtalo de nuevo");
        expect(describeActionFailure(en, { action, error })).not.toContain("Please try again");
      },
    );
  });
});
