import { cookies, headers } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "./config";

// Solo para Server Components: `next/headers` falla al compilar si se importa
// desde un Client Component.

/**
 * Idioma de la petición actual: cookie `locale` si existe y es válida; si no,
 * el `Accept-Language` del navegador; por defecto, español. `cache` evita
 * repetir el cálculo entre `generateMetadata`, el layout y la página.
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return resolveLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get("accept-language"),
  );
});
