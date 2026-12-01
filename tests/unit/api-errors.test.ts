import { describe, expect, it } from "vitest";
import { API_ERROR_CODES, isApiErrorCode } from "@/lib/api-errors";

describe("isApiErrorCode", () => {
  it.each(API_ERROR_CODES)("reconoce el código %s", (code) => {
    expect(isApiErrorCode(code)).toBe(true);
  });

  it.each([
    ["código desconocido", "TEAPOT"],
    ["minúsculas", "not_found"],
    ["cadena vacía", ""],
    ["código del cliente (no de la API)", "NETWORK_ERROR"],
    ["número", 404],
    ["null", null],
    ["undefined", undefined],
    ["objeto", { code: "NOT_FOUND" }],
    ["array", ["NOT_FOUND"]],
  ])("rechaza %s", (_, value) => {
    expect(isApiErrorCode(value)).toBe(false);
  });

  it("no tiene códigos repetidos", () => {
    expect(new Set(API_ERROR_CODES).size).toBe(API_ERROR_CODES.length);
  });
});
