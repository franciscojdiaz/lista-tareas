import { afterAll, beforeEach } from "vitest";
import { getDb } from "@/lib/mongodb";

// Salvaguarda: los tests de integración borran la colección en cada test, así
// que se niegan a ejecutarse contra cualquier BD que no sea la de test.
if (process.env.MONGODB_DB !== "lista-tareas-test") {
  throw new Error(
    `Los tests de integración deben usar la BD «lista-tareas-test» (MONGODB_DB=${process.env.MONGODB_DB}).`,
  );
}

beforeEach(async () => {
  const db = await getDb();
  await db.collection("tasks").deleteMany({});
});

// Se cierra el mismo cliente singleton que usan los route handlers.
afterAll(async () => {
  const db = await getDb();
  await db.client.close();
});
