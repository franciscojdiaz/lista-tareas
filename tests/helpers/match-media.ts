// `window.matchMedia` controlable para simular la preferencia de color del
// sistema operativo (`prefers-color-scheme`). El setup de jsdom restaura la
// implementación por defecto después de cada test.

type ChangeListener = (event: MediaQueryListEvent) => void;

/** Implementación mínima: ninguna media query coincide y nunca cambia. */
export function defaultMatchMedia(query: string): MediaQueryList {
  return {
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
}

/**
 * Instala un `matchMedia` en el que `(prefers-color-scheme: dark)` vale
 * `prefersDark`. `setPrefersDark` cambia la preferencia y notifica a los
 * suscriptores, como cuando el usuario cambia el tema del SO.
 */
export function mockPrefersColorScheme(prefersDark: boolean) {
  let dark = prefersDark;
  const listeners = new Set<ChangeListener>();

  window.matchMedia = (query: string): MediaQueryList => {
    const isDarkQuery = query.replace(/\s/g, "") === "(prefers-color-scheme:dark)";
    return {
      get matches() {
        return isDarkQuery && dark;
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: ChangeListener) => {
        if (isDarkQuery) listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: ChangeListener) => {
        listeners.delete(listener);
      },
      addListener: (listener: ChangeListener) => {
        if (isDarkQuery) listeners.add(listener);
      },
      removeListener: (listener: ChangeListener) => {
        listeners.delete(listener);
      },
      dispatchEvent: () => false,
    } as MediaQueryList;
  };

  return {
    setPrefersDark(value: boolean) {
      dark = value;
      const event = { matches: value, media: "(prefers-color-scheme: dark)" } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
    /** Suscriptores activos (para comprobar que se limpian). */
    listenerCount: () => listeners.size,
  };
}
