"use client";

import type { ChangeEvent } from "react";
import { LOCALES, LOCALE_NAMES, isLocale } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";
import { toggleTheme } from "./ThemeProvider";

const labelClass = "text-sm font-medium text-zinc-600 dark:text-zinc-400";

const selectClass =
  "min-h-11 rounded-md border border-zinc-500 bg-white px-2 py-1 text-base text-zinc-900 sm:min-h-9 sm:text-sm dark:bg-zinc-950 dark:text-zinc-100";

const themeButtonClass =
  "relative inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-500 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 motion-reduce:transition-none sm:size-9 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

// Los dos iconos se superponen; la clase `dark` de <html> decide cuál se ve.
const iconClass =
  "absolute size-5 transition duration-300 ease-out motion-reduce:transition-none";

/** Selector de idioma y botón de tema de la barra de utilidades (arriba a la derecha). */
export default function PreferenceControls() {
  const { locale, t, setLocale } = useI18n();

  function handleLocaleChange(event: ChangeEvent<HTMLSelectElement>) {
    if (isLocale(event.target.value)) setLocale(event.target.value);
  }

  return (
    <div
      role="group"
      aria-label={t.preferences.label}
      className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2"
    >
      <div className="flex items-center gap-2">
        <label htmlFor="locale-select" className={labelClass}>
          {t.preferences.language}
        </label>
        <select
          id="locale-select"
          value={locale}
          onChange={handleLocaleChange}
          className={selectClass}
        >
          {LOCALES.map((value) => (
            <option key={value} value={value} lang={value}>
              {LOCALE_NAMES[value]}
            </option>
          ))}
        </select>
      </div>

      {/*
        El tema aplicado puede depender del SO (sin preferencia guardada), que
        el servidor no conoce: el icono y el nombre accesible se eligen con CSS
        (variante `dark:`), no con estado de React, para que el HTML del
        servidor y el del cliente coincidan al hidratar.
      */}
      <button
        type="button"
        onClick={toggleTheme}
        title={t.preferences.themeToggleTitle}
        className={themeButtonClass}
      >
        <span className="sr-only dark:hidden">{t.preferences.switchToDark}</span>
        <span className="sr-only hidden dark:inline">{t.preferences.switchToLight}</span>
        <MoonIcon
          className={`${iconClass} scale-100 rotate-0 opacity-100 dark:scale-50 dark:-rotate-90 dark:opacity-0`}
        />
        <SunIcon
          className={`${iconClass} scale-50 rotate-90 opacity-0 dark:scale-100 dark:rotate-0 dark:opacity-100`}
        />
      </button>
    </div>
  );
}

function MoonIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

function SunIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}
