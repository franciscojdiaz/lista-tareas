import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { cookies } from "next/headers";
import { getDictionary } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { THEME_COOKIE, THEME_INIT_SCRIPT, isTheme } from "@/lib/theme";
import { I18nProvider } from "./components/I18nProvider";
import ThemeProvider from "./components/ThemeProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// El idioma sale de la petición (cookie `locale` / `Accept-Language`) y fija
// `<html lang>`, así que todo el documento depende de la petición: no hay un
// hijo que envolver en <Suspense>. Con Cache Components eso exige declarar que
// la ruta puede bloquear; se renderiza en cada petición (la lista de tareas ya
// se cargaba en el cliente, así que no se pierde contenido estático útil).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return {
    title: t.metadata.title,
    description: t.metadata.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  // El layout ya es dinámico: la cookie de tema permite pintar el modo oscuro
  // fijo desde el servidor. Con «Sistema» decide el script inline.
  const themeCookie = (await cookies()).get(THEME_COOKIE)?.value;
  const initialTheme = isTheme(themeCookie) ? themeCookie : "system";
  const darkClass = initialTheme === "dark" ? " dark" : "";

  return (
    // `suppressHydrationWarning`: el script inline puede cambiar la clase `dark`
    // antes de hidratar (modo Sistema, o cookie desfasada respecto a localStorage).
    <html
      lang={locale}
      className={`${geistSans.variable} h-full antialiased${darkClass}`}
      suppressHydrationWarning
    >
      <head>
        {/* Aplica el tema antes del primer pintado (sin destello). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <ThemeProvider initialTheme={initialTheme}>
          <I18nProvider initialLocale={locale}>{children}</I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
