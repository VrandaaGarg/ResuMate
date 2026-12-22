import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useOutletContext } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import { createPortfolioDraft, loadPortfolio, PortfolioError, updatePortfolio } from "../db/portfolio";
import { visiblePortfolio } from "../utils/portfolio";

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
  const uid = user.uid;
  const [state, setState] = useState({ ...initial, uid });
  const pending = useRef(null);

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
  const { draft, saved, busy } = current;
  const dirty = useMemo(() => draft !== saved && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const preview = useMemo(() => draft && visiblePortfolio(draft, uid), [draft, uid]);
  const canCreate = Boolean(current.source);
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

  async function persist(action, slug) {
    if (!draft || pending.current) return false;
    if (action === "save" && !dirty) return true;
    setState({ ...current, busy: action, problem: "" });
    const request = updatePortfolio(uid, draft, action, slug);
    pending.current = request;
    try {
      const result = await request;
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
  const guardDialog = usePortfolioGuard(uid, dirty, busy, save);
  return {
    ...current, canCreate, create, preview, change, dirty, save, guardDialog,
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
