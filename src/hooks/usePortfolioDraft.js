import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useOutletContext } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { getResumeData } from "../db/database";
import { createPortfolioDraft, loadPortfolio, PortfolioError, updatePortfolio } from "../db/portfolio";
import { deletePortfolioImages, deleteUnsavedImages, uploadPortfolioImage } from "../services/fileStorage";
import { portfolioIdentity, portfolioImages, visiblePortfolio } from "../utils/portfolio";
import { mergePortfolio } from "../utils/websiteImport";

const initial = {
  draft: null, saved: null, source: null, loading: true, creating: false, error: "", busy: "", problem: "",
};

function portfolioError(error, action) {
  if (error instanceof PortfolioError) return error.message;
  if (error?.code === "permission-denied") {
    if (action === "publish" || action === "unpublish") {
      return "Publishing is blocked by database permissions. Ask the site administrator to check the portfolio rules.";
    }
    return `Your account doesn’t have permission to ${action} this portfolio. Contact support if this continues.`;
  }
  if (error?.code === "invalid-argument") return "The portfolio couldn’t be saved. Check the fields or shorten long entries.";
  if (error?.code === "unauthenticated") return "Your session has expired. Sign in again to open your portfolio.";
  if (error?.code === "unavailable") return "Can’t reach the database. Check your connection and try again.";
  return `Couldn’t ${action} your portfolio. Try again.`;
}

export function usePortfolioDraft() {
  const { user } = useAuth();
  const { setResume } = useResumeData();
  const uid = user.uid;
  const [state, setState] = useState({ ...initial, uid });
  const [uploading, setUploading] = useState(false);
  const pending = useRef(null);
  const latest = useRef(null);
  // Images stored in this visit. Any that don't end up in the saved draft are deleted.
  const uploads = useRef(new Set());

  const dropUploads = useCallback((draft) => {
    const saved = portfolioImages(draft?.content);
    const unused = [...uploads.current].filter((url) => !saved.includes(url));
    uploads.current.clear();
    void deleteUnsavedImages(unused, uid);
  }, [uid]);

  // Declared before the loader, whose cleanup clears `pending`: a save in progress still needs its images.
  useEffect(() => {
    latest.current = { saved: null };
    return () => {
      if (!pending.current) dropUploads(latest.current?.saved);
      latest.current = null;
    };
  }, [dropUploads]);

  const retry = useCallback(async () => {
    if (pending.current) return;
    const request = loadPortfolio(uid);
    pending.current = request;
    setState((prev) => prev.uid === uid && prev.draft
      ? { ...prev, busy: "reload", problem: "Loading the latest draft…" }
      : { ...initial, uid });
    try {
      const { draft, source } = await request;
      if (pending.current !== request) return;
      setState((prev) => prev.uid === uid && prev.draft && !draft
        ? { ...prev, busy: "", problem: "The draft from another tab is unavailable. Your edits are still here." }
        : { ...initial, uid, loading: false, draft, saved: draft, source });
    } catch (error) {
      if (pending.current !== request) return;
      const message = portfolioError(error, "load");
      setState((prev) => prev.uid === uid && prev.draft
        ? { ...prev, busy: "", problem: `Couldn’t reload changes from another tab. Your edits are still here. ${message}` }
        : { ...initial, uid, loading: false, error: message });
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, [uid]);

  useEffect(() => {
    retry();
    return () => { pending.current = null; };
  }, [retry]);

  const current = state.uid === uid ? state : initial;
  const { draft, saved } = current;
  const busy = current.busy || (uploading ? "upload" : "");
  const dirty = useMemo(() => draft !== saved && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const preview = useMemo(() => draft && visiblePortfolio(draft, uid), [draft, uid]);
  const canCreate = Boolean(current.source);

  // Pick up a first résumé saved in another tab without interrupting an import.
  useEffect(() => {
    if (current.loading || current.error || draft || canCreate) return;
    let cancelled = false;
    const canRefresh = () => !cancelled && !document.hidden && !pending.current &&
      !document.querySelector('dialog[open], [aria-modal="true"]');
    async function refresh() {
      if (!canRefresh()) return;
      const resume = await getResumeData().catch(() => null);
      const source = portfolioIdentity(resume);
      if (!source.name || !canRefresh()) return;
      setResume(resume);
      setState((prev) => prev === current ? { ...prev, source } : prev);
    }
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [current, draft, canCreate, setResume]);

  useEffect(() => {
    if (latest.current) latest.current.saved = saved;
    if (saved && !dirty && !busy) dropUploads(saved);
  }, [saved, dirty, busy, dropUploads]);

  async function create() {
    if (!canCreate || current.loading || current.draft || pending.current) return;
    setState({ ...current, creating: true, error: "" });
    const request = createPortfolioDraft(uid);
    pending.current = request;
    try {
      const draft = await request;
      if (pending.current === request) setState({ ...initial, uid, loading: false, draft, saved: draft });
    } catch (error) {
      if (pending.current === request) {
        setState({ ...initial, uid, loading: false, error: portfolioError(error, "save") });
      }
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  function change(nextDraft) {
    if (!draft || pending.current) return false;
    setState({ ...current, draft: nextDraft, problem: "" });
    return true;
  }

  const uploadImage = (file) => uploadPortfolioImage(file, uid);

  // The editor keeps the list in order while an image uploads, so its index still points to the same item.
  function setItemImage(field, index, url) {
    if (!latest.current) {
      void deleteUnsavedImages([url], uid);
      return false;
    }
    uploads.current.add(url);
    setState((prev) => {
      if (prev.uid !== uid || !prev.draft) return prev;
      // Replacing an image never opts it back into publication.
      if (field === "imgUrl") {
        return { ...prev, draft: { ...prev.draft, content: { ...prev.draft.content, imgUrl: url } } };
      }
      if (!prev.draft.content[field]?.[index]) return prev;
      const items = prev.draft.content[field].map((item, i) => i === index ? { ...item, image: url } : item);
      return { ...prev, draft: { ...prev.draft, content: { ...prev.draft.content, [field]: items } } };
    });
    return true;
  }

  // Fills the open draft as unsaved edits, or creates a private draft. Returns "" when nothing changed.
  async function importPortfolio(imported, choices) {
    if (pending.current || current.loading || current.error) return "";
    if (draft) {
      for (const url of portfolioImages(imported)) uploads.current.add(url);
      setState((prev) => prev.uid === uid && prev.draft
        ? { ...prev, draft: { ...prev.draft, content: mergePortfolio(prev.draft.content, imported, choices) }, problem: "" }
        : prev);
      return "edited";
    }
    const request = createPortfolioDraft(uid, mergePortfolio(null, imported, choices));
    pending.current = request;
    try {
      const created = await request;
      if (pending.current !== request) return "";
      setState({ ...initial, uid, loading: false, draft: created, saved: created });
      return "created";
    } catch (error) {
      throw new PortfolioError(portfolioError(error, "save"));
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  async function persist(action, slug) {
    if (!draft || pending.current || uploading) return false;
    if (action === "save" && !dirty) return true;
    setState({ ...current, busy: action, problem: "" });
    const request = updatePortfolio(uid, draft, action, slug);
    pending.current = request;
    try {
      const { draft: result, unusedImages } = await request;
      void deletePortfolioImages(unusedImages, uid);
      // "Save and leave" can unmount this page before the next render.
      if (latest.current) latest.current.saved = result;
      if (pending.current !== request) return false;
      // Taking the site offline must not save or erase in-progress edits.
      const working = action === "unpublish" && dirty
        ? { ...draft, revision: result.revision, publication: null }
        : result;
      setState({ ...current, draft: working, saved: result, busy: "", problem: "" });
      return true;
    } catch (error) {
      if (pending.current === request) {
        setState({ ...current, busy: "", problem: portfolioError(error, action) });
      }
      return false;
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  const save = () => persist("save");
  // Leaving during an upload is fine: the finished image is deleted.
  const guardDialog = usePortfolioGuard(uid, dirty, current.busy, save);
  return {
    ...current, busy, uploadImage, setItemImage, setUploading, canCreate, create, importPortfolio, preview, change, dirty, save, guardDialog,
    publish: (slug) => persist("publish", slug),
    unpublish: () => persist("unpublish"),
    discard: () => change(saved),
    clearProblem: () => setState((s) => s.problem ? { ...s, problem: "" } : s),
    retry,
  };
}

function usePortfolioGuard(uid, dirty, busy, save) {
  const { guardRef } = useOutletContext();
  const [pending, setPending] = useState(null);
  const history = useBlocker(({ historyAction, currentLocation, nextLocation }) =>
    historyAction === "POP" && currentLocation.pathname !== nextLocation.pathname && Boolean(dirty || busy)
  );

  useLayoutEffect(() => {
    guardRef.current = (action) => {
      if (busy) return;
      if (dirty) setPending({ uid, action });
      else action();
    };
    return () => { guardRef.current = null; };
  }, [busy, dirty, guardRef, uid]);
  useEffect(() => {
    if (history.state !== "blocked" || pending?.uid === uid) return;
    if (busy) history.reset();
    else setPending({ uid, action: history.proceed });
  }, [history, uid, busy, pending]);
  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    function shortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!busy && !document.querySelector("dialog[open]")) save();
    }
    window.addEventListener("beforeunload", warn);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("keydown", shortcut);
    };
  }, [dirty, busy, save]);

  function finish(proceed) {
    if (pending?.uid !== uid) return;
    setPending(null);
    if (proceed) pending.action();
    else history.reset?.();
  }
  return {
    open: pending?.uid === uid,
    saving: Boolean(busy),
    onSave: async () => finish(await save()),
    onDiscard: () => finish(true),
    onCancel: () => finish(false),
  };
}
