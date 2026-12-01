import { describe, expect, it } from "vitest";
import { API_ERROR_CODES } from "@/lib/api-errors";
import {
  DEFAULT_LOCALE,
  LOCALES,
  format,
  getDictionary,
  isLocale,
  matchAcceptLanguage,
  resolveLocale,
} from "@/lib/i18n";
import en from "@/lib/i18n/en";
import es from "@/lib/i18n/es";

describe("matchAcceptLanguage", () => {
  it.each([null, undefined, ""])("devuelve null si no hay cabecera (%s)", (header) => {
    expect(matchAcceptLanguage(header)).toBeNull();
  });

  it.each([
    ["es", "es"],
    ["en", "en"],
    ["EN", "en"],
  ])("reconoce un idioma soportado («%s» → %s)", (header, expected) => {
    expect(matchAcceptLanguage(header)).toBe(expected);
  });

  it.each([
    ["en-US", "en"],
    ["en-GB,fr;q=0.5", "en"],
    ["es-MX", "es"],
    ["es-419", "es"],
  ])("usa solo la lengua principal de la región («%s» → %s)", (header, expected) => {
    expect(matchAcceptLanguage(header)).toBe(expected);
  });

  it("respeta los pesos q aunque el idioma preferido no vaya primero", () => {
    expect(matchAcceptLanguage("es;q=0.4,en;q=0.9")).toBe("en");
    expect(matchAcceptLanguage("en;q=0.1, es;q=0.8")).toBe("es");
  });

  it("sin q el peso es 1 y gana sobre los que tienen q menor", () => {
    expect(matchAcceptLanguage("es;q=0.9,en")).toBe("en");
  });

  it("a igual peso conserva el orden de la cabecera", () => {
    expect(matchAcceptLanguage("en,es")).toBe("en");
    expect(matchAcceptLanguage("es;q=0.8,en;q=0.8")).toBe("es");
  });

  it("salta los idiomas no soportados hasta el primero soportado", () => {
    expect(matchAcceptLanguage("fr-FR,fr;q=0.9,de;q=0.8,en;q=0.7,es;q=0.6")).toBe("en");
  });

  it("ignora los idiomas con q=0 (rechazados expresamente)", () => {
    expect(matchAcceptLanguage("en;q=0,es;q=0.5")).toBe("es");
    expect(matchAcceptLanguage("en;q=0")).toBeNull();
  });

  it("ignora entradas con un q no numérico", () => {
    expect(matchAcceptLanguage("en;q=abc,es;q=0.2")).toBe("es");
  });

  it("reconoce el parámetro q sin distinguir mayúsculas", () => {
    expect(matchAcceptLanguage("es;Q=0.1,en;q=0.5")).toBe("en");
    expect(matchAcceptLanguage("en;Q=0,es;q=0.3")).toBe("es");
  });

  it("descarta las entradas con q fuera de [0, 1]", () => {
    // q > 1 no es un peso válido: no puede adelantar a las demás.
    expect(matchAcceptLanguage("en;q=2,es;q=0.5")).toBe("es");
    expect(matchAcceptLanguage("en;q=1.5")).toBeNull();
    expect(matchAcceptLanguage("en;q=-0.5,es;q=0.1")).toBe("es");
    expect(matchAcceptLanguage("es;q=0.2,en;q=1")).toBe("en");
  });

  it("tolera espacios alrededor de las entradas y parámetros", () => {
    expect(matchAcceptLanguage(" fr ; q=0.9 ,  en-US ; q=0.8 ")).toBe("en");
  });

  it.each(["fr", "de-DE,it;q=0.9", "*"])(
    "devuelve null si ningún idioma está soportado («%s»)",
    (header) => {
      expect(matchAcceptLanguage(header)).toBeNull();
    },
  );
});

describe("resolveLocale", () => {
  it("la cookie válida tiene prioridad sobre Accept-Language", () => {
    expect(resolveLocale("es", "en-US,en;q=0.9")).toBe("es");
    expect(resolveLocale("en", "es-ES")).toBe("en");
  });

  it("sin cookie usa Accept-Language", () => {
    expect(resolveLocale(undefined, "en-US,en;q=0.9")).toBe("en");
    expect(resolveLocale(null, "fr;q=0.9,es;q=0.5")).toBe("es");
  });

  it.each(["fr", "EN", "en-US", "", "es;"])(
    "ignora una cookie inválida («%s») y usa Accept-Language",
    (cookie) => {
      expect(resolveLocale(cookie, "en")).toBe("en");
    },
  );

  it("usa español si no hay cookie ni Accept-Language", () => {
    expect(resolveLocale(undefined, undefined)).toBe("es");
    expect(DEFAULT_LOCALE).toBe("es");
  });

  it("usa español si Accept-Language no tiene ningún idioma soportado", () => {
    expect(resolveLocale(null, "fr-FR,de;q=0.5")).toBe("es");
  });

  it("usa español si la cookie es inválida y no hay Accept-Language", () => {
    expect(resolveLocale("xx", null)).toBe("es");
  });
});

describe("isLocale", () => {
  it("acepta solo los idiomas soportados", () => {
    expect(LOCALES.every(isLocale)).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(1)).toBe(false);
  });
});

describe("format", () => {
  it("interpola {max}", () => {
    expect(format("El título no puede superar los {max} caracteres.", { max: 200 })).toBe(
      "El título no puede superar los 200 caracteres.",
    );
  });

  it("interpola varios marcadores y repeticiones", () => {
    expect(format("{a}-{b}-{a}", { a: "x", b: 2 })).toBe("x-2-x");
  });

  it("deja tal cual los marcadores sin valor", () => {
    expect(format("Hola {name}, {missing}", { name: "Ana" })).toBe("Hola Ana, {missing}");
  });

  it("no reinterpreta los valores insertados como plantillas ni patrones especiales", () => {
    expect(format("«{title}»", { title: "{max} $& $1" })).toBe("«{max} $& $1»");
  });

  it("no usa propiedades heredadas de Object.prototype", () => {
    expect(format("{constructor}", {})).toBe("{constructor}");
    expect(format("{toString} {hasOwnProperty}", { max: 1 })).toBe("{toString} {hasOwnProperty}");
  });

  it("devuelve la plantilla intacta si no tiene marcadores", () => {
    expect(format("Sin marcadores", { max: 1 })).toBe("Sin marcadores");
  });
});

describe("getDictionary", () => {
  it("devuelve el diccionario de cada idioma", () => {
    expect(getDictionary("es")).toBe(es);
    expect(getDictionary("en")).toBe(en);
  });
});

/** Rutas `a.b.c` de todas las hojas de un objeto anidado. */
function leafPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    leafPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

function leafValues(value: unknown): unknown[] {
  if (typeof value !== "object" || value === null) return [value];
  return Object.values(value).flatMap(leafValues);
}

/** Marcadores `{nombre}` de una plantilla, ordenados. */
function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function leafAt(dictionary: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], dictionary);
}

describe("diccionarios es/en", () => {
  it("tienen exactamente las mismas claves (recursivo)", () => {
    expect(leafPaths(en).sort()).toEqual(leafPaths(es).sort());
  });

  it.each([
    ["es", es],
    ["en", en],
  ])("%s no tiene valores vacíos y todas las hojas son texto", (_, dictionary) => {
    const values = leafValues(dictionary);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(typeof value).toBe("string");
      expect((value as string).trim()).not.toBe("");
    }
  });

  it("cada traducción usa los mismos marcadores {…} que el español", () => {
    for (const path of leafPaths(es)) {
      expect({ path, placeholders: placeholders(leafAt(en, path) as string) }).toEqual({
        path,
        placeholders: placeholders(leafAt(es, path) as string),
      });
    }
  });

  it.each([
    ["es", es],
    ["en", en],
  ])("%s traduce todos los códigos de error de la API", (_, dictionary) => {
    expect(Object.keys(dictionary.errors.api).sort()).toEqual([...API_ERROR_CODES].sort());
  });

  it("el inglés no se ha quedado con textos en español", () => {
    const identical = leafPaths(es).filter((path) => leafAt(es, path) === leafAt(en, path));
    // Únicas coincidencias legítimas: textos técnicos idénticos en ambos idiomas.
    expect(identical).toEqual([]);
  });
});
