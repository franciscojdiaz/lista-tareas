"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  DARK_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  isTheme,
  themeCookie,
  type Theme,
} from "@/lib/theme";

// La preferencia vive en `localStorage` (fuera de React) y se lee con
// `useSyncExternalStore`. Se copia en una cookie para que el servidor la
// conozca. El script inline del layout aplica la clase antes del primer
// pintado; este proveedor la mantiene al día después.

const listeners = new Set<() => void>();

// Respaldo en memoria por si `localStorage` no está disponible (modo privado
// estricto, almacenamiento bloqueado…): la elección dura hasta recargar.
let memoryTheme: Theme | null = null;

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : "system";
  } catch {
    // Sin acceso a localStorage: usamos el respaldo en memoria.
    return memoryTheme ?? "system";
  }
}

function writeTheme(theme: Theme) {
  memoryTheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignorado: queda el valor en memoria (y en la cookie).
  }
  document.cookie = themeCookie(theme);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Cambios hechos en otra pestaña.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Misma lógica que `THEME_INIT_SCRIPT` (`lib/theme.ts`). */
function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia(DARK_MEDIA_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

/**
 * Alterna entre claro y oscuro guardando una preferencia explícita: la
 * contraria a la aplicada ahora. Se mira la clase real de `<html>`, que en
 * «Sistema» (sin preferencia guardada) refleja el tema del SO.
 */
export function toggleTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  writeTheme(isDark ? "light" : "dark");
}

interface ThemeProviderProps {
  /** Preferencia leída de la cookie en el servidor («Sistema» si no hay). */
  initialTheme?: Theme;
  children: ReactNode;
}

/**
 * Mantiene la clase `dark` de `<html>` al día con la preferencia guardada
 * («Sistema» = sin preferencia) y, en «Sistema», con el tema del SO.
 */
export default function ThemeProvider({ initialTheme = "system", children }: ThemeProviderProps) {
  // El servidor no conoce localStorage: al hidratar se parte de la cookie.
  const theme = useSyncExternalStore(subscribe, readTheme, () => initialTheme);

  // Se lee la preferencia real (no `theme`, que al hidratar aún es el valor
  // del servidor) para no deshacer lo que aplicó el script inline. También
  // re-aplica la clase si React la cambia: al re-montar `<html>` en
  // desarrollo (Strict Mode) o cuando un `router.refresh()` trae otro
  // `className` del servidor (depende de `initialTheme`). En modo Sistema
  // sigue en vivo los cambios del SO.
  useLayoutEffect(() => {
    applyTheme(readTheme());
    if (theme !== "system") return;

    const media = window.matchMedia(DARK_MEDIA_QUERY);
    const onChange = () => applyTheme(readTheme());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, initialTheme]);

  return children;
}
