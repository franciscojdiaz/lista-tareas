import type { Dictionary } from "./es";

// Diccionario en inglés. El tipo `Dictionary` (forma de `es.ts`) obliga a
// tener exactamente las mismas claves.

const en: Dictionary = {
  locale: "en",
  metadata: {
    title: "Task List",
    description: "A simple task manager built with Next.js and MongoDB.",
  },
  page: {
    title: "Task List",
    subtitle: "Create, complete, edit and delete your tasks.",
  },
  preferences: {
    label: "Preferences",
    switchToDark: "Switch to dark mode",
    switchToLight: "Switch to light mode",
    themeToggleTitle: "Toggle light and dark mode",
    language: "Language",
  },
  taskList: {
    newTaskLabel: "New task",
    newTaskPlaceholder: "What do you need to do?",
    add: "Add",
    adding: "Adding…",
    close: "Close",
    loading: "Loading tasks…",
    loadFailed: "Couldn't load your tasks.",
    retry: "Retry",
    emptyTitle: "No tasks yet",
    emptyHint: "Add your first task using the field above.",
    listLabel: "Tasks",
  },
  taskItem: {
    completedLabel: "Mark “{title}” as complete",
    editInputLabel: "New title for “{title}”",
    editHint: "Press Enter to save or Escape to cancel.",
    save: "Save",
    saving: "Saving…",
    cancel: "Cancel",
    edit: "Edit",
    editLabel: "Edit “{title}”",
    delete: "Delete",
    deleting: "Deleting…",
    deleteLabel: "Delete “{title}”",
    confirmDeleteLabel: "Delete “{title}”?",
  },
  actions: {
    createFailed: "Couldn't add the task.",
    renameFailed: "Couldn't update the title of “{title}”.",
    completeFailed: "Couldn't mark “{title}” as complete.",
    uncompleteFailed: "Couldn't mark “{title}” as incomplete.",
    deleteFailed: "Couldn't delete “{title}”.",
    tryAgain: "Please try again.",
  },
  errors: {
    api: {
      TITLE_NOT_STRING: "The title must be text.",
      TITLE_EMPTY: "The title can't be empty.",
      TITLE_TOO_LONG: "The title can't be longer than {max} characters.",
      BODY_NOT_OBJECT: "The request body must be a JSON object.",
      COMPLETED_NOT_BOOLEAN: "The “completed” field must be a boolean.",
      NO_VALID_FIELDS: "Provide at least one field to update: “title” or “completed”.",
      INVALID_JSON: "The request body must be valid JSON.",
      UNSUPPORTED_MEDIA_TYPE: "The body must be sent as application/json.",
      PAYLOAD_TOO_LARGE: "The request body is too large.",
      INVALID_ID: "The task ID isn't valid.",
      NOT_FOUND: "This task no longer exists. It may have been deleted in another tab.",
      INTERNAL_ERROR: "Something went wrong on the server.",
    },
    network: "Couldn't connect to the server.",
    unexpectedResponse: "Unexpected server error (status {status}).",
    unknown: "An unexpected error occurred.",
  },
};

export default en;
