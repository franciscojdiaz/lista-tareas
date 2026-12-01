import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, readJsonBody } from "@/lib/http";
import { chunkedRequest } from "../helpers/requests";

const TEST_URL = "http://localhost/api/tasks";

function jsonRequest(body: string, headers: Record<string, string> = {}): Request {
  return new Request(TEST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

/** Devuelve la respuesta de error, fallando el test si la lectura tuvo éxito. */
async function expectFailure(request: Request) {
  const result = await readJsonBody(request);
  if (result.ok) throw new Error("Se esperaba que readJsonBody fallara");
  return { status: result.response.status, body: await result.response.json() };
}

describe("readJsonBody", () => {
  it("devuelve el JSON parseado si la petición es correcta", async () => {
    const result = await readJsonBody(jsonRequest('{"title":"Leer"}'));
    expect(result).toEqual({ ok: true, body: { title: "Leer" } });
  });

  it.each(["application/json; charset=utf-8", "Application/JSON"])(
    "acepta el Content-Type «%s»",
    async (contentType) => {
      const result = await readJsonBody(jsonRequest("[1]", { "Content-Type": contentType }));
      expect(result).toEqual({ ok: true, body: [1] });
    },
  );

  describe("415 si el Content-Type no es application/json", () => {
    it.each(["text/plain", "application/x-www-form-urlencoded", "multipart/form-data"])(
      "con %s",
      async (contentType) => {
        const failure = await expectFailure(
          jsonRequest('{"title":"x"}', { "Content-Type": contentType }),
        );
        expect(failure).toEqual({
          status: 415,
          body: {
            error: "El cuerpo debe enviarse como application/json.",
            code: "UNSUPPORTED_MEDIA_TYPE",
          },
        });
      },
    );

    it("sin cabecera Content-Type", async () => {
      const request = new Request(TEST_URL, { method: "POST" });
      expect(await expectFailure(request)).toMatchObject({
        status: 415,
        body: { code: "UNSUPPORTED_MEDIA_TYPE" },
      });
    });
  });

  describe("413 si el cuerpo supera el límite", () => {
    const tooLarge = {
      status: 413,
      body: { error: "El cuerpo de la petición es demasiado grande.", code: "PAYLOAD_TOO_LARGE" },
    };

    it("por Content-Length declarado, sin llegar a leer el cuerpo", async () => {
      const request = jsonRequest("{}", { "Content-Length": String(MAX_BODY_BYTES + 1) });
      expect(await expectFailure(request)).toEqual(tooLarge);
      expect(request.bodyUsed).toBe(false);
    });

    it("por el tamaño real del cuerpo (en bytes, no en caracteres)", async () => {
      // «ñ» ocupa 2 bytes en UTF-8: 2047 «ñ» + `""` = 4096 bytes; una más, 4098.
      const fits = JSON.stringify("ñ".repeat(MAX_BODY_BYTES / 2 - 1));
      const exceeds = JSON.stringify("ñ".repeat(MAX_BODY_BYTES / 2));

      const request = jsonRequest(exceeds);
      // Sin Content-Length declarado: el 413 sale de contar los bytes leídos.
      expect(request.headers.get("content-length")).toBeNull();

      expect(await readJsonBody(jsonRequest(fits))).toMatchObject({ ok: true });
      expect(await expectFailure(request)).toEqual(tooLarge);
    });

    it("con transferencia chunked sin Content-Length", async () => {
      const chunk = `"${"a".repeat(1024)}`;
      const request = chunkedRequest(TEST_URL, [chunk, chunk, chunk, chunk, chunk, '"']);
      expect(request.headers.get("content-length")).toBeNull();
      expect(await expectFailure(request)).toEqual(tooLarge);
    });

    it("acepta un cuerpo chunked que no supera el límite", async () => {
      const request = chunkedRequest(TEST_URL, ['{"title":', '"Leer"}']);
      expect(await readJsonBody(request)).toEqual({ ok: true, body: { title: "Leer" } });
    });
  });

  describe("400 si el JSON no es válido", () => {
    it.each([
      ["JSON mal formado", "{title: x}"],
      ["cuerpo vacío", ""],
      ["JSON truncado", '{"title":"Le'],
    ])("%s", async (_, body) => {
      expect(await expectFailure(jsonRequest(body))).toEqual({
        status: 400,
        body: { error: "El cuerpo de la petición debe ser JSON válido.", code: "INVALID_JSON" },
      });
    });
  });
});
