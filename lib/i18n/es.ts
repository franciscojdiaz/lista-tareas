import type { ApiErrorCode } from "../api-errors";
import type { Locale } from "./config";

// Diccionario en español: es la fuente de verdad. Su forma define el tipo
// `Dictionary`, así que cualquier clave que falte (o sobre) en otro idioma es
// un error de TypeScript. Los valores entre llaves (`{title}`) se interpolan
// con `format()`.

const es = {
  /** Idioma del diccionario (p. ej. para saber si coincide con el de la API). */
  locale: "es" as Locale,
  metadata: {
    title: "Lista de tareas",
    description: "Gestor de tareas sencillo hecho con Next.js y MongoDB.",
  },
  page: {
    title: "Lista de tareas",
    subtitle: "Crea, completa, edita y elimina tus tareas.",
  },
  preferences: {
    label: "Preferencias",
    switchToDark: "Activar modo oscuro",
    switchToLight: "Activar modo claro",
    themeToggleTitle: "Cambiar entre modo claro y oscuro",
    language: "Idioma",
  },
  taskList: {
    newTaskLabel: "Nueva tarea",
    newTaskPlaceholder: "¿Qué tienes que hacer?",
    add: "Añadir",
    adding: "Añadiendo…",
    close: "Cerrar",
    loading: "Cargando tareas…",
    loadFailed: "No se pudieron cargar las tareas.",
    retry: "Reintentar",
    emptyTitle: "Aún no hay tareas",
    emptyHint: "Escribe la primera en el campo de arriba y pulsa «Añadir».",
    listLabel: "Tareas",
  },
  taskItem: {
    completedLabel: "Marcar «{title}» como completada",
    editInputLabel: "Nuevo título para «{title}»",
    editHint: "Pulsa Intro para guardar o Escape para cancelar.",
    save: "Guardar",
    saving: "Guardando…",
    cancel: "Cancelar",
    edit: "Editar",
    editLabel: "Editar «{title}»",
    delete: "Eliminar",
    deleting: "Eliminando…",
    deleteLabel: "Eliminar «{title}»",
    confirmDeleteLabel: "¿Eliminar «{title}»?",
  },
  actions: {
    createFailed: "No se pudo añadir la tarea.",
    renameFailed: "No se pudo cambiar el título de «{title}».",
    completeFailed: "No se pudo marcar «{title}» como completada.",
    uncompleteFailed: "No se pudo marcar «{title}» como pendiente.",
    deleteFailed: "No se pudo eliminar «{title}».",
    tryAgain: "Inténtalo de nuevo.",
  },
  errors: {
    api: {
      TITLE_NOT_STRING: "El título debe ser un texto.",
      TITLE_EMPTY: "El título no puede estar vacío.",
      TITLE_TOO_LONG: "El título no puede superar los {max} caracteres.",
      BODY_NOT_OBJECT: "El cuerpo de la petición debe ser un objeto JSON.",
      COMPLETED_NOT_BOOLEAN: "El campo «completed» debe ser booleano.",
      NO_VALID_FIELDS: "Indica al menos un campo a actualizar: «title» o «completed».",
      INVALID_JSON: "El cuerpo de la petición debe ser JSON válido.",
      UNSUPPORTED_MEDIA_TYPE: "El cuerpo debe enviarse como application/json.",
      PAYLOAD_TOO_LARGE: "El cuerpo de la petición es demasiado grande.",
      INVALID_ID: "El identificador de la tarea no es válido.",
      NOT_FOUND: "Esta tarea ya no existe; puede que se eliminara en otra pestaña.",
      INTERNAL_ERROR: "Algo ha fallado en el servidor.",
    } satisfies Record<ApiErrorCode, string>,
    network: "No se pudo conectar con el servidor.",
    unexpectedResponse: "Error inesperado del servidor (código {status}).",
    unknown: "Ha ocurrido un error inesperado.",
  },
};

export type Dictionary = typeof es;

export default es;
