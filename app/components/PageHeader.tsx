"use client";

import { useTranslations } from "./I18nProvider";

/**
 * Título y subtítulo de la página. Es Client Component para cambiar de idioma
 * a la vez que el resto de la interfaz, sin esperar al `router.refresh()`.
 */
export default function PageHeader() {
  const t = useTranslations();

  return (
    <header className="mb-8">
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        {t.page.title}
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">{t.page.subtitle}</p>
    </header>
  );
}
