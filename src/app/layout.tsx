import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Molar",
  description: "Sistema de gesti\u00f3n cl\u00ednica dental",
};

// Static inline script to set dark mode before paint (prevents flash).
// Content is a hardcoded string literal — no user input, no XSS risk.
const themeScript = `
  (function() {
    var theme = localStorage.getItem('theme');
    if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  })();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="h-full bg-gray-50 dark:bg-gray-900">{children}</body>
    </html>
  );
}
