"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  getDictionary,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

// Sin proveedor (p. ej. en tests de un componente aislado) se usa español.
const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  t: getDictionary(DEFAULT_LOCALE),
  setLocale: () => {},
});

interface I18nProviderProps {
  /** Idioma resuelto en el servidor (cookie o `Accept-Language`). */
  initialLocale: Locale;
  children: ReactNode;
}

/**
 * Da a los Client Components el idioma actual y su diccionario. Al cambiar de
 * idioma, toda la interfaz (que son Client Components) se re-renderiza al
 * instante; además se guarda la cookie y se refresca la ruta solo para que el
 * servidor vuelva a generar el `<title>`/description en el idioma elegido.
 */
export function I18nProvider({ initialLocale, children }: I18nProviderProps) {
  const router = useRouter();
  const [locale, setLocaleState] = useState(initialLocale);
  const [, startTransition] = useTransition();

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE}=${next}; max-age=${LOCALE_COOKIE_MAX_AGE}; path=/; SameSite=Lax`;
      document.documentElement.lang = next;
      // Refresco sin recargar: conserva el estado de los Client Components.
      startTransition(() => router.refresh());
    },
    [router],
  );

  const value = useMemo(
    () => ({ locale, t: getDictionary(locale), setLocale }),
    [locale, setLocale],
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

/** Idioma actual, su diccionario y la función para cambiarlo. */
export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

/** Diccionario del idioma actual. */
export function useTranslations(): Dictionary {
  return useContext(I18nContext).t;
}
