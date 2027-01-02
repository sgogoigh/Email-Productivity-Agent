import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { WebMcpProvider } from "@/components/seo/WebMcpProvider";
import { AUTHOR, ENDPOINTS, SITE, siteUrl } from "@/lib/seo/site";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE.title, template: "%s | Email Productivity Agent" },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [...SITE.keywords],
  category: "productivity",
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
  creator: AUTHOR.name,
  publisher: AUTHOR.name,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  // `/` is canonical here; /about sets its own.
  alternates: {
    canonical: "/",
    types: { "text/markdown": ENDPOINTS.llmsFull, "application/json": ENDPOINTS.agent },
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    url: "/",
    locale: SITE.locale,
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
    { media: "(prefers-color-scheme: light)", color: "#f3f5f7" },
  ],
};

// Runs before paint. Dark is the default; a stored "light" choice wins. Sets both data-theme
// (tokens) and the `dark` class (Tailwind dark: and existing tests).
const THEME_INIT_SCRIPT = `(function () {
  try {
    var stored = window.localStorage.getItem("theme");
    var theme = stored === "light" ? "light" : "dark";
    var root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.classList.toggle("dark", theme === "dark");
  } catch (e) {}
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" className={`dark ${plexSans.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="describedby" type="text/markdown" href={ENDPOINTS.llms} />
        <link rel="author" href={AUTHOR.url} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <WebMcpProvider />
      </body>
    </html>
  );
}
