"use client";

import { useCallback, useEffect, useState } from "react";
import * as tasksApi from "@/lib/tasks-api";
import type { Task, UpdateTaskInput } from "@/lib/types";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ha ocurrido un error inesperado.";
}

/**
 * Estado de la lista de tareas y operaciones contra la API. La UI se actualiza
 * con la respuesta del servidor (sin recargar la lista completa).
 */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Al incrementarlo se vuelve a ejecutar la carga inicial («Reintentar»).
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const data = await tasksApi.fetchTasks(controller.signal);
        setTasks(data);
        setLoadError(null);
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(getErrorMessage(error));
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [reloadKey]);

  const retryLoad = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }, []);

  const dismissError = useCallback(() => setActionError(null), []);

  /**
   * Ejecuta una operación contra la API. Si tiene éxito aplica `onSuccess`
   * sobre el estado; si falla, muestra `failureMessage` con el detalle del
   * servidor. Devuelve `true` si la operación se completó.
   */
  const runAction = useCallback(
    async <T>(
      failureMessage: string,
      action: () => Promise<T>,
      onSuccess: (result: T) => void,
    ): Promise<boolean> => {
      setActionError(null);
      try {
        onSuccess(await action());
        return true;
      } catch (error) {
        setActionError(`${failureMessage} ${getErrorMessage(error)} Inténtalo de nuevo.`);
        return false;
      }
    },
    [],
  );

  const createTask = useCallback(
    (title: string) =>
      runAction(
        "No se pudo añadir la tarea.",
        () => tasksApi.createTask({ title }),
        (task) => setTasks((current) => [...current, task]),
      ),
    [runAction],
  );

  const updateTask = useCallback(
    (task: Task, changes: UpdateTaskInput) => {
      const failureMessage =
        changes.title !== undefined
          ? `No se pudo renombrar «${task.title}».`
          : `No se pudo marcar «${task.title}» como ${changes.completed ? "completada" : "pendiente"}.`;
      return runAction(
        failureMessage,
        () => tasksApi.updateTask(task._id, changes),
        (updated) =>
          setTasks((current) => current.map((t) => (t._id === updated._id ? updated : t))),
      );
    },
    [runAction],
  );

  const deleteTask = useCallback(
    (task: Task) =>
      runAction(
        `No se pudo eliminar «${task.title}».`,
        () => tasksApi.deleteTask(task._id),
        () => setTasks((current) => current.filter((t) => t._id !== task._id)),
      ),
    [runAction],
  );

  return {
    tasks,
    isLoading,
    loadError,
    actionError,
    retryLoad,
    dismissError,
    createTask,
    updateTask,
    deleteTask,
  };
}
