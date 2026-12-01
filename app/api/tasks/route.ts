import { connection } from "next/server";
import { INTERNAL_ERROR_MESSAGE, jsonError, readJsonBody } from "@/lib/http";
import { parseCreateTaskInput } from "@/lib/task-validation";
import { createTask, listTasks } from "@/lib/tasks-repository";

/** GET /api/tasks — lista todas las tareas, de la más antigua a la más reciente. */
export async function GET() {
  // Con Cache Components activado, los GET pueden prerenderizarse en el build.
  // `connection()` indica que este handler depende de la BD y debe ejecutarse
  // siempre en tiempo de petición.
  await connection();

  try {
    const tasks = await listTasks();
    return Response.json(tasks);
  } catch (error) {
    console.error("GET /api/tasks:", error);
    return jsonError(INTERNAL_ERROR_MESSAGE, 500, "INTERNAL_ERROR");
  }
}

/** POST /api/tasks — crea una tarea a partir de `{ title }`. */
export async function POST(request: Request) {
  const json = await readJsonBody(request);
  if (!json.ok) return json.response;

  const input = parseCreateTaskInput(json.body);
  if (!input.ok) return jsonError(input.error, 400, input.code);

  try {
    const task = await createTask(input.data.title);
    return Response.json(task, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks:", error);
    return jsonError(INTERNAL_ERROR_MESSAGE, 500, "INTERNAL_ERROR");
  }
}
