import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/app/components/I18nProvider";
import TaskList from "@/app/components/TaskList";
import type { Task } from "@/lib/types";
import { errorResponse, installFakeApi, makeTask } from "../helpers/fake-api";

function renderInEnglish() {
  render(
    <I18nProvider initialLocale="en">
      <TaskList />
    </I18nProvider>,
  );
}

/** Renderiza la lista en inglés y espera a que termine la carga inicial. */
async function renderLoadedInEnglish(initialTasks: Task[] = [makeTask()]) {
  const api = installFakeApi(initialTasks);
  const user = userEvent.setup();
  renderInEnglish();
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  return { ...api, user };
}

describe("TaskList en inglés", () => {
  it("muestra el estado de carga en inglés", () => {
    installFakeApi();
    renderInEnglish();

    expect(screen.getByRole("status")).toHaveTextContent("Loading tasks…");
  });

  it("muestra los textos de la interfaz en inglés", async () => {
    await renderLoadedInEnglish([]);

    expect(screen.getByLabelText("New task")).toHaveAttribute(
      "placeholder",
      "What do you need to do?",
    );
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByText(/Aún no hay tareas|Añadir|Nueva tarea/)).not.toBeInTheDocument();
  });

  it("nombra la lista y los botones de cada tarea en inglés", async () => {
    await renderLoadedInEnglish([makeTask({ title: "Read" })]);

    expect(screen.getByRole("list", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Read" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit “Read”" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete “Read”" })).toBeInTheDocument();
  });

  it("crea una tarea desde la interfaz en inglés", async () => {
    const { user } = await renderLoadedInEnglish([]);

    await user.type(screen.getByLabelText("New task"), "Buy bread");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByRole("checkbox", { name: "Buy bread" })).toBeInTheDocument();
  });

  it("la confirmación de borrado y la edición están en inglés", async () => {
    const { user } = await renderLoadedInEnglish([makeTask({ title: "Read" })]);

    await user.click(screen.getByRole("button", { name: "Delete “Read”" }));
    const group = screen.getByRole("group", { name: "Delete “Read”?" });
    expect(within(group).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.click(within(group).getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit “Read”" }));
    expect(screen.getByRole("textbox", { name: "New title for “Read”" })).toHaveAccessibleDescription(
      "Press Enter to save or Escape to cancel.",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("traduce por code el error de un borrado fallido", async () => {
    const { user, fetchMock } = await renderLoadedInEnglish([
      makeTask({ title: "One" }),
      makeTask({ title: "Two" }),
    ]);
    fetchMock.mockImplementationOnce(async () =>
      errorResponse("La tarea no existe.", 404, "NOT_FOUND"),
    );

    await user.click(screen.getByRole("button", { name: "Delete “Two”" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Couldn't delete “Two”. This task no longer exists. It may have been deleted in another tab.",
    );
    // Reintentar no sirve si la tarea ya no existe.
    expect(alert).not.toHaveTextContent("Please try again.");
    expect(alert).not.toHaveTextContent("La tarea no existe.");
    expect(screen.getByRole("checkbox", { name: "Two" })).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("traduce por code el error de validación al crear, con el máximo interpolado", async () => {
    const { user, fetchMock } = await renderLoadedInEnglish([]);
    fetchMock.mockImplementationOnce(async () =>
      errorResponse("El título no puede superar los 200 caracteres.", 400, "TITLE_TOO_LONG"),
    );

    await user.type(screen.getByLabelText("New task"), "Read{Enter}");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Couldn't add the task. The title can't be longer than 200 characters.",
    );
    expect(alert).not.toHaveTextContent("Please try again.");
  });

  it("traduce el fallo al marcar como completada", async () => {
    const { user, fetchMock } = await renderLoadedInEnglish([makeTask({ title: "Read" })]);
    fetchMock.mockImplementationOnce(async () =>
      errorResponse("Error interno del servidor.", 500, "INTERNAL_ERROR"),
    );

    await user.click(screen.getByRole("checkbox", { name: "Read" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't mark “Read” as complete. Something went wrong on the server. Please try again.",
    );
  });

  it("si el error no trae code, usa el mensaje genérico en inglés (el del servidor está en español)", async () => {
    const { user, fetchMock } = await renderLoadedInEnglish([makeTask({ title: "Two" })]);
    fetchMock.mockImplementationOnce(async () => errorResponse("Servicio en mantenimiento.", 503));

    await user.click(screen.getByRole("button", { name: "Delete “Two”" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Couldn't delete “Two”. An unexpected error occurred. Please try again.",
    );
    expect(alert).not.toHaveTextContent("Servicio en mantenimiento.");
  });

  it("traduce el error de carga y el botón de reintento", async () => {
    const api = installFakeApi([makeTask({ title: "Read" })]);
    api.fetchMock.mockImplementationOnce(async () =>
      errorResponse("Error interno del servidor.", 500, "INTERNAL_ERROR"),
    );
    const user = userEvent.setup();
    renderInEnglish();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load your tasks. Something went wrong on the server.");

    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeInTheDocument();
  });

  it("traduce el fallo de red y la respuesta inesperada", async () => {
    const api = installFakeApi();
    api.fetchMock.mockImplementationOnce(async () => {
      throw new TypeError("Failed to fetch");
    });
    renderInEnglish();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load your tasks. Couldn't connect to the server.",
    );
  });

  it("traduce la respuesta no JSON con su status", async () => {
    const api = installFakeApi();
    api.fetchMock.mockImplementationOnce(
      async () => new Response("<html>Bad Gateway</html>", { status: 502 }),
    );
    renderInEnglish();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load your tasks. Unexpected server error (status 502).",
    );
  });
});
