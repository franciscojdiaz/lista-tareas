import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/app/components/I18nProvider";
import PageHeader from "@/app/components/PageHeader";
import PreferenceControls from "@/app/components/PreferenceControls";
import TaskList from "@/app/components/TaskList";
import ThemeProvider from "@/app/components/ThemeProvider";
import type { Locale } from "@/lib/i18n";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { errorResponse, installFakeApi, makeTask } from "../helpers/fake-api";
import { mockPrefersColorScheme } from "../helpers/match-media";
import { routerMock } from "../helpers/next-navigation";

/** Monta la página como en `app/layout.tsx` + `app/page.tsx` (sin Server Components). */
async function renderPage({
  locale = "es",
  tasks = [makeTask({ title: "Leer" })],
}: { locale?: Locale; tasks?: ReturnType<typeof makeTask>[] } = {}) {
  const api = installFakeApi(tasks);
  const user = userEvent.setup();
  const { unmount } = render(
    <ThemeProvider>
      <I18nProvider initialLocale={locale}>
        <PreferenceControls />
        <PageHeader />
        <TaskList />
      </I18nProvider>
    </ThemeProvider>,
  );
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  return { ...api, user, unmount };
}

const html = () => document.documentElement;

/** Lo que se renderiza en el servidor para los controles, con la cookie de tema dada. */
function controls(initialTheme?: Theme) {
  return (
    <ThemeProvider initialTheme={initialTheme}>
      <I18nProvider initialLocale="es">
        <PreferenceControls />
      </I18nProvider>
    </ThemeProvider>
  );
}

const themeButton = (name: string) => screen.getByRole("button", { name });

// jsdom no carga Tailwind: se replican las utilidades que alternan el nombre
// accesible del botón de tema (`hidden`, `dark:hidden`, `dark:inline`) para
// que, como en el navegador, solo cuente el texto visible para el tema actual.
beforeAll(() => {
  const style = document.createElement("style");
  style.textContent = [
    ".hidden { display: none; }",
    ".dark .dark\\:hidden { display: none; }",
    ".dark .dark\\:inline { display: inline; }",
  ].join("\n");
  document.head.appendChild(style);
});

describe("PreferenceControls", () => {
  it("muestra el selector de idioma y el botón de tema", async () => {
    mockPrefersColorScheme(false);
    await renderPage();

    const group = screen.getByRole("group", { name: "Preferencias" });
    const language = within(group).getByRole("combobox", { name: "Idioma" });
    expect(language).toHaveValue("es");
    expect(within(language).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Español",
      "English",
    ]);

    const button = within(group).getByRole("button", { name: "Activar modo oscuro" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("title", "Cambiar entre modo claro y oscuro");
    // Ya no hay selector de tema ni opción «Sistema».
    expect(within(group).getAllByRole("combobox")).toHaveLength(1);
    expect(screen.queryByRole("option", { name: "Sistema" })).not.toBeInTheDocument();
  });

  describe("idioma", () => {
    it("cambiar a inglés actualiza los textos sin recargar y conserva lo escrito", async () => {
      mockPrefersColorScheme(false);
      const { user, fetchMock } = await renderPage();
      await user.type(screen.getByLabelText("Nueva tarea"), "Comprar pan");
      const callsBefore = fetchMock.mock.calls.length;

      await user.selectOptions(screen.getByRole("combobox", { name: "Idioma" }), "en");

      expect(screen.getByRole("group", { name: "Preferences" })).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
      expect(themeButton("Switch to dark mode")).toBeInTheDocument();
      expect(screen.getByLabelText("New task")).toHaveValue("Comprar pan");
      expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
      expect(screen.getByRole("button", { name: "Delete “Leer”" })).toBeInTheDocument();
      // Ni recarga de la lista ni de la página: el estado del cliente sigue ahí.
      expect(fetchMock.mock.calls.length).toBe(callsBefore);
    });

    it("el título y el subtítulo cambian de idioma a la vez que el resto, sin esperar al refresh", async () => {
      const { user } = await renderPage();
      expect(screen.getByRole("heading", { level: 1, name: "Lista de tareas" })).toBeInTheDocument();
      expect(screen.getByText("Crea, completa, edita y elimina tus tareas.")).toBeInTheDocument();

      await user.selectOptions(screen.getByRole("combobox", { name: "Idioma" }), "en");

      // Mismo render que los controles y la lista: el refresh (mock) no hace nada.
      expect(screen.getByRole("heading", { level: 1, name: "Task List" })).toBeInTheDocument();
      expect(screen.getByText("Create, complete, edit and delete your tasks.")).toBeInTheDocument();
      expect(screen.getByLabelText("New task")).toBeInTheDocument();
      expect(screen.queryByText("Lista de tareas")).not.toBeInTheDocument();
    });

    it("guarda la cookie locale, actualiza <html lang> y refresca la ruta", async () => {
      const { user } = await renderPage();

      await user.selectOptions(screen.getByRole("combobox", { name: "Idioma" }), "en");

      expect(document.cookie).toMatch(/(?:^|;\s*)locale=en(?:;|$)/);
      expect(html().lang).toBe("en");
      await waitFor(() => expect(routerMock.refresh).toHaveBeenCalledTimes(1));
    });

    it("puede volver a español", async () => {
      const { user } = await renderPage({ locale: "en" });

      await user.selectOptions(screen.getByRole("combobox", { name: "Language" }), "es");

      expect(screen.getByLabelText("Nueva tarea")).toBeInTheDocument();
      expect(document.cookie).toMatch(/(?:^|;\s*)locale=es(?:;|$)/);
      expect(html().lang).toBe("es");
    });

    it("un error visible se traduce al cambiar de idioma", async () => {
      const { user, fetchMock } = await renderPage();
      fetchMock.mockImplementationOnce(async () =>
        errorResponse("La tarea no existe.", 404, "NOT_FOUND"),
      );
      await user.click(screen.getByRole("button", { name: "Eliminar «Leer»" }));
      await user.click(screen.getByRole("button", { name: "Eliminar" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo eliminar «Leer». Esta tarea ya no existe; puede que se eliminara en otra pestaña.",
      );

      await user.selectOptions(screen.getByRole("combobox", { name: "Idioma" }), "en");

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Couldn't delete “Leer”. This task no longer exists. It may have been deleted in another tab.",
      );
    });
  });

  describe("tema", () => {
    it("sin preferencia y con el sistema en claro, pulsar guarda «oscuro» y lo aplica", async () => {
      mockPrefersColorScheme(false);
      const { user } = await renderPage();
      expect(html()).not.toHaveClass("dark");
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

      await user.click(themeButton("Activar modo oscuro"));

      expect(html()).toHaveClass("dark");
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
      expect(document.cookie).toMatch(/(?:^|;\s*)theme=dark(?:;|$)/);
    });

    it("pulsar de nuevo vuelve a claro y lo guarda", async () => {
      mockPrefersColorScheme(false);
      const { user } = await renderPage();

      await user.click(themeButton("Activar modo oscuro"));
      await user.click(themeButton("Activar modo claro"));

      expect(html()).not.toHaveClass("dark");
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
      expect(document.cookie).toMatch(/(?:^|;\s*)theme=light(?:;|$)/);
    });

    it("sin preferencia y con el sistema en oscuro, pulsar guarda «claro»", async () => {
      mockPrefersColorScheme(true);
      const { user } = await renderPage();
      expect(html()).toHaveClass("dark");

      await user.click(themeButton("Activar modo claro"));

      expect(html()).not.toHaveClass("dark");
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
      expect(document.cookie).toMatch(/(?:^|;\s*)theme=light(?:;|$)/);
    });

    it("el nombre accesible describe la acción según el tema aplicado", async () => {
      mockPrefersColorScheme(false);
      const { user } = await renderPage();
      expect(themeButton("Activar modo oscuro")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Activar modo claro/ })).not.toBeInTheDocument();

      await user.click(themeButton("Activar modo oscuro"));

      expect(themeButton("Activar modo claro")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Activar modo oscuro/ })).not.toBeInTheDocument();
    });

    it("el idioma traduce el nombre y el title del botón", async () => {
      mockPrefersColorScheme(false);
      const { user } = await renderPage();

      await user.selectOptions(screen.getByRole("combobox", { name: "Idioma" }), "en");
      expect(themeButton("Switch to dark mode")).toHaveAttribute(
        "title",
        "Toggle light and dark mode",
      );

      await user.click(themeButton("Switch to dark mode"));
      expect(themeButton("Switch to light mode")).toBeInTheDocument();
    });

    it.each([
      ["dark", true, false],
      ["light", false, true],
    ] as const)(
      "con preferencia explícita (%s) un cambio del sistema no la altera",
      async (stored, expectedDark, osDarkAfter) => {
        const media = mockPrefersColorScheme(!osDarkAfter);
        localStorage.setItem(THEME_STORAGE_KEY, stored);
        await renderPage();
        expect(html().classList.contains("dark")).toBe(expectedDark);

        media.setPrefersDark(osDarkAfter);

        expect(html().classList.contains("dark")).toBe(expectedDark);
        expect(media.listenerCount()).toBe(0);
      },
    );

    it("tras pulsar deja de seguir los cambios del sistema", async () => {
      const media = mockPrefersColorScheme(false);
      const { user } = await renderPage();

      await user.click(themeButton("Activar modo oscuro"));
      media.setPrefersDark(false);

      expect(html()).toHaveClass("dark");
      expect(media.listenerCount()).toBe(0);
    });

    it("sin preferencia sigue en vivo los cambios del sistema", async () => {
      const media = mockPrefersColorScheme(false);
      await renderPage();
      expect(html()).not.toHaveClass("dark");

      media.setPrefersDark(true);
      await waitFor(() => expect(html()).toHaveClass("dark"));
      expect(themeButton("Activar modo claro")).toBeInTheDocument();

      media.setPrefersDark(false);
      await waitFor(() => expect(html()).not.toHaveClass("dark"));
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    });

    it("al montar aplica la preferencia guardada", async () => {
      mockPrefersColorScheme(false);
      localStorage.setItem(THEME_STORAGE_KEY, "dark");

      await renderPage();

      expect(html()).toHaveClass("dark");
      expect(themeButton("Activar modo claro")).toBeInTheDocument();
    });

    it("sin preferencia válida en localStorage sigue al sistema, aunque antes se eligiera otra", async () => {
      mockPrefersColorScheme(false);
      const first = await renderPage();
      // Deja «oscuro» también en el respaldo en memoria del módulo.
      await first.user.click(themeButton("Activar modo oscuro"));
      first.unmount();
      html().classList.remove("dark");

      localStorage.setItem(THEME_STORAGE_KEY, "morado");
      await renderPage();

      expect(html()).not.toHaveClass("dark");
      expect(themeButton("Activar modo oscuro")).toBeInTheDocument();
    });

    it("si localStorage no está disponible, usa la última elección en memoria", async () => {
      mockPrefersColorScheme(false);
      const first = await renderPage();
      await first.user.click(themeButton("Activar modo oscuro"));
      first.unmount();
      html().classList.remove("dark");

      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new DOMException("bloqueado", "SecurityError");
      });
      await renderPage();

      expect(html()).toHaveClass("dark");
    });

    it("el HTML del botón no depende del tema (lo decide el CSS), así que no hay desajuste al hidratar", async () => {
      expect(renderToString(controls("dark"))).toBe(renderToString(controls()));

      mockPrefersColorScheme(false);
      localStorage.setItem(THEME_STORAGE_KEY, "dark");
      html().classList.add("dark"); // lo haría el script inline
      const container = document.createElement("div");
      container.innerHTML = renderToString(controls("dark"));
      document.body.appendChild(container);
      const consoleError = vi.spyOn(console, "error");

      render(controls("dark"), { container, hydrate: true });

      expect(themeButton("Activar modo claro")).toBeInTheDocument();
      expect(html()).toHaveClass("dark");
      expect(consoleError).not.toHaveBeenCalled();
    });

    it("cambiar el tema no altera el idioma ni la lista", async () => {
      mockPrefersColorScheme(false);
      const { user } = await renderPage({ locale: "en" });

      await user.click(themeButton("Switch to dark mode"));

      expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
      expect(screen.getByRole("checkbox", { name: "Leer" })).toBeInTheDocument();
      expect(routerMock.refresh).not.toHaveBeenCalled();
    });
  });
});
