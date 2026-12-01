"use client";

import { useCallback, useEffect, useState } from "react";
import * as tasksApi from "@/lib/tasks-api";
import type { Task, UpdateTaskInput } from "@/lib/types";
import type { ActionFailure, TaskAction } from "./task-errors";

/**
 * Estado de la lista de tareas y operaciones contra la API. La UI se actualiza
 * con la respuesta del servidor (sin recargar la lista completa).
 *
 * Los errores se guardan sin formatear (`loadError`, `actionError`) para que
 * la interfaz los traduzca al idioma actual en cada render: si el usuario
 * cambia de idioma con un error visible, el mensaje también cambia.
 */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null);
  const [actionError, setActionError] = useState<ActionFailure | null>(null);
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
        setLoadError({ error });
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
   * sobre el estado; si falla, guarda qué operación (`action`) falló y por
   * qué. Devuelve `true` si la operación se completó.
   */
  const runAction = useCallback(
    async <T>(
      failedAction: TaskAction,
      action: () => Promise<T>,
      onSuccess: (result: T) => void,
    ): Promise<boolean> => {
      setActionError(null);
      try {
        onSuccess(await action());
        return true;
      } catch (error) {
        setActionError({ action: failedAction, error });
        return false;
      }
    },
    [],
  );

  const createTask = useCallback(
    (title: string) =>
      runAction(
        { type: "create" },
        () => tasksApi.createTask({ title }),
        (task) => setTasks((current) => [...current, task]),
      ),
    [runAction],
  );

  const updateTask = useCallback(
    (task: Task, changes: UpdateTaskInput) => {
      const failedAction: TaskAction = {
        type:
          changes.title !== undefined ? "rename" : changes.completed ? "complete" : "uncomplete",
        title: task.title,
      };
      return runAction(
        failedAction,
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
        { type: "delete", title: task.title },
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
