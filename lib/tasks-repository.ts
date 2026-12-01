import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import type { Task, TaskDocument, UpdateTaskInput } from "./types";

// Acceso a datos de la colección `tasks`. Solo debe importarse desde el
// servidor (route handlers), nunca desde un Client Component.

const COLLECTION_NAME = "tasks";

async function getTasksCollection() {
  const db = await getDb();
  return db.collection<TaskDocument>(COLLECTION_NAME);
}

/** Convierte un documento de MongoDB en un objeto serializable a JSON. */
function toTask(doc: TaskDocument): Task {
  return {
    _id: doc._id.toHexString(),
    title: doc.title,
    completed: doc.completed,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Convierte el id recibido en la URL a `ObjectId`. Devuelve `null` si no es
 * un ObjectId de 24 caracteres hexadecimales (`ObjectId.isValid` por sí solo
 * también acepta cualquier cadena de 12 caracteres).
 */
export function parseTaskId(id: string): ObjectId | null {
  return id.length === 24 && ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export async function listTasks(): Promise<Task[]> {
  const tasks = await getTasksCollection();
  const docs = await tasks.find().sort({ createdAt: 1, _id: 1 }).toArray();
  return docs.map(toTask);
}

export async function createTask(title: string): Promise<Task> {
  const tasks = await getTasksCollection();
  // Generamos el `_id` aquí (igual que haría el driver) para que el documento
  // cumpla el tipo `TaskDocument` y poder devolverlo sin volver a consultarlo.
  const doc: TaskDocument = {
    _id: new ObjectId(),
    title,
    completed: false,
    createdAt: new Date(),
  };
  await tasks.insertOne(doc);
  return toTask(doc);
}

/** Actualiza solo los campos permitidos. Devuelve `null` si la tarea no existe. */
export async function updateTask(
  id: ObjectId,
  changes: UpdateTaskInput,
): Promise<Task | null> {
  const $set: UpdateTaskInput = {};
  if (changes.title !== undefined) $set.title = changes.title;
  if (changes.completed !== undefined) $set.completed = changes.completed;

  const tasks = await getTasksCollection();
  const updated = await tasks.findOneAndUpdate(
    { _id: id },
    { $set },
    { returnDocument: "after" },
  );
  return updated ? toTask(updated) : null;
}

/** Elimina la tarea. Devuelve `false` si no existía. */
export async function deleteTask(id: ObjectId): Promise<boolean> {
  const tasks = await getTasksCollection();
  const { deletedCount } = await tasks.deleteOne({ _id: id });
  return deletedCount === 1;
}
