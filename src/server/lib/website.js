import process from "node:process";
import { isIP } from "node:net";
import { ServiceError } from "./errors.js";

const EXA_URL = "https://api.exa.ai/contents";
const EXA_TIMEOUT_MS = 25_000;
const MAX_URL = 2_048;
const MAX_EXTRA_PAGES = 3;
const HOME_CHARS = 30_000;
const PAGE_CHARS = 12_000;
const TOTAL_CHARS = 60_000;
const MAX_IMAGES = 40;
// Shorter than this is a loading screen or an empty shell, not a portfolio.
const MIN_CHARS = 200;

// Social profiles aren't personal websites, and anyone could paste someone else's.
const BLOCKED_HOSTS = ["linkedin.com", "github.com", "facebook.com", "instagram.com", "x.com", "twitter.com"];
const COMMON_PATHS = ["/projects", "/about", "/experience", "/work", "/resume"];
const USEFUL_PATH = /(?:^|[/_-])(?:about|bio|me|projects?|work|works|portfolio|case-stud(?:y|ies)|experience|career|resume|cv|skills|education|achievements|awards|certifications?|contact)(?:$|[/._-])/i;

const HOSTNAME = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z\d][a-z\d-]{0,61}[a-z\d]$/i;
const TRACKING = /^(?:utm_\w+|fbclid|gclid|ref|source)$/i;
// Paths a personal domain may open on, such as /home or /en-us.
const LANDING = /^\/(?:home|index|[a-z]{2}(?:-[a-z]{2})?)$/i;

const siteHost = (url) => url.hostname.replace(/^www\./, "");
const rootOf = (url) => url.pathname.replace(/\/(?:index\.html?)?$/, "");
const inside = (url, { host, root }) => siteHost(url) === host && `${url.pathname}/`.startsWith(`${root}/`);
const parse = (value, base) => {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
};
// Such a query can choose whose page opens or carry a private token.
const hasOwnQuery = (url) => [...url.searchParams.keys()].some((key) => !TRACKING.test(key));
const unreadable = (message) => new ServiceError(message, 422);

export function requireWebsite(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) throw new ServiceError("Enter your website address", 400);
  const url = raw.length <= MAX_URL && !/\s/.test(raw)
    ? parse(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
    : null;
  const host = url?.hostname.replace(/\.$/, "") ?? "";
  // Exa opens the page, not this server. These checks give a clear message before a paid request.
  if (
    !url || !/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
    host.length > 253 || !HOSTNAME.test(host) || isIP(host) || /\.(?:local|localhost|internal|test|invalid|example)$/i.test(host)
  ) {
    throw new ServiceError("Enter a public website address, such as https://example.com", 400);
  }
  if (BLOCKED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))) {
    throw new ServiceError("Use your own website. Social and GitHub profiles can’t be imported.", 400);
  }
  // Dropping the query silently could open someone else's page.
  if (hasOwnQuery(url)) {
    throw new ServiceError("Use an address without “?” in it, or paste your text instead.", 400);
  }
  url.hash = "";
  url.search = "";
  return url;
}

// A public https image. The address is only used to copy the image, so its query may stay.
export function publicImage(value) {
  const url = typeof value === "string" && value.length <= MAX_URL ? parse(value) : null;
  return url?.protocol === "https:" && !url.username && !url.port && HOSTNAME.test(url.hostname) && !isIP(url.hostname) &&
    !/\.(?:svg|gif|ico)$/i.test(url.pathname) ? url.href : "";
}

// Listed by id, so the AI can only point to an image that is really on the site.
function findImages(pages) {
  const images = new Map();
  for (const { url, alt } of pages.flatMap((page) => page.images)) {
    const href = publicImage(url);
    if (!href || images.has(href) || images.size >= MAX_IMAGES) continue;
    const label = (typeof alt === "string" ? alt : "").replace(/\s+/g, " ").trim().slice(0, 160);
    const parsed = new URL(href);
    // Image optimisers keep the original name in a query, as in /_next/image?url=….
    const file = (parse(parsed.searchParams.get("url") ?? "", parsed) ?? parsed).pathname.split("/").at(-1).slice(0, 80);
    images.set(href, { id: `img${images.size + 1}`, url: href, label, file });
  }
  return [...images.values()];
}

async function readPages(urls, maxCharacters, deadline) {
  const apiKey = process.env.EXA_API_KEY;
  if (!apiKey) throw new ServiceError("Website import isn’t available right now. Paste your text instead.", 503, { expose: true });
  deadline.check();

  let data;
  try {
    const response = await fetch(EXA_URL, {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        urls,
        // Links are dropped from the text unless linkStyle is set.
        text: { maxCharacters, linkStyle: "full" },
        // Exa leaves richImageLinks (with labels) empty unless imageLinks is requested too.
        extras: { links: 100, imageLinks: 60, richImageLinks: 60 },
        maxAgeHours: 1,
        livecrawlTimeout: 15_000,
      }),
      signal: AbortSignal.any([deadline.signal, AbortSignal.timeout(EXA_TIMEOUT_MS)]),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new ServiceError(`Website reader returned ${response.status}`, 502);
    }
    data = await response.json();
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (error?.name === "TimeoutError") {
      throw new ServiceError("Your website took too long to load. Try again, or paste your text instead.", 504, { expose: true });
    }
    throw new ServiceError("Could not reach the website reader", 502);
  }

  return (Array.isArray(data?.results) ? data.results : [])
    .map((page) => ({
      url: parse(page?.url),
      title: typeof page?.title === "string" ? page.title : "",
      // Image links cost tokens and are never imported.
      text: (typeof page?.text === "string" ? page.text : "").replace(/!\[[^\]]{0,300}\]\([^)]{0,2048}\)/g, "").trim(),
      links: Array.isArray(page?.extras?.links) ? page.extras.links : [],
      images: Array.isArray(page?.extras?.richImageLinks) ? page.extras.richImageLinks : [],
    }))
    .filter((page) => page.url && /^https?:$/.test(page.url.protocol) && !page.url.username && !page.url.port && page.text)
    .map((page) => {
      page.ownQuery = hasOwnQuery(page.url);
      page.url.hash = "";
      page.url.search = "";
      return page;
    });
}

// The user's own site: the whole domain, or only their path on a shared host such as example.io/jane.
function siteScope(requested, home) {
  const scope = { host: siteHost(requested), root: rootOf(requested) };
  if (inside(home, scope)) {
    // A shared host can open on one person's page, so only that page's path is theirs.
    const root = rootOf(home);
    return scope.root || LANDING.test(root) ? scope : { ...scope, root };
  }
  // A personal domain can point to a newer one. A path that leads elsewhere may be someone else's page.
  if (scope.root) throw unreadable("That page redirects somewhere else. Enter the address it opens, or paste your text instead.");
  requireWebsite(home.href);
  return { host: siteHost(home), root: rootOf(home) };
}

function findPages(home, requested, scope) {
  const inText = [...home.text.matchAll(/\]\(([^)\s]{1,2048})\)/g)].map((match) => match[1]);
  const seen = new Set([requested, home.url].map((url) => url.pathname.replace(/\/$/, "")));
  // Overview pages such as /projects say more than one deep project page.
  const depth = (url) => url.pathname.split("/").filter(Boolean).length;
  const useful = (links) => {
    const pages = [];
    for (const link of links) {
      const url = parse(link, home.url);
      if (!url || !/^https?:$/.test(url.protocol) || url.username || url.port || !inside(url, scope) || hasOwnQuery(url)) continue;
      const path = url.pathname.replace(/\/$/, "");
      if (seen.has(path) || !USEFUL_PATH.test(path.slice(scope.root.length))) continue;
      if (/\.(?!html?$|pdf$)[a-z\d]{2,5}$/i.test(path)) continue;
      seen.add(path);
      url.hash = "";
      url.search = "";
      pages.push(url);
    }
    return pages.sort((a, b) => depth(a) - depth(b)).map((url) => url.href);
  };

  const linked = useful([...home.links, ...inText]).slice(0, MAX_EXTRA_PAGES);
  // Every page read is paid for, so guess common addresses only when the site shows too few links.
  if (linked.length === MAX_EXTRA_PAGES || scope.root) return linked;
  return [...linked, ...useful(COMMON_PATHS)].slice(0, MAX_EXTRA_PAGES);
}

export async function readWebsite(url, deadline) {
  const [home] = await readPages([url.href], HOME_CHARS, deadline);
  if (!home) throw unreadable("We couldn’t read that website. Check the address, or paste your text instead.");

  if (home.ownQuery) throw unreadable("That address opens a page with “?” in it. Enter another address, or paste your text instead.");

  const scope = siteScope(url, home.url);
  const candidates = findPages(home, url, scope);
  let extra = [];
  if (candidates.length) {
    try {
      extra = await readPages(candidates, PAGE_CHARS, deadline);
    } catch (error) {
      // The home page is enough to continue.
      console.error("Website subpages failed:", error.message);
    }
  }

  const pages = [home];
  for (const page of extra) {
    // Redirects can leave the site, and some sites answer every address with the home page.
    if (page.ownQuery || !inside(page.url, scope) || pages.some((known) => known.text === page.text)) continue;
    pages.push(page);
  }

  if (pages.reduce((sum, page) => sum + page.text.length, 0) < MIN_CHARS) {
    throw unreadable("That website has too little text to import. Paste your text instead.");
  }

  let left = TOTAL_CHARS;
  const text = pages.map((page) => {
    const block = `<page url="${page.url.href}">\n${page.text.slice(0, left)}\n</page>`;
    left = Math.max(0, left - page.text.length);
    return block;
  }).join("\n\n");
  return { text, site: home.url.href, pages: pages.map((page) => page.url.href), images: findImages(pages) };
}
