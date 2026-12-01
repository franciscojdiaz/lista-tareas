import { vi } from "vitest";

// Router falso que devuelve `useRouter()` de `next/navigation` en los tests de
// componentes (el mock se registra en `tests/setup/dom.ts`). Fuera de Next.js
// el hook real lanza porque no hay App Router montado.
export const routerMock = {
  refresh: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};
