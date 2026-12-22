import { auth, loadFirestore } from "../firebase";
import { draftProblem, normalizePortfolio, portfolioContent, portfolioIdentity, portfolioImages, visiblePortfolio } from "../utils/portfolio";
import { normalizeSlug, portfolioDesign, validSlug } from "../utils/portfolioDesign";

function requireOwner(uid) {
  if (!uid || auth.currentUser?.uid !== uid) throw new Error("Portfolio account changed.");
}

function readDraft(profile, uid) {
  const data = profile.data()?.portfolioDraft;
  if (data == null) return null;
  if (data.status !== "draft" || !portfolioIdentity(data.content).name) {
    throw new Error("Invalid portfolio draft.");
  }
  return {
    ...normalizePortfolio(data, uid),
    status: "draft",
    revision: Number.isSafeInteger(data.revision) ? data.revision : 0,
    publication: validSlug(data.publication?.slug)
      ? { slug: data.publication.slug, revision: data.publication.revision }
      : null,
  };
}

export async function loadPortfolio(uid) {
  const { db, doc, getDocFromServer } = await loadFirestore();
  requireOwner(uid);
  const snapshot = await getDocFromServer(doc(db, "users", uid));
  requireOwner(uid);
  const draft = readDraft(snapshot, uid);
  if (draft) return { draft, source: null };

  // The workspace résumé may have loaded before another tab saved it, or its initial read may have failed.
  const resume = await getDocFromServer(doc(db, "users", uid, "resume", "data"));
  requireOwner(uid);
  const source = portfolioIdentity(resume.data());
  return { draft: null, source: source.name ? source : null };
}

// imported: content from the website import. Without it, the draft copies the saved résumé. Both use its photo.
export async function createPortfolioDraft(uid, imported) {
  const { db, doc, runTransaction, serverTimestamp } = await loadFirestore();
  requireOwner(uid);
  const ref = doc(db, "users", uid);
  const result = await runTransaction(db, async (transaction) => {
    // Read both documents transactionally so a second tab cannot replace a draft or copy a stale photo.
    const profile = await transaction.get(ref);
    requireOwner(uid);
    const existing = readDraft(profile, uid);
    if (existing && imported) throw new PortfolioError("A portfolio was created in another tab. Reload the page, then import again.");
    if (existing) return existing;
    const resume = (await transaction.get(doc(db, "users", uid, "resume", "data"))).data();
    const source = imported ? { ...imported, imgUrl: resume?.imgUrl } : resume;
    requireOwner(uid);
    if (!portfolioIdentity(source).name) throw new Error("Missing saved résumé.");
    const draft = {
      status: "draft",
      templateId: "canvas",
      design: portfolioDesign(),
      revision: 0,
      publication: null,
      content: portfolioContent(source, uid, { fromResume: !imported }),
    };
    transaction.set(ref, {
      portfolioDraft: { ...draft, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    }, { merge: true });
    return draft;
  });
  requireOwner(uid);
  return result;
}

// Every image the saved draft or the live page uses right now.
// A transaction always asks the server. getDocFromServer can answer from the profile listener, which may be behind.
export async function savedPortfolioImages(uid) {
  const { db, doc, runTransaction } = await loadFirestore();
  const images = await runTransaction(db, async (tx) => {
    requireOwner(uid);
    const draft = (await tx.get(doc(db, "users", uid))).data()?.portfolioDraft;
    requireOwner(uid);
    const slug = draft?.publication?.slug;
    const live = validSlug(slug) ? (await tx.get(doc(db, "publishedPortfolios", slug))).data() : null;
    return [...portfolioImages(draft?.content), ...portfolioImages(live?.content)];
  });
  requireOwner(uid);
  return images;
}

export class PortfolioError extends Error {}

const stale = () => new PortfolioError("Your portfolio changed in another tab. Reload before making more changes.");
const taken = () => new PortfolioError("That username is taken. Try another one.");

// unusedImages: images that neither the new draft nor the live site still uses.
export async function updatePortfolio(uid, input, action, username) {
  requireOwner(uid);
  if (!["save", "publish", "unpublish"].includes(action)) throw new Error("Invalid portfolio operation.");
  const slug = normalizeSlug(username);
  if (action === "publish" && !validSlug(slug)) {
    throw new PortfolioError("Choose 3–30 letters or numbers, with optional single hyphens between them.");
  }
  const problem = action !== "unpublish" && draftProblem(input);
  if (problem) throw new PortfolioError(problem);
  const { db, doc, runTransaction, serverTimestamp, getDocFromServer } = await loadFirestore();
  const profile = doc(db, "users", uid);
  const owner = doc(db, "portfolioOwners", uid);
  const result = await runTransaction(db, async (tx) => {
    requireOwner(uid);
    const snapshot = await tx.get(profile);
    requireOwner(uid);
    const saved = readDraft(snapshot, uid);
    if (!saved || saved.revision !== input.revision) throw stale();
    const draft = {
      ...normalizePortfolio(action === "unpublish" ? saved : input, uid),
      status: "draft",
      revision: saved.revision + 1,
      publication: saved.publication,
    };
    const portrait = draft.content.imgUrl;
    if (portrait !== saved.content.imgUrl && portrait.includes("/resumate/avatars/") &&
        portrait !== portfolioContent({ imgUrl: snapshot.data()?.imgUrl }, uid).imgUrl) {
      throw new PortfolioError("Your profile photo changed. Choose the current photo or remove the portrait before saving.");
    }

    const live = saved.publication
      ? portfolioImages((await tx.get(doc(db, "publishedPortfolios", saved.publication.slug))).data()?.content)
      : [];
    requireOwner(uid);
    const inUse = [...portfolioImages(draft.content), ...(action === "save" ? live : [])];
    const unusedImages = [...new Set([...portfolioImages(saved.content), ...live])].filter((url) => !inUse.includes(url));

    // The private ownership record and the public snapshot are always created/deleted together.
    if (action !== "save") {
      const claim = await tx.get(owner);
      requireOwner(uid);
      const current = claim.data()?.slug;
      if (current !== saved.publication?.slug || (current && !validSlug(current))) throw stale();
      if (action === "unpublish") {
        if (!current) throw stale();
        tx.delete(doc(db, "publishedPortfolios", current));
        tx.delete(owner);
        draft.publication = null;
      } else {
        if (current && current !== slug) throw new PortfolioError("Unpublish before changing your username.");
        const site = doc(db, "publishedPortfolios", slug);
        if (!current) {
          const existing = await tx.get(site);
          requireOwner(uid);
          if (existing.exists()) throw taken();
          tx.set(owner, { slug });
        }
        tx.set(site, visiblePortfolio(draft, uid));
        draft.publication = { slug, revision: draft.revision };
      }
    }
    tx.update(profile, {
      portfolioDraft: {
        ...draft,
        createdAt: snapshot.get("portfolioDraft.createdAt") ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    return { draft, unusedImages };
  }).catch(async (error) => {
    // Rules can reject a simultaneous claim before the SDK reports a transaction conflict.
    if (error.code === "permission-denied" && action === "publish" && !input.publication) {
      requireOwner(uid);
      const claim = await getDocFromServer(owner);
      requireOwner(uid);
      if (claim.exists()) throw stale();
      const site = await getDocFromServer(doc(db, "publishedPortfolios", slug));
      requireOwner(uid);
      if (site.exists()) throw taken();
    }
    throw error;
  });
  requireOwner(uid);
  return result;
}

export async function loadPublicPortfolio(username) {
  const slug = normalizeSlug(username);
  if (!validSlug(slug)) return null;
  const { db, doc, getDocFromServer } = await loadFirestore();
  const site = await getDocFromServer(doc(db, "publishedPortfolios", slug));
  const data = site.data();
  if (!portfolioIdentity(data?.content).name) return null;
  return visiblePortfolio(data, null, { published: true });
}
