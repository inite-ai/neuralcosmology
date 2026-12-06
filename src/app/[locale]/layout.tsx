import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { fontVariables } from "../fonts";
import RevealObserver from "@/components/system/RevealObserver";
import SessionKeeper from "@/components/account/SessionKeeper";
import Analytics from "@/components/analytics/Analytics";
import { verification } from "@/content/verification";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import {
  AnnouncementBar,
  Cursor,
  ThemeToggle,
} from "@/components/layout/chrome";
import JsonLd from "@/components/seo/JsonLd";
import { siteGraph } from "@/lib/schema";
import {
  SUPPORTED_LOCALES,
  isSupportedLocale,
  type SupportedLocale,
} from "@/lib/get-locale";
import { getDict } from "@/lib/i18n";
import { social } from "@/lib/og";
import { seoTitle } from "@/content/seo";

// Корневой layout сайта: <html lang> берётся из сегмента [locale], поэтому страницы
// остаются статическими (раньше язык читался из заголовков запроса и всё становилось динамическим).
const baseMetadata: Metadata = {
  metadataBase: new URL("https://neuralcosmology.com"),
  title: "Neural Cosmology — Mikhail Savchenko",
  description:
    "Mikhail Savchenko's Neural Cosmology programme: books, a preprint, essays and lectures on consciousness and the universe as a learning network.",
  authors: [{ name: "Mikhail Savchenko", url: "https://neuralcosmology.com" }],
  creator: "Mikhail Savchenko",
  publisher: "Mikhail Savchenko",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { url: "/favicons/icon.svg", type: "image/svg+xml" },
      { url: "/favicons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      {
        url: "/favicons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const THEME_LABEL: Record<SupportedLocale, string> = {
  en: "Switch light / dark",
  ru: "Светлая / тёмная тема",
  pt: "Tema claro / escuro",
  es: "Tema claro / oscuro",
};

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: SupportedLocale = isSupportedLocale(raw) ? raw : "en";
  const dict = getDict(locale);
  const base = "https://neuralcosmology.com";
  const url = `${base}/${locale}`;
  return {
    ...baseMetadata,
    verification: {
      yandex: verification.yandex || undefined,
      other: {
        ...(verification.bing ? { "msvalidate.01": verification.bing } : {}),
        ...(verification.facebook ? { "facebook-domain-verification": verification.facebook } : {}),
      },
    },
    title: {
      default: seoTitle[locale].home,
      template: `%s | ${seoTitle[locale].suffix}`,
    },
    description: dict.meta.description,
    alternates: {
      canonical: url,
      languages: {
        en: `${base}/en`,
        ru: `${base}/ru`,
        pt: `${base}/pt`,
        es: `${base}/es`,
        "x-default": `${base}/en`,
      },
    },
    ...social({
      title: seoTitle[locale].home,
      description: dict.meta.description,
      url,
      kind: "home",
      locale,
    }),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isSupportedLocale(raw)) notFound();
  const locale: SupportedLocale = raw;
  const dict = getDict(locale);
  return (
    <html
      lang={locale === "pt" ? "pt-BR" : locale}
      suppressHydrationWarning
      className={fontVariables}
    >
      <head>
        {/* Анимации проявления включаются только при живом JS; язык страницы запоминается
            в cookie для редиректа с корня (сервер его не ставит, чтобы HTML кэшировался). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              `(function(){var d=document.documentElement;d.classList.add('js');try{if(!/(^|; )i18nextLng=${locale}(;|$)/.test(document.cookie))document.cookie='i18nextLng=${locale};path=/;max-age=31536000;samesite=lax;secure'}catch(e){}try{var t=localStorage.getItem('nc-theme');if(t==='dark'||t==='light')d.classList.add(t);if(localStorage.getItem('nc-banner')==='library-2026-09')d.classList.add('banner-off')}catch(e){}if(/^\\/[a-z]{2}\\/read\\/[^/]+\\/[^/]+/.test(location.pathname))d.classList.add('banner-off')})()`,
          }}
        />
        {/*
          IndieWeb rel="me" chain: bidirectional identity claim across the
          author's domains and social profiles. Combined with reciprocal
          rel="me" on the linked properties (notably mikefluff.com), this is a
          publicly verifiable "this is also me" signal for IndieAuth,
          Mastodon-style verification, and LLM crawlers that build
          author-identity graphs.
        */}
        <link rel="me" href="https://www.mikefluff.com/" />
        <link rel="me" href="https://nobody-quits.com/" />
        <link rel="me" href="https://soundcloud.com/mike-fluff" />
        <link rel="me" href="https://t.me/neuralcosmology" />
        <link rel="me" href="https://t.me/mikefluff" />
        <link rel="me" href="https://github.com/neuralcosmology" />
        <link rel="me" href="https://github.com/mikefluff" />
        <link rel="me" href="https://twitter.com/mikefluff" />
        <link rel="me" href="https://www.linkedin.com/in/mikefluff/" />
      </head>
      <body className="bg-bg text-fg antialiased">
        <JsonLd
          id="site-graph"
          data={siteGraph(locale, dict.meta.title, dict.meta.description)}
        />
        {/* Cloudflare подменяет адреса почты ссылкой /cdn-cgi/l/email-protection: человеку её
            чинит скрипт, а агент и поисковик получают 404. Адрес и так открыт в llms.txt. */}
        <div hidden dangerouslySetInnerHTML={{ __html: "<!--email_off-->" }} />
        <AnnouncementBar locale={locale} />
        <Header locale={locale} />
        {children}
        <Footer locale={locale} />
        <ThemeToggle label={THEME_LABEL[locale]} />
        <Cursor />
        <RevealObserver />
        <Analytics />
        <SessionKeeper />
        <div hidden dangerouslySetInnerHTML={{ __html: "<!--/email_off-->" }} />
      </body>
    </html>
  );
}
