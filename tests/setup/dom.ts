import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { LOCALE_COOKIE } from "@/lib/i18n";
import { THEME_COOKIE } from "@/lib/theme";
import { defaultMatchMedia } from "../helpers/match-media";
import { routerMock } from "../helpers/next-navigation";

// jsdom no implementa `scrollIntoView` (TaskList lo usa para mostrar la alerta).
Element.prototype.scrollIntoView ??= function scrollIntoView() {};

// jsdom no implementa `matchMedia` (ThemeProvider lo usa en modo «Sistema»).
// Los tests que necesiten controlarlo usan `mockPrefersColorScheme`.
const originalMatchMedia = window.matchMedia ?? defaultMatchMedia;
window.matchMedia = originalMatchMedia;

// `I18nProvider` usa `useRouter()` para refrescar los Server Components al
// cambiar de idioma; fuera de Next.js no hay App Router.
vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));

beforeEach(() => {
  Object.values(routerMock).forEach((fn) => fn.mockClear());
});

afterEach(() => {
  cleanup();
  // Estado global del documento que tocan tema e idioma: cada test empieza limpio.
  window.matchMedia = originalMatchMedia;
  localStorage.clear();
  document.cookie = `${LOCALE_COOKIE}=; max-age=0; path=/`;
  document.cookie = `${THEME_COOKIE}=; max-age=0; path=/`;
  document.documentElement.className = "";
  document.documentElement.removeAttribute("lang");
});
