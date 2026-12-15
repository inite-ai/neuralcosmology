import "server-only";
import { SUPPORTED_LOCALES, isSupportedLocale, type SupportedLocale } from "@/lib/get-locale";
import { markdownFor } from "@/lib/agent/markdown";
import { search } from "@/lib/agent/search";
import { catalog } from "@/lib/agent/catalog";
import { CheckoutError, createAgentCheckout } from "@/lib/agent/checkout";
import { ownsBook } from "@/lib/access";
import { books, coverFor } from "@/content/books";
import { siteUrl, type AgentPrincipal } from "@/lib/auth";
import {
  catalogApp,
  clientIp,
  confirmApp,
  createSiteMcp,
  jsonResult,
  memoryConsentStore,
  orderApp,
  withConsent,
  type InputRequired,
  type ToolTurn,
  protectedResource,
  result,
  textResult,
  type SiteTool,
  type ToolResult,
} from "@inite/mcp/site";
import { LIBRARY_ITEM, PRICES, formatPrice, type Currency } from "@/content/pricing";
import { readerTools } from "@inite/reader/mcp";
import { billing } from "@/lib/billing";
import { db, dbConfigured } from "@/lib/db";
import { sendMail } from "@/lib/mail";

/** Код подтверждения для клиента без форм и карточек: только на подтверждённую почту читателя. */
async function sendConsentCode({ principal, message, code, expiresAt }: { principal: string; message: string; code: string; expiresAt: Date }): Promise<boolean> {
  if (!principal || !dbConfigured()) return false;
  const sql = await db();
  const [r] = await sql<{ email: string | null; email_verified: boolean }[]>`SELECT email, email_verified FROM readers WHERE user_id = ${principal}`.catch(() => []);
  if (!r?.email || !r.email_verified) return false;
  const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60_000));
  return sendMail(
    r.email,
    `Your confirmation code: ${code}`,
    `An AI agent you use asks you to confirm this on neuralcosmology.com:\n\n${message}\n\nIf you agree, tell the agent this code: ${code}\nIt works for ${minutes} minutes. If you did not ask for this, ignore this letter.`,
  );
}
import { reader as bookReader, fromToken, type SiteSession } from "@/lib/reader/reader.server";
// Версия MCP одна на сайт и реестр; растёт только с тем, что видит агент (scripts/mcp-surface.mjs).
import serverJson from "../../../server.json";

// MCP-сервер сайта на @inite/mcp/site (Streamable HTTP без сессий, ответы
// JSON). Две точки: /mcp — без входа; /mcp/account — агент вошёл от имени
// читателя через INITE Auth (OAuth), заказы ложатся на его аккаунт, купленные
// книги читаются целиком, заказ сразу оплачивается из кошелька INITE, если
// читатель это разрешил.

export type Reader = { sub: string; email?: string };
/** `person`: тот же читатель для инструментов читалки (@inite/reader); null на /mcp. */
export type Ctx = { reader: Reader | null; person: SiteSession | null; ip: string };

/** /mcp/account: метаданные RFC 9728 и 401, с которого MCP-клиент начинает вход. */
/** Говорить от имени читателя о книге: комментарий в обсуждении главы, заметка автору. */
export const SCOPE_DISCUSS = "neuralcosmology:discuss";
/** Почта автора: заметки читателей, задержанные комментарии, публикация и скрытие. Только аккаунту автора. */
export const SCOPE_AUTHOR = "neuralcosmology:author";
export const READER_SCOPES = [SCOPE_DISCUSS, SCOPE_AUTHOR] as const;
/** Что /mcp/account объявляет в RFC 9728: вход (openid, profile, email) и области инструментов читалки. */
export const ACCOUNT_SCOPES = ["openid", "profile", "email", ...READER_SCOPES];

export const account = () =>
  protectedResource({
    site: siteUrl(),
    path: "/mcp/account",
    name: "Neural Cosmology",
    scopes: ACCOUNT_SCOPES,
    documentation: `${siteUrl()}/llms.txt`,
  });

/**
 * /mcp/account: токен INITE проверяется (подпись, издатель, срок, audience — этот
 * ресурс), его области уходят в principal, и @inite/mcp/site сверяет их с областью
 * инструмента: без нужной — 403 insufficient_scope. Инструменты без области
 * (read, my_library, create_checkout, …) областей не требуют, как и раньше.
 * `authenticate` подставляют тесты со своими ключами.
 */
export function accountEndpoint(authenticate: (token: string) => Promise<AgentPrincipal | null>) {
  return mcp.route({
    resource: account(),
    authenticate: (token) => authenticate(token),
    context: (req, principal) => {
      const r = principal as AgentPrincipal;
      return { reader: { sub: r.sub, email: r.emailVerified ? r.email : undefined }, person: fromToken(r), ip: clientIp(req) };
    },
    rateLimit: { limit: 60, windowSeconds: 60 },
  });
}

/** Аудитории, для которых выпущен токен /mcp/account (RFC 8707): сам эндпоинт, /mcp и сайт. */
export const accountAudiences = () => {
  const site = siteUrl();
  return [`${site}/mcp/account`, `${site}/mcp`, site];
};

const localeSchema = { type: "string", enum: [...SUPPORTED_LOCALES], description: "Language: en, ru, pt or es." };

function tools(ctx: Ctx) {
  const list: Omit<SiteTool<Ctx>, "call">[] = [
    {
      name: "search",
      title: "Search the site",
      description:
        "Search Neural Cosmology: answers to questions about consciousness, cosmology, physics and biology; essays; interactive experiments; books and their chapters. Returns titles, URLs and markdown URLs to pass to read.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "What to look for, in any of the four languages." },
          locale: localeSchema,
          limit: { type: "integer", minimum: 1, maximum: 25, default: 10 },
        },
        required: ["query"],
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: "read",
      title: "Read a page",
      description: ctx.reader
        ? "Read any page of the site as markdown: an answer, essay, experiment, book page or chapter. Chapters of free books and of books the signed-in reader owns come in full; other paid chapters give their open opening."
        : "Read any page of the site as markdown: an answer, essay, experiment, book page or chapter. Free books (freeForContact in list_books) come in full, without sign-in. Paid chapters give their open opening and how to buy the book.",
      inputSchema: {
        type: "object",
        properties: { url: { type: "string", description: "Page URL or path, e.g. /en/answers/what-is-dark-matter." } },
        required: ["url"],
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: "list_books",
      title: "List books and prices",
      description:
        "The books, their languages, chapters (free, open opening, or paid) and prices of online access in each currency.",
      inputSchema: { type: "object", properties: { locale: localeSchema } },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    {
      name: "create_checkout",
      title: "Open a checkout",
      description: ctx.reader
        ? "Open a checkout for online access to a book (or the whole library) for the signed-in reader. Returns a payment link to give to the reader; nothing is charged until they pay."
        : "Open a checkout for online access to a book (or the whole library) for a reader, tied to their email. Returns a payment link to give to the reader; nothing is charged until they pay. After paying, the reader signs in on the site with that email and the book is theirs.",
      inputSchema: {
        type: "object",
        properties: {
          item: { type: "string", description: 'A book slug from list_books, or "library".' },
          email: ctx.reader
            ? { type: "string", description: "Not needed: the order goes to the signed-in reader." }
            : { type: "string", description: "The reader's email." },
          currency: { type: "string", description: "USD, RUB or BRL. Default: by language." },
          locale: localeSchema,
        },
        required: ctx.reader ? ["item"] : ["item", "email"],
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
  ];
  if (ctx.reader) {
    list.push({
      name: "my_library",
      title: "The reader's books",
      description: "Which books the signed-in reader owns and can read in full.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true, openWorldHint: false },
    });
  }
  return list;
}

const text = textResult;
const json = jsonResult;

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const loc = (v: unknown): SupportedLocale | undefined => (typeof v === "string" && isSupportedLocale(v) ? v : undefined);

// Не больше нескольких заказов в минуту с одного адреса: инструмент открыт всем.
const checkouts = new Map<string, number[]>();
function allowCheckout(ip: string): boolean {
  const now = Date.now();
  const recent = (checkouts.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 5) return false;
  checkouts.set(ip, [...recent, now]);
  return true;
}

async function owned(reader: Reader): Promise<Set<string>> {
  const out = new Set<string>();
  for (const b of books) if (await ownsBook({ sub: reader.sub, email: reader.email, emailVerified: Boolean(reader.email) }, b.slug)) out.add(b.slug);
  return out;
}

async function callTool(name: string, args: Record<string, unknown>, ctx: Ctx, turn?: ToolTurn): Promise<ToolResult | InputRequired | null> {
  switch (name) {
    case "search": {
      const query = str(args.query);
      if (!query) return text("query is required", true);
      const limit = typeof args.limit === "number" ? args.limit : 10;
      return json({ results: search(query, loc(args.locale), limit) });
    }
    case "read": {
      const raw = str(args.url);
      if (!raw) return text("url is required", true);
      let path = raw.trim();
      try {
        const u = new URL(path, siteUrl());
        if (u.origin !== new URL(siteUrl()).origin) return text("Only pages of this site can be read.", true);
        path = u.pathname;
      } catch {
        return text("Not a URL or path of this site.", true);
      }
      const mine = ctx.reader ? await owned(ctx.reader) : new Set<string>();
      const md = markdownFor(path, { unlocked: (slug) => mine.has(slug), agent: true });
      return md ? text(md.body) : text(`No page at ${path}. Use search to find one.`, true);
    }
    case "list_books": {
      // The catalog as data, plus `items` for the card in the chat.
      const site = siteUrl();
      const locale = loc(args.locale) ?? "en";
      const items = books
        .filter((b) => catalog().books.find((c) => c.slug === b.slug)?.online)
        .map((b) => ({
          title: b.titles[locale] ?? b.titles.en,
          subtitle: (b.hook as Record<string, string>)[locale] ?? (b.hook as Record<string, string>).en,
          image: b.coverImage ? `${site}${coverFor(b, locale)}` : undefined,
          price: b.freeForContact ? "Free with sign-in" : formatPrice(PRICES.book.USD, "USD"),
          url: `${site}/${locale}/books/${b.slug}`,
          ...(ctx.reader && !b.freeForContact
            ? { action: { tool: "create_checkout", arguments: { item: b.slug, locale }, label: "Buy" } }
            : {}),
        }));
      return json({ ...catalog(), title: "Neural Cosmology · books", items });
    }
    case "create_checkout": {
      const item = str(args.item);
      if (!item) return text("item is required", true);
      if (!allowCheckout(ctx.ip)) return text("Too many checkouts from here; try again in a minute.", true);
      try {
        const res = await createAgentCheckout({
          item,
          locale: loc(args.locale) ?? "en",
          currency: str(args.currency),
          email: ctx.reader ? ctx.reader.email : str(args.email),
          userId: ctx.reader?.sub,
        });
        // What the order card shows: the book, the price, and the ways to pay.
        const book = books.find((b) => b.slug === res.item);
        // The reader allowed this site to charge their wallet: still, this one purchase is theirs
        // to confirm, not the model's (owner decision 3, 09.11.2026). Billing refuses without the proof.
        if (res.wallet?.status === "needs_consent" && ctx.reader) {
          const title = res.item === LIBRARY_ITEM ? "The whole library" : (book?.titles.en ?? res.item);
          const price = formatPrice(PRICES[res.item === LIBRARY_ITEM ? "library" : "book"][res.currency as Currency], res.currency as Currency);
          const yes = turn ? await turn.consent("pay", { message: `Pay ${price} for "${title}" from your INITE wallet?`, summary: { Item: title, Price: price, From: "Your INITE wallet" } }) : null;
          if (yes?.status === "pending") return yes.result;
          if (yes?.status === "confirmed") {
            const paid = await billing().payFromWallet(res.sessionId, ctx.reader.sub, { returnTo: res.returnTo, consent: { via: yes.proof.via, nonce: yes.proof.nonce } });
            res.wallet = paid.status === "unavailable" || paid.status === "needs_consent" ? undefined : paid;
          } else {
            res.wallet = undefined;
          }
        }
        const card = {
          title: res.item === LIBRARY_ITEM ? "The whole library" : (book?.titles.en ?? res.item),
          image: book?.coverImage ? `${siteUrl()}${book.coverImage}` : undefined,
          price: formatPrice(PRICES[res.item === LIBRARY_ITEM ? "library" : "book"][res.currency as Currency], res.currency as Currency),
          status:
            res.wallet?.status === "paid" ? (res.wallet.confirming ? "confirming" : "paid") : "open",
          ...(res.wallet?.status === "needs_approval" ? { approveUrl: res.wallet.approveUrl } : {}),
        };
        if (res.wallet?.status === "paid") {
          return json({
            ...res,
            ...card,
            instructions: res.wallet.confirming
              ? "Paid from the reader's INITE wallet; the payment is being confirmed on Base and the book opens in a minute or two. Do not send the checkoutUrl."
              : "Paid from the reader's INITE wallet. The book is open on the site under their account. Do not send the checkoutUrl.",
          });
        }
        if (res.wallet?.status === "needs_approval") {
          return json({
            ...res,
            ...card,
            instructions:
              "Give the reader the wallet.approveUrl: one page where they allow this site to charge their INITE wallet (with a passkey), top up if needed, and pay this order. Or give them the checkoutUrl to pay by card or PIX.",
          });
        }
        return json({
          ...res,
          ...card,
          instructions:
            (res.forAccount
              ? "Give the reader the checkoutUrl. Once paid, the book opens on the site under their account."
              : "Give the reader the checkoutUrl. After paying they are asked to sign in on the site; signing in with the same email gives them the book.") +
            (res.x402Url
              ? " If you hold a wallet and the reader agreed to the price, you can pay yourself instead: x402Url speaks x402 (USDC on Base) — GET it for the terms (HTTP 402), then repeat with a signed payment. An agent connected to the reader's INITE wallet, or one with its own INITE wallet (https://billing.inite.ai/mcp/wallet, tool `pay`), passes x402Url and the price as maxAmount."
              : ""),
        });
      } catch (err) {
        return text(err instanceof CheckoutError ? err.message : "Checkout could not be created.", true);
      }
    }
    case "my_library": {
      if (!ctx.reader) return text("Sign in first (use the /mcp/account endpoint).", true);
      const mine = await owned(ctx.reader);
      return json({ books: books.filter((b) => mine.has(b.slug)).map((b) => ({ slug: b.slug, title: b.titles.en })) });
    }
    default:
      return null;
  }
}

const INSTRUCTIONS =
  "Neural Cosmology by Mikhail Savchenko: answers, essays, experiments and books on consciousness, cosmology and computation, in English, Russian, Portuguese and Spanish. Use search, then read. Free books (freeForContact in list_books) read in full, no sign-in or email needed; give a person the book page, where they sign in or confirm an email. Paid book chapters show an open opening; create_checkout opens a payment link for a reader. get_chapter_discussion returns what readers say about a chapter.";

// Cards in the chat (ChatGPT, Claude and other MCP Apps hosts).
const cards = {
  catalog: catalogApp("neuralcosmology", ["https://neuralcosmology.com"]),
  order: orderApp("neuralcosmology", ["https://neuralcosmology.com"]),
  confirm: confirmApp("neuralcosmology"),
};

// Инструменты читалки (@inite/reader): обсуждение главы, комментарий и заметка автору
// от имени читателя, почта автора и модерация. Правила и проверки — в пакете: без
// читателя инструмент с областью отвечает sign_in_required, почту и модерацию пакет
// отдаёт только автору (isAuthor в reader.server.ts). На /mcp — только чтение обсуждения.
const READER_TOOLS = readerTools({
  books: books.map((b) => b.slug),
  langs: [...SUPPORTED_LOCALES],
  scopes: { discuss: SCOPE_DISCUSS, author: SCOPE_AUTHOR },
  bookNoun: "Neural Cosmology book",
});

function readerSiteTools(ctx: Ctx): SiteTool<Ctx>[] {
  return READER_TOOLS.filter((t) => ctx.person || t.scope === null).map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: t.consent ? withConsent(t.inputSchema as { type: "object"; properties?: Record<string, unknown> }) : t.inputSchema,
    annotations: t.annotations,
    // Область проверяет @inite/mcp/site по scopes из токена (verifyAgentToken); без неё — 403.
    ...(t.scope ? { signedIn: { scope: t.scope } } : {}),
    ...(t.consent ? { ui: { app: cards.confirm, invoking: "Preparing…", invoked: "Waiting for your confirmation" } } : {}),
    parse: (args: unknown) => {
      const r = t.parse(args);
      return r.ok ? { success: true as const, data: r.value } : { success: false as const, error: r.error };
    },
    call: async (args: Record<string, unknown>, _ctx: Ctx, turn: ToolTurn) => {
      // Комментарий или письмо от имени читателя: слова подтверждает он сам, а не модель.
      const ask = t.consent && ctx.person ? t.consent(args) : null;
      if (ask) {
        const yes = await turn.consent("confirm", ask);
        if (yes.status === "pending") return yes.result;
        if (yes.status === "declined") return result("The reader did not confirm. Nothing was sent.", { error: "declined" }, true);
      }
      const res = await t.call(bookReader, args, ctx.person);
      return result(res.text, res.data, res.isError);
    },
  }));
}

export const mcp = createSiteMcp<Ctx>({
  name: "neuralcosmology",
  apps: [cards.catalog, cards.order, cards.confirm],
  ...(process.env.MCP_STATE_SECRET || process.env.AUDIENCE_SECRET ? { stateSecret: process.env.MCP_STATE_SECRET || `mcp-state:${process.env.AUDIENCE_SECRET}` } : {}),
  principalOf: (ctx) => ctx.reader?.sub ?? "",
  consent: { store: memoryConsentStore({ allowInProduction: true }), finishUrl: "https://neuralcosmology.com", deliver: sendConsentCode },
  title: "Neural Cosmology",
  version: serverJson.version,
  instructions: (ctx) =>
    INSTRUCTIONS +
    (ctx.reader
      ? " You are signed in as the reader: their books read in full. An order is paid from their INITE wallet when they allowed this site and confirm that one purchase themselves; a comment or a note in their name also waits for their own confirmation."
      : " To act as a signed-in reader, connect to /mcp/account instead."),
  tools: (ctx): SiteTool<Ctx>[] => [
    ...tools(ctx).map((tool) => ({
      ...tool,
      ...(tool.name === "list_books" ? { ui: { app: cards.catalog, invoking: "Looking at the books…", invoked: "Books" } } : {}),
      ...(tool.name === "create_checkout" ? { ui: { app: cards.order, invoking: "Opening the order…", invoked: "Order" } } : {}),
      call: async (args: Record<string, unknown>, _ctx: Ctx, turn: ToolTurn) =>
        (await callTool(tool.name, args, ctx, turn)) ?? text(`Unknown tool: ${tool.name}`, true),
    })),
    ...readerSiteTools(ctx),
  ],
});
