import type { ApiErrorCode } from "./api-errors";
import type { CreateTaskInput, UpdateTaskInput } from "./types";

export const TITLE_MAX_LENGTH = 200;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: ApiErrorCode };

const NOT_AN_OBJECT = {
  ok: false,
  error: "El cuerpo de la petición debe ser un objeto JSON.",
  code: "BODY_NOT_OBJECT",
} as const satisfies ValidationResult<never>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Valida un título: debe ser texto, no vacío tras `trim` y con longitud acotada. */
export function validateTitle(value: unknown): ValidationResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: "El título debe ser un texto.", code: "TITLE_NOT_STRING" };
  }
  const title = value.trim();
  if (title.length === 0) {
    return { ok: false, error: "El título no puede estar vacío.", code: "TITLE_EMPTY" };
  }
  if (title.length > TITLE_MAX_LENGTH) {
    return {
      ok: false,
      error: `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
      code: "TITLE_TOO_LONG",
    };
  }
  return { ok: true, data: title };
}

/** Valida el cuerpo de `POST /api/tasks`. Solo se acepta `title`. */
export function parseCreateTaskInput(
  body: unknown,
): ValidationResult<CreateTaskInput> {
  if (!isPlainObject(body)) {
    return NOT_AN_OBJECT;
  }
  const title = validateTitle(body.title);
  return title.ok ? { ok: true, data: { title: title.data } } : title;
}

/**
 * Valida el cuerpo de `PUT /api/tasks/[id]`. Lista blanca: solo `title` y
 * `completed`; cualquier otro campo se ignora. Debe venir al menos uno válido.
 */
export function parseUpdateTaskInput(
  body: unknown,
): ValidationResult<UpdateTaskInput> {
  if (!isPlainObject(body)) {
    return NOT_AN_OBJECT;
  }

  const changes: UpdateTaskInput = {};

  if (body.title !== undefined) {
    const title = validateTitle(body.title);
    if (!title.ok) return title;
    changes.title = title.data;
  }

  if (body.completed !== undefined) {
    if (typeof body.completed !== "boolean") {
      return {
        ok: false,
        error: "El campo «completed» debe ser booleano.",
        code: "COMPLETED_NOT_BOOLEAN",
      };
    }
    changes.completed = body.completed;
  }

  if (Object.keys(changes).length === 0) {
    return {
      ok: false,
      error: "Indica al menos un campo a actualizar: «title» o «completed».",
      code: "NO_VALID_FIELDS",
    };
  }

  return { ok: true, data: changes };
}
