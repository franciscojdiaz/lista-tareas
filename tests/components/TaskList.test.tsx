import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import TaskList from "@/app/components/TaskList";
import {
  deferred,
  errorResponse,
  installFakeApi,
  jsonResponse,
  makeTask,
} from "../helpers/fake-api";

/** Renderiza la lista y espera a que termine la carga inicial. */
async function renderLoaded(initialTasks = [makeTask()]) {
  const api = installFakeApi(initialTasks);
  const user = userEvent.setup();
  render(<TaskList />);
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  return { ...api, user };
}

function newTaskInput() {
  return screen.getByLabelText("Nueva tarea");
}

function taskList() {
  return screen.getByRole("list", { name: "Tareas" });
}

describe("TaskList", () => {
  describe("carga inicial", () => {
    it("muestra un estado de carga accesible con esqueleto mientras llegan las tareas", async () => {
      const api = installFakeApi();
      const response = deferred<Response>();
      api.fetchMock.mockImplementationOnce(() => response.promise);

      render(<TaskList />);

      expect(screen.getByRole("status")).toHaveTextContent("Cargando tareas…");
      // El esqueleto es solo visual: está oculto a los lectores de pantalla.
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(screen.getByRole("list", { hidden: true })).toHaveAttribute("aria-hidden", "true");

      response.resolve(jsonResponse([makeTask({ title: "Comprar pan" })]));

      expect(await screen.findByRole("checkbox", { name: "Comprar pan" })).toBeInTheDocument();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(api.fetchMock).toHaveBeenCalledWith("/api/tasks", expect.anything());
    });

    it("muestra el estado vacío si no hay tareas", async () => {
      await renderLoaded([]);

      expect(screen.getByText("Aún no hay tareas")).toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });

    it("muestra las tareas con su estado de completada", async () => {
      await renderLoaded([
        makeTask({ title: "Pendiente" }),
        makeTask({ title: "Hecha", completed: true }),
      ]);

      const items = within(taskList()).getAllByRole("listitem");
      expect(items).toHaveLength(2);
      expect(screen.getByRole("checkbox", { name: "Pendiente" })).not.toBeChecked();
      expect(screen.getByRole("checkbox", { name: "Hecha" })).toBeChecked();
    });

    it("muestra el error del servidor y permite reintentar la carga", async () => {
      const api = installFakeApi([makeTask({ title: "Comprar pan" })]);
      api.fetchMock.mockImplementationOnce(async () =>
        errorResponse("Error interno del servidor.", 500, "INTERNAL_ERROR"),
      );
      const user = userEvent.setup();
      render(<TaskList />);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        "No se pudieron cargar las tareas. Algo ha fallado en el servidor.",
      );

      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByRole("checkbox", { name: "Comprar pan" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(api.fetchMock).toHaveBeenCalledTimes(2);
    });

    it("si el error no trae code (o es desconocido) muestra el mensaje del servidor", async () => {
      const api = installFakeApi();
      api.fetchMock.mockImplementationOnce(async () =>
        errorResponse("Servicio en mantenimiento.", 503),
      );
      render(<TaskList />);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudieron cargar las tareas. Servicio en mantenimiento.",
      );
    });

    it("explica el fallo de red al cargar", async () => {
      const api = installFakeApi();
      api.fetchMock.mockImplementationOnce(async () => {
        throw new TypeError("Failed to fetch");
      });
      render(<TaskList />);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudieron cargar las tareas. No se pudo conectar con el servidor.",
      );
    });

    it("usa un mensaje genérico con el código si el error no es JSON", async () => {
      const api = installFakeApi();
      api.fetchMock.mockImplementationOnce(
        async () => new Response("<html>Bad Gateway</html>", { status: 502 }),
      );
      render(<TaskList />);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Error inesperado del servidor (código 502).",
      );
    });
  });

  describe("crear tarea", () => {
    it("crea la tarea con el título recortado, la añade al final y limpia el campo", async () => {
      const { user, mutations } = await renderLoaded([makeTask({ title: "Primera" })]);

      await user.type(newTaskInput(), "  Comprar pan  ");
      await user.click(screen.getByRole("button", { name: "Añadir" }));

      expect(await screen.findByRole("checkbox", { name: "Comprar pan" })).toBeInTheDocument();
      expect(mutations()).toEqual([
        {
          method: "POST",
          url: "/api/tasks",
          body: { title: "Comprar pan" },
          contentType: "application/json",
        },
      ]);
      const [first, second] = within(taskList()).getAllByRole("checkbox");
      expect(first).toHaveAccessibleName("Primera");
      expect(second).toHaveAccessibleName("Comprar pan");
      expect(newTaskInput()).toHaveValue("");
      expect(newTaskInput()).toHaveFocus();
    });

    it("permite crear con Intro y sale del estado vacío", async () => {
      const { user } = await renderLoaded([]);

      await user.type(newTaskInput(), "Leer{Enter}");

      expect(await screen.findByRole("checkbox", { name: "Leer" })).toBeInTheDocument();
      expect(screen.queryByText("Aún no hay tareas")).not.toBeInTheDocument();
    });

    it("deshabilita «Añadir» si el título está vacío o solo tiene espacios", async () => {
      const { user, mutations } = await renderLoaded([]);
      const button = screen.getByRole("button", { name: "Añadir" });

      expect(button).toBeDisabled();
      await user.type(newTaskInput(), "   ");
      expect(button).toBeDisabled();
      await user.type(newTaskInput(), "{Enter}");

      expect(mutations()).toEqual([]);
    });

    it("muestra «Añadiendo…» mientras se guarda", async () => {
      const { user, fetchMock } = await renderLoaded([]);
      const response = deferred<Response>();
      fetchMock.mockImplementationOnce(() => response.promise);

      await user.type(newTaskInput(), "Leer{Enter}");

      expect(screen.getByRole("button", { name: "Añadiendo…" })).toBeDisabled();
      response.resolve(jsonResponse(makeTask({ title: "Leer" }), 201));
      expect(await screen.findByRole("button", { name: "Añadir" })).toBeInTheDocument();
    });

    it("muestra el error con contexto, conserva el texto y «Cerrar» devuelve el foco al campo", async () => {
      const { user, fetchMock } = await renderLoaded([]);
      // El texto mostrado sale del code (traducido en el cliente), no del mensaje del servidor.
      fetchMock.mockImplementationOnce(async () =>
        errorResponse("server message that must not be shown", 400, "TITLE_TOO_LONG"),
      );

      await user.type(newTaskInput(), "Leer{Enter}");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        "No se pudo añadir la tarea. El título no puede superar los 200 caracteres.",
      );
      // Un error de validación no se arregla reintentando: no se sugiere.
      expect(alert).not.toHaveTextContent("Inténtalo de nuevo.");
      expect(newTaskInput()).toHaveValue("Leer");
      expect(screen.queryByRole("list")).not.toBeInTheDocument();

      await user.click(within(alert).getByRole("button", { name: "Cerrar" }));

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(newTaskInput()).toHaveFocus();
    });
  });

  describe("completar tarea", () => {
    it("marca la tarea como completada y luego como pendiente", async () => {
      const task = makeTask({ title: "Leer" });
      const { user, mutations } = await renderLoaded([task]);
      const checkbox = screen.getByRole("checkbox", { name: "Leer" });

      await user.click(checkbox);
      await waitFor(() => expect(checkbox).toBeChecked());

      await user.click(checkbox);
      await waitFor(() => expect(checkbox).not.toBeChecked());

      expect(mutations().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
        { method: "PUT", url: `/api/tasks/${task._id}`, body: { completed: true } },
        { method: "PUT", url: `/api/tasks/${task._id}`, body: { completed: false } },
      ]);
    });

    it("si falla, deja la casilla como estaba y explica qué tarea y acción fallaron", async () => {
      const { user, fetchMock } = await renderLoaded([makeTask({ title: "Leer" })]);
      fetchMock.mockImplementationOnce(async () =>
        errorResponse("La tarea no existe.", 404, "NOT_FOUND"),
      );
      const checkbox = screen.getByRole("checkbox", { name: "Leer" });

      await user.click(checkbox);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        "No se pudo marcar «Leer» como completada. Esta tarea ya no existe; puede que se eliminara en otra pestaña.",
      );
      expect(alert).not.toHaveTextContent("Inténtalo de nuevo.");
      expect(checkbox).not.toBeChecked();
    });
  });

  describe("editar tarea", () => {
    it("Intro guarda el nuevo título y devuelve el foco al botón Editar", async () => {
      const task = makeTask({ title: "Viejo" });
      const { user, mutations } = await renderLoaded([task]);

      await user.click(screen.getByRole("button", { name: "Editar «Viejo»" }));
      const input = screen.getByRole("textbox", { name: "Nuevo título para «Viejo»" });
      expect(input).toHaveFocus();
      expect(input).toHaveValue("Viejo");

      await user.clear(input);
      await user.type(input, "  Nuevo  {Enter}");

      expect(await screen.findByRole("checkbox", { name: "Nuevo" })).toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: /Nuevo título/ })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Editar «Nuevo»" })).toHaveFocus();
      expect(mutations().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
        { method: "PUT", url: `/api/tasks/${task._id}`, body: { title: "Nuevo" } },
      ]);
    });

    it("Escape cancela sin guardar y devuelve el foco al botón Editar", async () => {
      const { user, mutations } = await renderLoaded([makeTask({ title: "Viejo" })]);

      await user.click(screen.getByRole("button", { name: "Editar «Viejo»" }));
      const input = screen.getByRole("textbox", { name: "Nuevo título para «Viejo»" });
      await user.clear(input);
      await user.type(input, "Descartado");
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("textbox", { name: /Nuevo título/ })).not.toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: "Viejo" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Editar «Viejo»" })).toHaveFocus();
      expect(mutations()).toEqual([]);
    });

    it("el botón Cancelar también descarta los cambios", async () => {
      const { user, mutations } = await renderLoaded([makeTask({ title: "Viejo" })]);

      await user.click(screen.getByRole("button", { name: "Editar «Viejo»" }));
      await user.type(screen.getByRole("textbox", { name: /Nuevo título/ }), "x");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));

      expect(screen.getByRole("checkbox", { name: "Viejo" })).toBeInTheDocument();
      expect(mutations()).toEqual([]);
    });

    it("no envía nada si el título no cambia y no permite guardar un título vacío", async () => {
      const { user, mutations } = await renderLoaded([makeTask({ title: "Viejo" })]);

      await user.click(screen.getByRole("button", { name: "Editar «Viejo»" }));
      const input = screen.getByRole("textbox", { name: /Nuevo título/ });
      await user.clear(input);
      expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
      await user.type(input, "   {Enter}");
      expect(input).toBeInTheDocument();

      await user.clear(input);
      await user.type(input, " Viejo {Enter}");

      expect(screen.queryByRole("textbox", { name: /Nuevo título/ })).not.toBeInTheDocument();
      expect(mutations()).toEqual([]);
    });

    it("si falla, sigue en modo edición con el texto y muestra el error con contexto", async () => {
      const { user, fetchMock } = await renderLoaded([makeTask({ title: "Viejo" })]);
      fetchMock.mockImplementationOnce(async () => {
        throw new TypeError("Failed to fetch");
      });

      await user.click(screen.getByRole("button", { name: "Editar «Viejo»" }));
      const input = screen.getByRole("textbox", { name: /Nuevo título/ });
      await user.clear(input);
      await user.type(input, "Nuevo{Enter}");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo cambiar el título de «Viejo». No se pudo conectar con el servidor. Inténtalo de nuevo.",
      );
      expect(input).toBeInTheDocument();
      expect(input).toHaveValue("Nuevo");
    });
  });

  describe("eliminar tarea", () => {
    async function renderThree() {
      const tasks = [
        makeTask({ title: "Uno" }),
        makeTask({ title: "Dos" }),
        makeTask({ title: "Tres" }),
      ];
      return { ...(await renderLoaded(tasks)), initialTasks: tasks };
    }

    it("pide confirmación con el foco en Cancelar antes de borrar", async () => {
      const { user, mutations } = await renderThree();

      await user.click(screen.getByRole("button", { name: "Eliminar «Dos»" }));

      const group = screen.getByRole("group", { name: "¿Eliminar «Dos»?" });
      expect(within(group).getByRole("button", { name: "Cancelar" })).toHaveFocus();
      expect(within(group).getByRole("button", { name: "Eliminar" })).toBeInTheDocument();
      expect(mutations()).toEqual([]);
    });

    it("Cancelar no borra y devuelve el foco al botón Eliminar de la tarea", async () => {
      const { user, mutations } = await renderThree();

      await user.click(screen.getByRole("button", { name: "Eliminar «Dos»" }));
      await user.click(screen.getByRole("button", { name: "Cancelar" }));

      expect(screen.queryByRole("group")).not.toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: "Dos" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Eliminar «Dos»" })).toHaveFocus();
      expect(mutations()).toEqual([]);
    });

    it("Escape en la confirmación también cancela", async () => {
      const { user, mutations } = await renderThree();

      await user.click(screen.getByRole("button", { name: "Eliminar «Dos»" }));
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("group")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Eliminar «Dos»" })).toHaveFocus();
      expect(mutations()).toEqual([]);
    });

    it("Eliminar borra la tarea y pasa el foco a la casilla de la siguiente", async () => {
      const { user, initialTasks, mutations } = await renderThree();

      await user.click(screen.getByRole("button", { name: "Eliminar «Dos»" }));
      await user.click(screen.getByRole("button", { name: "Eliminar" }));

      await waitFor(() =>
        expect(screen.queryByRole("checkbox", { name: "Dos" })).not.toBeInTheDocument(),
      );
      expect(within(taskList()).getAllByRole("listitem")).toHaveLength(2);
      expect(screen.getByRole("checkbox", { name: "Tres" })).toHaveFocus();
      expect(mutations().map(({ method, url }) => ({ method, url }))).toEqual([
        { method: "DELETE", url: `/api/tasks/${initialTasks[1]._id}` },
      ]);
    });

    it("al borrar la última de la lista el foco pasa a la anterior", async () => {
      const { user } = await renderThree();

      await user.click(screen.getByRole("button", { name: "Eliminar «Tres»" }));
      await user.click(screen.getByRole("button", { name: "Eliminar" }));

      await waitFor(() => expect(screen.getByRole("checkbox", { name: "Dos" })).toHaveFocus());
    });

    it("al borrar la única tarea el foco pasa al campo «Nueva tarea» y se ve el estado vacío", async () => {
      const { user } = await renderLoaded([makeTask({ title: "Sola" })]);

      await user.click(screen.getByRole("button", { name: "Eliminar «Sola»" }));
      await user.click(screen.getByRole("button", { name: "Eliminar" }));

      expect(await screen.findByText("Aún no hay tareas")).toBeInTheDocument();
      expect(newTaskInput()).toHaveFocus();
    });

    it("si falla, la tarea sigue en la lista y se muestra el error con contexto", async () => {
      const { user, fetchMock } = await renderThree();
      fetchMock.mockImplementationOnce(async () =>
        errorResponse("Error interno del servidor.", 500, "INTERNAL_ERROR"),
      );

      await user.click(screen.getByRole("button", { name: "Eliminar «Dos»" }));
      await user.click(screen.getByRole("button", { name: "Eliminar" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo eliminar «Dos». Algo ha fallado en el servidor. Inténtalo de nuevo.",
      );
      expect(screen.getByRole("checkbox", { name: "Dos" })).toBeInTheDocument();
      // Sigue en confirmación para poder reintentar.
      expect(screen.getByRole("button", { name: "Eliminar" })).not.toHaveAttribute(
        "aria-disabled",
        "true",
      );
    });
  });
});
