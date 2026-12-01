import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Equivalente al alias `@/*` de tsconfig.json.
const alias = { "@": fileURLToPath(new URL("./", import.meta.url)) };

/** Base de datos exclusiva de los tests: nunca la de desarrollo (`lista-tareas`). */
const TEST_DB_NAME = "lista-tareas-test";

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    restoreMocks: true,
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "api",
          environment: "node",
          include: ["tests/api/**/*.test.ts"],
          setupFiles: ["tests/setup/mongo.ts"],
          env: {
            MONGODB_URI: process.env.MONGODB_URI_TEST ?? "mongodb://localhost:27017",
            MONGODB_DB: TEST_DB_NAME,
          },
          // Todos los archivos comparten la colección de la BD de test: se
          // ejecutan en serie para que el `beforeEach` de uno no borre los
          // datos de otro.
          fileParallelism: false,
        },
      },
      {
        extends: true,
        test: {
          name: "components",
          environment: "jsdom",
          include: ["tests/components/**/*.test.tsx"],
          setupFiles: ["tests/setup/dom.ts"],
        },
      },
    ],
  },
});
