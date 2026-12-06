"use client";
import Link from "next/link";
import { PRIVACY } from "@/content/privacy";
import { usePathname } from "next/navigation";
import type { SupportedLocale } from "@/lib/get-locale";
import { answersUi } from "@/content/answers-ui";
import { experimentsUi } from "@/content/experiments-ui";
import { getDict } from "@/lib/i18n";

// Sister-site cross-promo strings. Kept inline (not in the central Dict) to
// avoid widening the typed dictionary for a single recurring blurb.
const SISTER: Record<SupportedLocale, { eyebrow: string; body: string; cta: string }> = {
  en: {
    eyebrow: "Sister site",
    body: "I also run a business and consulting practice as Mike Fluff: AI automation, regulatory immunity, tech surgery and courses.",
    cta: "Visit mikefluff.com",
  },
  ru: {
    eyebrow: "Родственный сайт",
    body: "Ещё я веду бизнес-практику под именем Mike Fluff: ИИ-автоматизация, регуляторный иммунитет, технологическая хирургия и курсы.",
    cta: "Открыть mikefluff.com",
  },
  pt: {
    eyebrow: "Site-irmão",
    body: "Também conduzo uma consultoria de negócios como Mike Fluff: automação com IA, imunidade regulatória, cirurgia tecnológica e cursos.",
    cta: "Abrir mikefluff.com",
  },
  es: {
    eyebrow: "Sitio hermano",
    body: "También llevo una consultoría de negocios como Mike Fluff: automatización con IA, inmunidad regulatoria, cirugía tecnológica y cursos.",
    cta: "Abrir mikefluff.com",
  },
};

// Музыкальный проект того же автора и его две книги о музыке.
const MUSIC: Record<SupportedLocale, { eyebrow: string; body: string; cta: string }> = {
  en: { eyebrow: "Music", body: "Nobody Quits is my electronic music project, played live with AI agents. Its site has my two books on music: how machines learned to make it, and the dance floor as a model of society.", cta: "Visit nobody-quits.com" },
  ru: { eyebrow: "Музыка", body: "Nobody Quits — мой электронный проект, который я играю вживую с ИИ-агентами. На его сайте две мои книги о музыке: как машины научились её делать и танцпол как модель общества.", cta: "Открыть nobody-quits.com" },
  pt: { eyebrow: "Música", body: "Nobody Quits é o meu projeto de música eletrônica, tocado ao vivo com agentes de IA. O site traz os meus dois livros sobre música: como as máquinas aprenderam a fazê-la e a pista como modelo da sociedade.", cta: "Abrir nobody-quits.com" },
  es: { eyebrow: "Música", body: "Nobody Quits es mi proyecto de música electrónica, que toco en directo con agentes de IA. Su sitio reúne mis dos libros sobre música: cómo las máquinas aprendieron a hacerla y la pista como modelo de la sociedad.", cta: "Abrir nobody-quits.com" },
};

export default function Footer({ locale }: { locale: SupportedLocale }) {
  const dict = getDict(locale);
  const pathname = usePathname();
  if (pathname && /^\/[a-z]{2}\/read\/[^/]+\/[^/]+/.test(pathname)) return null;
  const sister = SISTER[locale];
  const music = MUSIC[locale];
  const cols = [
    {
      title: dict.footer.columns.read,
      links: [
        { label: dict.footer.links.books, href: `/${locale}/books` },
        { label: dict.footer.links.essays, href: `/${locale}/essays` },
        { label: dict.nav.lectures, href: `/${locale}/lectures` },
        { label: dict.footer.links.science, href: `/${locale}/science` },
      ],
    },
    {
      title: dict.footer.columns.research,
      links: [
        { label: experimentsUi[locale].nav, href: `/${locale}/experiments` },
        { label: answersUi[locale].nav, href: `/${locale}/answers` },
        {
          label: dict.footer.links.pointer,
          href: `/${locale}/science/pointer-architecture`,
        },
      ],
    },
    {
      title: dict.footer.columns.contact,
      links: [
        { label: dict.footer.links.about, href: `/${locale}/about` },
        { label: dict.footer.links.press, href: `/${locale}/rights` },
        { label: dict.footer.links.ai, href: "/llms.txt" },
        { label: "Telegram", href: "https://t.me/neuralcosmology" },
        { label: dict.footer.links.github, href: "https://github.com/neuralcosmology" },
      ],
    },
  ];

  return (
    <footer id="footer" className="bg-bg-sunk rule-t">
      <div className="px-5 md:px-10">
        <div className="rails mx-auto max-w-sheet">
          <div className="grid md:grid-cols-[1.3fr_2fr]">
            <div className="py-14 md:px-10 md:py-20">
              <Link
                href={`/${locale}`}
                className="block font-display text-[clamp(3.25rem,9vw,6.5rem)] leading-[0.92] tracking-[-0.02em] text-fg hover:text-primary transition-colors"
              >
                Neural
                <br />
                <em className="italic text-fg-secondary">Cosmology</em>
              </Link>
              <p className="mt-6 max-w-xs text-fg-secondary">{dict.footer.tagline}</p>
            </div>
            <div className="grid grid-cols-2 rule-t sm:grid-cols-3 md:border-t-0">
              {cols.map((col, i) => (
                <div
                  key={col.title}
                  className={`py-8 md:rule-l md:px-8 md:py-20 ${i === 2 ? "col-span-2 rule-t sm:col-span-1 sm:border-t-0" : ""}`}
                >
                  <p className="label text-muted mb-4">{col.title}</p>
                  <ul>
                    {col.links.map((l) => {
                      const external = /^(https?:|mailto:|\/llms\.txt)/.test(l.href);
                      const cls = "inline-flex min-h-10 items-center text-fg-secondary hover:text-fg transition-colors";
                      return (
                        <li key={l.href}>
                          {external ? (
                            <a href={l.href} className={cls} rel="noopener noreferrer" target={l.href.startsWith("http") ? "_blank" : undefined}>
                              {l.label}
                            </a>
                          ) : (
                            <Link href={l.href} className={cls}>
                              {l.label}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/*
            Sister-site cross-promo: сквозная тематическая ссылка на бизнес-бренд
            автора (mikefluff.com) с rel="me" — сигнал сущности для поисковиков.
          */}
          <div className="flex flex-col gap-4 rule-t py-8 md:flex-row md:items-center md:justify-between md:px-10">
            <div className="min-w-0">
              <p className="label text-primary mb-2">{sister.eyebrow}</p>
              <p className="max-w-2xl text-sm leading-relaxed text-fg-secondary">{sister.body}</p>
            </div>
            <a
              href="https://www.mikefluff.com"
              rel="me noopener"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm hairline border-fg/70 px-5 label text-fg hover:bg-fg hover:text-bg transition-colors"
            >
              {sister.cta} →
            </a>
          </div>

          <div className="flex flex-col gap-4 rule-t py-8 md:flex-row md:items-center md:justify-between md:px-10">
            <div className="min-w-0">
              <p className="label text-primary mb-2">{music.eyebrow}</p>
              <p className="max-w-2xl text-sm leading-relaxed text-fg-secondary">{music.body}</p>
            </div>
            <a
              href="https://nobody-quits.com"
              rel="me noopener"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm hairline border-fg/70 px-5 label text-fg hover:bg-fg hover:text-bg transition-colors"
            >
              {music.cta} →
            </a>
          </div>

          <div className="flex flex-col gap-2 rule-t py-6 label text-muted sm:flex-row sm:items-center sm:justify-between md:px-10">
            <span>
              © {new Date().getFullYear()} {dict.siteName}. {dict.footer.copyright}
            </span>
            <Link href={`/${locale}/privacy`} className="hover:text-fg transition-colors">{PRIVACY[locale].title}</Link>
            <a href="mailto:info@neuralcosmology.com" className="hover:text-fg transition-colors normal-case tracking-normal">
              info@neuralcosmology.com
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
