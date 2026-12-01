import { INTERNAL_ERROR_MESSAGE, jsonError, readJsonBody } from "@/lib/http";
import { parseUpdateTaskInput } from "@/lib/task-validation";
import { deleteTask, parseTaskId, updateTask } from "@/lib/tasks-repository";

type Context = { params: Promise<{ id: string }> };

const INVALID_ID_MESSAGE = "El identificador de la tarea no es válido.";
const NOT_FOUND_MESSAGE = "La tarea no existe.";

/** PUT /api/tasks/[id] — actualiza `title` y/o `completed`. */
export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const taskId = parseTaskId(id);
  if (!taskId) return jsonError(INVALID_ID_MESSAGE, 400, "INVALID_ID");

  const json = await readJsonBody(request);
  if (!json.ok) return json.response;

  const input = parseUpdateTaskInput(json.body);
  if (!input.ok) return jsonError(input.error, 400, input.code);

  try {
    const task = await updateTask(taskId, input.data);
    if (!task) return jsonError(NOT_FOUND_MESSAGE, 404, "NOT_FOUND");
    return Response.json(task);
  } catch (error) {
    console.error(`PUT /api/tasks/${id}:`, error);
    return jsonError(INTERNAL_ERROR_MESSAGE, 500, "INTERNAL_ERROR");
  }
}

/** DELETE /api/tasks/[id] — elimina la tarea. Responde 204 sin cuerpo. */
export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const taskId = parseTaskId(id);
  if (!taskId) return jsonError(INVALID_ID_MESSAGE, 400, "INVALID_ID");

  try {
    const deleted = await deleteTask(taskId);
    if (!deleted) return jsonError(NOT_FOUND_MESSAGE, 404, "NOT_FOUND");
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(`DELETE /api/tasks/${id}:`, error);
    return jsonError(INTERNAL_ERROR_MESSAGE, 500, "INTERNAL_ERROR");
  }
}
