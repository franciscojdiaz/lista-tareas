import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import type { TaskDocument } from "@/lib/types";

// Acceso directo a la colección de la BD de test para preparar datos y
// comprobar lo que realmente quedó guardado, sin pasar por la API.

export async function tasksCollection() {
  const db = await getDb();
  return db.collection<TaskDocument>("tasks");
}

export async function insertTask(overrides: Partial<TaskDocument> = {}): Promise<TaskDocument> {
  const doc: TaskDocument = {
    _id: new ObjectId(),
    title: "Tarea de prueba",
    completed: false,
    createdAt: new Date(),
    ...overrides,
  };
  await (await tasksCollection()).insertOne(doc);
  return doc;
}

export async function findTask(id: ObjectId) {
  return (await tasksCollection()).findOne({ _id: id });
}
