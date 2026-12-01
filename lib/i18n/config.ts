// Configuración de idiomas compartida por servidor y cliente (sin
// importaciones de servidor).

export const LOCALES = ["es", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";

/** Cookie con el idioma elegido por el usuario. */
export const LOCALE_COOKIE = "locale";

/** Duración de la cookie de idioma: un año, en segundos. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Nombre de cada idioma en su propia lengua (no se traduce). */
export const LOCALE_NAMES: Record<Locale, string> = {
  es: "Español",
  en: "English",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Elige el primer idioma soportado de una cabecera `Accept-Language`
 * (p. ej. `en-US,en;q=0.9,es;q=0.8`) respetando los pesos `q`. Solo se mira la
 * lengua principal (`en-US` → `en`). Devuelve `null` si ninguno es soportado.
 */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;

  const candidates = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      // El nombre del parámetro no distingue mayúsculas (`q=` o `Q=`).
      const qParam = params.map((p) => p.trim()).find((p) => /^q=/i.test(p));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      return { language: tag.trim().toLowerCase().split("-")[0], q, index };
    })
    // q = 0 significa «no aceptable»; fuera de [0, 1] el peso no es válido.
    .filter(({ language, q }) => language && q > 0 && q <= 1)
    // Mayor peso primero; a igual peso, el orden de la cabecera.
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { language } of candidates) {
    if (isLocale(language)) return language;
  }
  return null;
}

/** Idioma de la petición: cookie `locale`, luego `Accept-Language`, luego español. */
export function resolveLocale(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  return matchAcceptLanguage(acceptLanguage) ?? DEFAULT_LOCALE;
}
