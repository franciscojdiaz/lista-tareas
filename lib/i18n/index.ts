import type { Locale } from "./config";
import en from "./en";
import es, { type Dictionary } from "./es";

// Punto de entrada de la internacionalización, válido en servidor y cliente.
// Los dos diccionarios son pequeños: se importan de forma estática.

export * from "./config";
export type { Dictionary };

const dictionaries: Record<Locale, Dictionary> = { es, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/**
 * Sustituye los marcadores `{nombre}` de una plantilla por sus valores, p. ej.
 * `format("Máximo {max}", { max: 200 })` → `"Máximo 200"`. Los marcadores sin
 * valor propio (no heredado, p. ej. `{constructor}`) se dejan tal cual.
 */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : match,
  );
}
