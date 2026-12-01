import type { ObjectId } from "mongodb";

/** Documento tal y como se guarda en la colección `tasks` de MongoDB. */
export interface TaskDocument {
  _id: ObjectId;
  title: string;
  completed: boolean;
  createdAt: Date;
}

/** Tarea serializada a JSON: es lo que devuelve la API y usa el cliente. */
export interface Task {
  _id: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

/** Campos que el cliente puede enviar al crear una tarea. */
export interface CreateTaskInput {
  title: string;
}

/** Campos que el cliente puede modificar de una tarea existente. */
export interface UpdateTaskInput {
  title?: string;
  completed?: boolean;
}
