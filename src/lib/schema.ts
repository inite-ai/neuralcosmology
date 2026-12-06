import type { SupportedLocale } from "@/lib/get-locale";
import { SUPPORTED_LOCALES } from "@/lib/get-locale";
import { ogCoverFor } from "@/content/books";

export const SITE_URL = "https://neuralcosmology.com";
export const AUTHOR_NAME = "Mikhail Savchenko";
export const AUTHOR_URL = `${SITE_URL}/en/about`;
// Cross-domain entity reconciliation: every social/profile URL the author owns,
// plus the sister site mikefluff.com (business/consulting identity of the same
// person). This is the primary signal that ties "Mikhail Savchenko" (research)
// and "Mike Fluff" (business) into one Knowledge-Graph entity for LLMs and SERPs.
export const AUTHOR_SAME_AS = [
  "https://www.mikefluff.com",
  "https://www.mikefluff.com/#person",
  "https://nobody-quits.com",
  "https://nobody-quits.com/#mike-fluff",
  "https://soundcloud.com/mike-fluff",
  "https://www.linkedin.com/in/mikefluff/",
  "https://twitter.com/mikefluff",
  "https://t.me/mikefluff",
  "https://t.me/neuralcosmology",
  "https://github.com/neuralcosmology",
  "https://github.com/mikefluff",
  "https://orcid.org/0009-0006-2873-9925",
];
// Who he is not. The bare name belongs to several people who outrank this site
// in search: the FC Krasnodar goalkeeping coach with the English Wikipedia
// article, a Soviet Ukrainian playwright, a Belgorod regional deputy. Answers
// to "who is Mikhail Savchenko" picked one of them. Kept word for word in step
// with lib/author.ts on mikefluff.com.
export const AUTHOR_DISAMBIGUATION =
  "Mikhail Savchenko, independent researcher behind Neural Cosmology and author of “Nobody Writes Code Anymore” and “Nobody Owns Money”, technology and AI consultant (Mike Fluff, mikefluff.com), and of “From Voltage to Prompt” and “Everybody Dances” at his music project Nobody Quits (nobody-quits.com). Not the footballer and FC Krasnodar goalkeeping coach Mikhail Pavlovich Savchenko, nor the Ukrainian playwright Mykhailo Savchenko, nor the Belgorod regional deputy.";
export const SITE_NAME = "Neural Cosmology";
// Локализованные названия программы: под ними её ищут и цитируют на других языках.
export const SITE_NAME_VARIANTS = ["Neural Cosmology", "Нейронная космология", "Cosmologia Neural", "Cosmología Neural", "neuralcosmology"];
export const SITE_DESCRIPTION =
  "Neural Cosmology, a falsifiable research programme by Mikhail Savchenko: books, a preprint, essays and lectures on consciousness and the universe as a learning network.";

function localeUrl(locale: SupportedLocale, path = ""): string {
  return `${SITE_URL}/${locale}${path}`;
}

export function personNode() {
  return {
    "@type": "Person",
    "@id": `${SITE_URL}/#person`,
    name: AUTHOR_NAME,
    // alternateName carries the business/consulting identity of the same person.
    // Tells LLMs and SERPs that "Mike Fluff" (mikefluff.com) and "Mikhail
    // Savchenko" (this site) are one human with two public-facing brands.
    alternateName: ["Mike Fluff", "Майк Флафф", "Михаил Савченко"],
    url: AUTHOR_URL,
    sameAs: AUTHOR_SAME_AS,
    disambiguatingDescription: AUTHOR_DISAMBIGUATION,
    jobTitle: "Independent researcher, writer",
    knowsAbout: [
      "cosmology",
      "theory of computation",
      "quantum gravity",
      "consciousness",
      "neuroscience",
      "theoretical physics",
    ],
  } as const;
}

export function organizationNode() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: SITE_NAME_VARIANTS.filter((n) => n !== SITE_NAME),
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_URL}/favicons/android-chrome-512x512.png`,
      width: 512,
      height: 512,
    },
    founder: { "@id": `${SITE_URL}/#person` },
    // Same cross-domain sameAs as Person — Organization is the author's
    // research arm; the sister business arm is at mikefluff.com (same founder).
    sameAs: AUTHOR_SAME_AS,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "editorial",
        email: "info@neuralcosmology.com",
        availableLanguage: ["en", "ru", "pt", "es"],
      },
    ],
  } as const;
}

export function websiteNode(locale: SupportedLocale, name: string, description: string) {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name,
    alternateName: SITE_NAME_VARIANTS.filter((n) => n !== name),
    description,
    inLanguage: SUPPORTED_LOCALES.map((l) => l),
    publisher: { "@id": `${SITE_URL}/#organization` },
    author: { "@id": `${SITE_URL}/#person` },
    about: { "@id": `${SITE_URL}/#person` },
    workTranslation: SUPPORTED_LOCALES.filter((l) => l !== locale).map((l) => localeUrl(l)),
  } as const;
}

export function siteGraph(locale: SupportedLocale, name: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [personNode(), organizationNode(), websiteNode(locale, name, description)],
  } as const;
}

export function breadcrumb(
  locale: SupportedLocale,
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: localeUrl(locale, it.path),
    })),
  } as const;
}

export function itemList(
  locale: SupportedLocale,
  name: string,
  description: string,
  path: string,
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${localeUrl(locale, path)}#collection`,
    url: localeUrl(locale, path),
    name,
    description,
    inLanguage: locale,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    author: { "@id": `${SITE_URL}/#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: localeUrl(locale, it.path),
        name: it.name,
      })),
    },
  } as const;
}

export function bookSchema(args: {
  locale: SupportedLocale;
  slug: string;
  title: string;
  description: string;
  synopsis: string;
  genre: string;
  status: "published" | "forthcoming" | "wip";
  coverImage: string;
  availableTranslations: { locale: string; title: string; url: string }[];
  publicationDate?: string;
  pages?: number;
  isbn?: string;
  license?: string;
  licenseUrl?: string;
  companionPaperSlug?: string;
  offer?: { price: number; currency: string };
  readUrl?: string;
}) {
  const url = localeUrl(args.locale, `/books/${args.slug}`);
  const cover = args.coverImage.startsWith("http")
    ? args.coverImage
    : `${SITE_URL}${args.coverImage}`;
  const bookStatus = {
    published: "https://schema.org/Published",
    forthcoming: "https://schema.org/Forthcoming",
    wip: "https://schema.org/Draft",
  }[args.status];
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    "@id": `${url}#book`,
    name: args.title,
    headline: args.title,
    url,
    inLanguage: args.locale,
    description: args.description,
    abstract: args.synopsis,
    genre: args.genre,
    bookFormat: "https://schema.org/EBook",
    creativeWorkStatus: bookStatus,
    // Растровая обложка первой: SVG Google в расширенных результатах не берёт.
    image: [`${SITE_URL}${ogCoverFor(args.slug, args.locale)}`, cover],
    author: { "@id": `${SITE_URL}/#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    datePublished: args.publicationDate,
    numberOfPages: args.pages,
    isbn: args.isbn,
    workTranslation: args.availableTranslations.map((t) => ({
      "@type": "Book",
      name: t.title,
      inLanguage: t.locale,
      url: t.url,
    })),
    license: args.licenseUrl,
    creditText: args.license,
    subjectOf: args.companionPaperSlug
      ? { "@id": `${SITE_URL}/${args.locale}/science/${args.companionPaperSlug}#article` }
      : undefined,
    // Онлайн-доступ к полному тексту: цена и где читать.
    offers: args.offer
      ? {
          "@type": "Offer",
          price: args.offer.price.toFixed(2),
          priceCurrency: args.offer.currency,
          availability: "https://schema.org/InStock",
          url,
          category: "Online access",
          seller: { "@id": `${SITE_URL}/#organization` },
        }
      : undefined,
    potentialAction: args.readUrl
      ? { "@type": "ReadAction", target: { "@type": "EntryPoint", urlTemplate: args.readUrl } }
      : undefined,
  } as const;
}

type Ref = {
  id: string;
  authors: string;
  year: number;
  title: string;
  venue: string;
  doi?: string;
  arxiv?: string;
};

export function scholarlyArticleSchema(args: {
  locale: SupportedLocale;
  slug: string;
  title: string;
  abstract: string;
  authors: string[];
  year: number;
  doi?: string;
  pdfPath?: string;
  codeUrl?: string;
  venue?: string;
  references?: Ref[];
  license?: string;
  licenseUrl?: string;
  companionBookSlug?: string;
}) {
  const url = localeUrl(args.locale, `/science/${args.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    "@id": `${url}#article`,
    url,
    headline: args.title,
    name: args.title,
    description: args.abstract,
    abstract: args.abstract,
    inLanguage: "en",
    datePublished: `${args.year}-01-01`,
    author: args.authors.map((n) =>
      n === AUTHOR_NAME ? { "@id": `${SITE_URL}/#person` } : { "@type": "Person", name: n },
    ),
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    identifier: args.doi
      ? [{ "@type": "PropertyValue", propertyID: "doi", value: args.doi }]
      : undefined,
    sameAs: args.doi ? `https://doi.org/${args.doi}` : undefined,
    encoding: args.pdfPath
      ? {
          "@type": "MediaObject",
          contentUrl: `${SITE_URL}${args.pdfPath}`,
          encodingFormat: "application/pdf",
        }
      : undefined,
    codeRepository: args.codeUrl,
    publication: args.venue,
    license: args.licenseUrl,
    creditText: args.license,
    citation: args.references?.map((r) => ({
      "@type": "ScholarlyArticle",
      name: r.title,
      author: r.authors,
      datePublished: String(r.year),
      publication: r.venue,
      identifier: r.doi
        ? [{ "@type": "PropertyValue", propertyID: "doi", value: r.doi }]
        : r.arxiv
          ? [{ "@type": "PropertyValue", propertyID: "arxiv", value: r.arxiv }]
          : undefined,
      sameAs: r.doi
        ? `https://doi.org/${r.doi}`
        : r.arxiv
          ? `https://arxiv.org/abs/${r.arxiv}`
          : undefined,
    })),
    workExample: args.companionBookSlug
      ? { "@id": `${SITE_URL}/${args.locale}/books/${args.companionBookSlug}#book` }
      : undefined,
  } as const;
}

export function articleSchema(args: {
  locale: SupportedLocale;
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  author?: string;
  tags?: string[];
  availableLocales: string[];
  readingTime?: number;
  license?: string;
  licenseUrl?: string;
  cover?: string;
}) {
  const url = localeUrl(args.locale, `/essays/${args.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: url,
    headline: args.title,
    name: args.title,
    description: args.description,
    inLanguage: args.locale,
    datePublished: args.datePublished,
    dateModified: args.datePublished,
    keywords: args.tags?.join(", "),
    wordCount: args.readingTime ? args.readingTime * 220 : undefined,
    timeRequired: args.readingTime ? `PT${args.readingTime}M` : undefined,
    author:
      args.author && args.author !== AUTHOR_NAME
        ? { "@type": "Person", name: args.author }
        : { "@id": `${SITE_URL}/#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    image: args.cover
      ? `${SITE_URL}${args.cover}`
      : `${SITE_URL}/api/og?title=${encodeURIComponent(args.title)}&subtitle=${encodeURIComponent(args.description)}&kind=essay`,
    workTranslation: args.availableLocales
      .filter((l) => l !== args.locale)
      .map((l) => ({
        "@type": "BlogPosting",
        inLanguage: l,
        url: `${SITE_URL}/${l}/essays/${args.slug}`,
      })),
    license: args.licenseUrl,
    creditText: args.license,
  } as const;
}

export function videoObjectSchema(args: {
  locale: SupportedLocale;
  slug: string;
  title: string;
  description: string;
  uploadDate: string;
  durationMinutes?: number;
  thumbnailUrl?: string | null;
  embedUrl?: string | null;
  contentUrl?: string;
  transcriptUrl?: string;
}) {
  const url = localeUrl(args.locale, `/lectures/${args.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${url}#video`,
    url,
    name: args.title,
    description: args.description,
    inLanguage: args.locale,
    uploadDate: args.uploadDate,
    duration: args.durationMinutes ? `PT${args.durationMinutes}M` : undefined,
    thumbnailUrl: args.thumbnailUrl || undefined,
    embedUrl: args.embedUrl || undefined,
    contentUrl: args.contentUrl,
    transcript: args.transcriptUrl,
    author: { "@id": `${SITE_URL}/#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
  } as const;
}

export function faqSchema(
  locale: SupportedLocale,
  path: string,
  entries: { question: string; answer: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${localeUrl(locale, path)}#faq`,
    inLanguage: locale,
    mainEntity: entries.map((e) => ({
      "@type": "Question",
      name: e.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: e.answer,
      },
    })),
  } as const;
}

export function profilePageSchema(locale: SupportedLocale, title: string, bio: string) {
  const url = localeUrl(locale, "/about");
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${url}#profile`,
    url,
    name: title,
    description: bio,
    inLanguage: locale,
    mainEntity: { "@id": `${SITE_URL}/#person` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
  } as const;
}

// Страница-ответ (/answers/<slug>): Article с прямым ответом + about/mentions для графа знаний.
export function answerArticleSchema(args: {
  locale: SupportedLocale;
  slug: string;
  title: string;
  question: string;
  answer: string;
  description: string;
  datePublished: string;
  dateModified: string;
  keywords: string[];
  image: string;
  availableLocales: string[];
}) {
  const url = localeUrl(args.locale, `/answers/${args.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: url,
    headline: args.title,
    alternativeHeadline: args.question,
    description: args.description,
    abstract: args.answer,
    inLanguage: args.locale,
    datePublished: args.datePublished,
    dateModified: args.dateModified,
    keywords: args.keywords.join(", "),
    image: args.image,
    author: { "@id": `${SITE_URL}/#person` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["#short-answer"] },
    workTranslation: args.availableLocales
      .filter((l) => l !== args.locale)
      .map((l) => ({ "@type": "Article", inLanguage: l, url: `${SITE_URL}/${l}/answers/${args.slug}` })),
    license: "https://creativecommons.org/licenses/by/4.0/",
  } as const;
}
