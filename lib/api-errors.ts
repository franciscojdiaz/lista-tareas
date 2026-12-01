// Códigos estables de error de la API. Se comparten entre servidor y cliente:
// la API los devuelve en `{ error, code }` y el cliente los traduce al idioma
// de la interfaz. Debe seguir libre de importaciones de servidor.

export const API_ERROR_CODES = [
  "TITLE_NOT_STRING",
  "TITLE_EMPTY",
  "TITLE_TOO_LONG",
  "BODY_NOT_OBJECT",
  "COMPLETED_NOT_BOOLEAN",
  "NO_VALID_FIELDS",
  "INVALID_JSON",
  "UNSUPPORTED_MEDIA_TYPE",
  "PAYLOAD_TOO_LARGE",
  "INVALID_ID",
  "NOT_FOUND",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && (API_ERROR_CODES as readonly string[]).includes(value);
}

/** Idioma del campo `error` de las respuestas de la API. */
export const API_MESSAGE_LOCALE = "es";

/** Cuerpo de todas las respuestas de error de la API. */
export interface ApiErrorBody {
  /** Mensaje en español (compatibilidad con clientes que no usan `code`). */
  error: string;
  code: ApiErrorCode;
}
