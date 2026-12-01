import { MongoClient, type Db } from "mongodb";

const DEFAULT_DB_NAME = "lista-tareas";

// En desarrollo Next.js recarga los módulos en cada cambio (HMR): guardamos la
// promesa de conexión en `globalThis` para reutilizar un único cliente entre
// recargas en lugar de abrir una conexión nueva cada vez.
const globalForMongo = globalThis as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
};

// En producción no hay HMR: basta con una instancia por módulo.
let clientPromise: Promise<MongoClient> | undefined;

function connect(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "Falta la variable de entorno MONGODB_URI. Defínela en .env.local (consulta .env.example).",
    );
  }

  const promise = new MongoClient(uri).connect();
  // Si la conexión falla no dejamos cacheada una promesa rechazada: así la
  // siguiente petición vuelve a intentarlo (p. ej. si MongoDB arrancó después).
  promise.catch(() => {
    if (globalForMongo._mongoClientPromise === promise) {
      globalForMongo._mongoClientPromise = undefined;
    }
    if (clientPromise === promise) {
      clientPromise = undefined;
    }
  });
  return promise;
}

function getClient(): Promise<MongoClient> {
  if (process.env.NODE_ENV === "development") {
    globalForMongo._mongoClientPromise ??= connect();
    return globalForMongo._mongoClientPromise;
  }
  clientPromise ??= connect();
  return clientPromise;
}

/** Devuelve la base de datos de la aplicación reutilizando la conexión singleton. */
export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db(process.env.MONGODB_DB || DEFAULT_DB_NAME);
}
