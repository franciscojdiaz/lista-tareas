"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { TITLE_MAX_LENGTH } from "@/lib/task-validation";
import type { Task } from "@/lib/types";
import { useTranslations } from "./I18nProvider";
import TaskItem, { taskCheckboxId } from "./TaskItem";
import { describeActionFailure, describeError } from "./task-errors";
import { useTasks } from "./useTasks";

const NEW_TASK_INPUT_ID = "new-task-title";

const secondaryButtonClass =
  "min-h-11 rounded-md border border-zinc-500 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:min-h-9 dark:text-zinc-200 dark:hover:bg-zinc-800";

export default function TaskList() {
  const t = useTranslations();
  const {
    tasks,
    isLoading,
    loadError,
    actionError,
    retryLoad,
    dismissError,
    createTask,
    updateTask,
    deleteTask,
  } = useTasks();

  const [newTitle, setNewTitle] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const newTitleInputRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  // Id del elemento que debe recibir el foco cuando cambie la lista (tras borrar).
  const pendingFocusIdRef = useRef<string | null>(null);

  // Hace visible la alerta si aparece fuera de la zona visible.
  useEffect(() => {
    if (actionError) alertRef.current?.scrollIntoView({ block: "nearest" });
  }, [actionError]);

  // Tras eliminar, el foco pasa a la tarea vecina (o al campo «Nueva tarea»).
  useEffect(() => {
    const id = pendingFocusIdRef.current;
    if (!id) return;
    pendingFocusIdRef.current = null;
    document.getElementById(id)?.focus();
  }, [tasks]);

  const trimmedTitle = newTitle.trim();
  const canCreate = trimmedTitle.length > 0 && !isCreating;

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;

    setIsCreating(true);
    const ok = await createTask(trimmedTitle);
    if (ok) setNewTitle("");
    setIsCreating(false);
    newTitleInputRef.current?.focus();
  }

  async function handleDelete(task: Task): Promise<boolean> {
    const index = tasks.findIndex((t) => t._id === task._id);
    const neighbour = tasks[index + 1] ?? tasks[index - 1];
    // Se fija antes de borrar para que esté listo cuando se actualice la lista.
    pendingFocusIdRef.current = neighbour ? taskCheckboxId(neighbour._id) : NEW_TASK_INPUT_ID;
    const ok = await deleteTask(task);
    if (!ok) pendingFocusIdRef.current = null;
    return ok;
  }

  function handleDismissError() {
    dismissError();
    newTitleInputRef.current?.focus();
  }

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <form
        onSubmit={handleCreate}
        className="border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800"
      >
        <label
          htmlFor={NEW_TASK_INPUT_ID}
          className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          {t.taskList.newTaskLabel}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            ref={newTitleInputRef}
            id={NEW_TASK_INPUT_ID}
            type="text"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            maxLength={TITLE_MAX_LENGTH}
            placeholder={t.taskList.newTaskPlaceholder}
            autoComplete="off"
            className="min-h-11 min-w-0 flex-1 rounded-md border border-zinc-500 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={!canCreate}
            className="min-h-11 rounded-md bg-blue-600 px-4 py-2 text-base font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:text-zinc-950 dark:hover:bg-blue-400"
          >
            {isCreating ? t.taskList.adding : t.taskList.add}
          </button>
        </div>
      </form>

      {actionError && (
        <div
          ref={alertRef}
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800 sm:px-5 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          <p>{describeActionFailure(t, actionError)}</p>
          <button
            type="button"
            onClick={handleDismissError}
            className="min-h-11 shrink-0 px-2 font-medium underline underline-offset-2 hover:no-underline sm:min-h-9"
          >
            {t.taskList.close}
          </button>
        </div>
      )}

      {isLoading ? (
        <>
          <p role="status" className="sr-only">
            {t.taskList.loading}
          </p>
          <ul aria-hidden="true" className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {["w-3/4", "w-1/2", "w-2/3"].map((width) => (
              <li key={width} className="flex animate-pulse items-center gap-3 px-4 py-4 sm:px-5">
                <div className="size-5 shrink-0 rounded bg-zinc-200 dark:bg-zinc-700" />
                <div className={`h-4 rounded bg-zinc-200 dark:bg-zinc-700 ${width}`} />
              </li>
            ))}
          </ul>
        </>
      ) : loadError ? (
        <div role="alert" className="px-4 py-10 text-center sm:px-5">
          <p className="text-red-700 dark:text-red-300">
            {t.taskList.loadFailed} {describeError(t, loadError.error)}
          </p>
          <button type="button" onClick={retryLoad} className={`mt-3 ${secondaryButtonClass}`}>
            {t.taskList.retry}
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="px-4 py-10 text-center sm:px-5">
          <p className="font-medium text-zinc-900 dark:text-zinc-100">{t.taskList.emptyTitle}</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {t.taskList.emptyHint}
          </p>
        </div>
      ) : (
        <ul aria-label={t.taskList.listLabel} className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {tasks.map((task) => (
            <TaskItem
              key={task._id}
              task={task}
              onUpdate={updateTask}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
