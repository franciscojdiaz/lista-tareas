import { API_MESSAGE_LOCALE } from "@/lib/api-errors";
import { format, type Dictionary } from "@/lib/i18n";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import { ApiError } from "@/lib/tasks-api";

/** Operación sobre una tarea que puede fallar; da contexto al mensaje de error. */
export type TaskAction =
  | { type: "create" }
  | { type: "rename" | "complete" | "uncomplete" | "delete"; title: string };

export interface ActionFailure {
  action: TaskAction;
  error: unknown;
}

/**
 * Traduce un error del cliente de la API al idioma de la interfaz. Usa el
 * `code` de la API; si no lo conoce, muestra el mensaje que envió el servidor
 * cuando está en el idioma de la interfaz (español) y, si no, uno genérico.
 */
export function describeError(t: Dictionary, error: unknown): string {
  if (!(error instanceof ApiError)) return t.errors.unknown;

  switch (error.code) {
    case null:
      return t.locale === API_MESSAGE_LOCALE ? error.message : t.errors.unknown;
    case "NETWORK_ERROR":
      return t.errors.network;
    case "UNEXPECTED_RESPONSE":
      return format(t.errors.unexpectedResponse, { status: error.status });
    default:
      return format(t.errors.api[error.code], { max: TITLE_MAX_LENGTH });
  }
}

function describeAction(t: Dictionary, action: TaskAction): string {
  switch (action.type) {
    case "create":
      return t.actions.createFailed;
    case "rename":
      return format(t.actions.renameFailed, { title: action.title });
    case "complete":
      return format(t.actions.completeFailed, { title: action.title });
    case "uncomplete":
      return format(t.actions.uncompleteFailed, { title: action.title });
    case "delete":
      return format(t.actions.deleteFailed, { title: action.title });
  }
}

/**
 * Indica si reintentar tiene sentido: fallos de red, respuestas inesperadas,
 * errores internos del servidor y errores desconocidos. Los errores de
 * validación o una tarea que ya no existe no se arreglan reintentando.
 */
export function isTransientError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return (
    error.code === null ||
    error.code === "NETWORK_ERROR" ||
    error.code === "UNEXPECTED_RESPONSE" ||
    error.code === "INTERNAL_ERROR"
  );
}

/** Mensaje completo de una operación fallida: qué falló, por qué y, si procede, qué hacer. */
export function describeActionFailure(t: Dictionary, failure: ActionFailure): string {
  const message = `${describeAction(t, failure.action)} ${describeError(t, failure.error)}`;
  return isTransientError(failure.error) ? `${message} ${t.actions.tryAgain}` : message;
}
