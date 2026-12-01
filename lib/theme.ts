// Preferencia de tema (Sistema / Claro / Oscuro). Compartido por el layout
// (cookie y script inline) y el cliente; sin importaciones de servidor.

export const THEMES = ["system", "light", "dark"] as const;

export type Theme = (typeof THEMES)[number];

/** Clave de `localStorage` con la preferencia; si no hay, se sigue al sistema. */
export const THEME_STORAGE_KEY = "theme";

/**
 * Cookie con la misma preferencia (mismo nombre), para que el servidor pueda
 * pintar ya `<html class="dark">` y el select con el valor correcto.
 */
export const THEME_COOKIE = THEME_STORAGE_KEY;

/** Duración de la cookie de tema: un año, en segundos. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** Cabecera `document.cookie` para guardar la preferencia. */
export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; max-age=${THEME_COOKIE_MAX_AGE}; path=/; SameSite=Lax`;
}

/**
 * Script que se ejecuta en `<head>` antes del primer pintado:
 * 1. Lee la preferencia de `localStorage` (fuente de verdad en el cliente) y,
 *    si la cookie falta o no coincide, la actualiza para la próxima petición.
 *    Si `localStorage` no tiene preferencia, es «Sistema» y se borra una
 *    cookie huérfana. Sin acceso a `localStorage`, usa la cookie.
 * 2. Pone o quita la clase `dark` en `<html>`; en «Sistema» decide la media
 *    query. Así no se ve un destello del tema equivocado.
 * Debe coincidir con `applyTheme` de `app/components/ThemeProvider.tsx`.
 */
export const THEME_INIT_SCRIPT = `(function(){var k=${JSON.stringify(THEME_STORAGE_KEY)},t=null,s=1;try{t=localStorage.getItem(k)}catch(e){s=0}var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/),c=m?m[1]:null;if(s){if(t==="system"||t==="light"||t==="dark"){if(t!==c)document.cookie=k+"="+t+"; max-age=${THEME_COOKIE_MAX_AGE}; path=/; SameSite=Lax"}else{t="system";if(c!==null)document.cookie=k+"=; max-age=0; path=/; SameSite=Lax"}}else t=c;var d=t==="dark"||(t!=="light"&&window.matchMedia(${JSON.stringify(
  DARK_MEDIA_QUERY,
)}).matches);document.documentElement.classList.toggle("dark",d)})()`;
