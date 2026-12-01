"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { format } from "@/lib/i18n";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import type { Task, UpdateTaskInput } from "@/lib/types";
import { useTranslations } from "./I18nProvider";

interface TaskItemProps {
  task: Task;
  /** Devuelve `true` si la API confirmó el cambio. */
  onUpdate: (task: Task, changes: UpdateTaskInput) => Promise<boolean>;
  /** Devuelve `true` si la API confirmó el borrado. */
  onDelete: (task: Task) => Promise<boolean>;
}

/** Id de la casilla de una tarea; lo usa la lista para mover el foco. */
export function taskCheckboxId(taskId: string): string {
  return `task-${taskId}`;
}

const iconButtonClass =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 sm:size-9 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

const primaryButtonClass =
  "min-h-11 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50 sm:min-h-9 dark:bg-blue-500 dark:text-zinc-950 dark:hover:bg-blue-400";

const dangerButtonClass =
  "min-h-11 rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 sm:min-h-9 dark:bg-red-500 dark:text-zinc-950 dark:hover:bg-red-400";

const secondaryButtonClass =
  "min-h-11 rounded-md border border-zinc-500 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:min-h-9 dark:text-zinc-200 dark:hover:bg-zinc-800";

type Mode = "view" | "editing" | "confirmingDelete";

export default function TaskItem({ task, onUpdate, onDelete }: TaskItemProps) {
  const t = useTranslations();
  const withTitle = (template: string) => format(template, { title: task.title });
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState(task.title);
  const [isBusy, setIsBusy] = useState(false);

  const editButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  // Botón al que devolver el foco al volver al modo normal, para que quien
  // navega con teclado no pierda su posición en la lista. Se guarda el objeto
  // ref (no el elemento) porque el botón está desmontado fuera del modo normal
  // y React solo lo vuelve a asignar al re-montarlo.
  const restoreFocusRef = useRef<RefObject<HTMLButtonElement | null> | null>(null);

  useEffect(() => {
    if (mode === "view" && restoreFocusRef.current) {
      restoreFocusRef.current.current?.focus();
      restoreFocusRef.current = null;
    }
  }, [mode]);

  const checkboxId = taskCheckboxId(task._id);
  const trimmedDraft = draft.trim();

  function backToView(focusTarget: RefObject<HTMLButtonElement | null>) {
    restoreFocusRef.current = focusTarget;
    setMode("view");
  }

  function startEditing() {
    if (isBusy) return;
    setDraft(task.title);
    setMode("editing");
  }

  async function handleToggle() {
    if (isBusy) return;
    setIsBusy(true);
    await onUpdate(task, { completed: !task.completed });
    setIsBusy(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy || trimmedDraft.length === 0) return;
    if (trimmedDraft === task.title) {
      backToView(editButtonRef);
      return;
    }

    setIsBusy(true);
    const ok = await onUpdate(task, { title: trimmedDraft });
    setIsBusy(false);
    // Si falla seguimos en modo edición para que el usuario pueda reintentar.
    if (ok) backToView(editButtonRef);
  }

  function handleEditKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      backToView(editButtonRef);
    }
  }

  function handleConfirmKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && !isBusy) {
      event.preventDefault();
      backToView(deleteButtonRef);
    }
  }

  async function handleConfirmDelete() {
    if (isBusy) return;
    setIsBusy(true);
    const ok = await onDelete(task);
    // Si se borró, el componente se desmonta; solo restauramos si falló.
    if (!ok) setIsBusy(false);
  }

  return (
    <li
      aria-busy={isBusy}
      className={`flex items-center gap-3 px-4 py-3 transition-opacity sm:px-5 ${isBusy ? "opacity-60" : ""}`}
    >
      <input
        id={checkboxId}
        type="checkbox"
        checked={task.completed}
        onChange={handleToggle}
        aria-disabled={isBusy}
        // En modo edición el <label> no se renderiza: damos nombre accesible.
        aria-label={mode === "editing" ? withTitle(t.taskItem.completedLabel) : undefined}
        className="size-5 shrink-0 cursor-pointer accent-blue-600 dark:accent-blue-500"
      />

      {mode === "editing" ? (
        <form onSubmit={handleSave} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleEditKeyDown}
            onFocus={(event) => event.currentTarget.select()}
            maxLength={TITLE_MAX_LENGTH}
            aria-label={withTitle(t.taskItem.editInputLabel)}
            aria-describedby={`${checkboxId}-hint`}
            autoFocus
            className="min-h-11 min-w-0 flex-1 basis-48 rounded-md border border-zinc-500 bg-white px-3 py-1.5 text-base text-zinc-900 sm:min-h-9 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <span id={`${checkboxId}-hint`} className="sr-only">
            {t.taskItem.editHint}
          </span>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={trimmedDraft.length === 0}
              aria-disabled={isBusy}
              className={primaryButtonClass}
            >
              {isBusy ? t.taskItem.saving : t.taskItem.save}
            </button>
            <button
              type="button"
              onClick={() => backToView(editButtonRef)}
              className={secondaryButtonClass}
            >
              {t.taskItem.cancel}
            </button>
          </div>
        </form>
      ) : (
        <>
          <label
            htmlFor={checkboxId}
            className={`min-w-0 flex-1 cursor-pointer break-words ${
              task.completed
                ? "text-zinc-500 line-through dark:text-zinc-400"
                : "text-zinc-900 dark:text-zinc-100"
            }`}
          >
            {task.title}
          </label>

          {mode === "confirmingDelete" ? (
            <div
              role="group"
              aria-label={withTitle(t.taskItem.confirmDeleteLabel)}
              onKeyDown={handleConfirmKeyDown}
              className="flex shrink-0 gap-2"
            >
              <button
                type="button"
                onClick={handleConfirmDelete}
                aria-disabled={isBusy}
                className={dangerButtonClass}
              >
                {isBusy ? t.taskItem.deleting : t.taskItem.delete}
              </button>
              <button
                type="button"
                onClick={() => backToView(deleteButtonRef)}
                aria-disabled={isBusy}
                autoFocus
                className={secondaryButtonClass}
              >
                {t.taskItem.cancel}
              </button>
            </div>
          ) : (
            <>
              <button
                ref={editButtonRef}
                type="button"
                onClick={startEditing}
                aria-disabled={isBusy}
                aria-label={withTitle(t.taskItem.editLabel)}
                title={t.taskItem.edit}
                className={iconButtonClass}
              >
                <PencilIcon />
              </button>
              <button
                ref={deleteButtonRef}
                type="button"
                onClick={() => !isBusy && setMode("confirmingDelete")}
                aria-disabled={isBusy}
                aria-label={withTitle(t.taskItem.deleteLabel)}
                title={t.taskItem.delete}
                className={`${iconButtonClass} hover:text-red-600 dark:hover:text-red-400`}
              >
                <TrashIcon />
              </button>
            </>
          )}
        </>
      )}
    </li>
  );
}

function PencilIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
