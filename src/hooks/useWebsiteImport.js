import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../Contexts/AuthContext";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { getResumeData, mergeResume } from "../db/database";
import { PortfolioError } from "../db/portfolio";
import { importWebsite } from "../utils/ai";
import { copyPortfolioImages, deleteUnsavedImages } from "../services/fileStorage";
import { ApiError } from "../utils/api";
import { describeImport, findMatches, mergeResumeContent, readImport, withImages } from "../utils/websiteImport";

const initial = { step: "source", error: "", suggestText: false, result: null, source: null, applying: false, resumeSaved: false, resumeRevision: 0, done: null };

export function useWebsiteImport({ draft, importPortfolio }) {
  const { user } = useAuth();
  const { fullResume: resume, setResume } = useResumeData();
  const uid = user.uid;
  const [state, setState] = useState(initial);
  const request = useRef(null);
  const imported = useRef(null);
  const locked = useRef(false);

  // Copies made for an import that was never finished.
  const abandon = useCallback(() => {
    request.current?.abort();
    request.current = null;
    // A running import cleans up after itself.
    if (imported.current && !locked.current) void deleteUnsavedImages(Object.values(imported.current.copies), uid);
    imported.current = null;
  }, [uid]);

  function reset() {
    abandon();
    setState(initial);
  }

  // The page is keyed by account, so leaving it drops everything read for that account.
  useEffect(() => abandon, [abandon]);

  async function read(source) {
    if (request.current || locked.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ ...initial, step: "reading", progress: { stage: "preparing" } });
    const report = (stage, pageCount) => {
      if (request.current === controller) setState((prev) => ({ ...prev, progress: { stage, pageCount } }));
    };
    try {
      // The review must describe the résumé as it is now, not as it was when this tab opened.
      const saved = await getResumeData();
      if (request.current !== controller) return;
      setResume(saved);
      report(source.url ? "reading" : "organizing", 0);
      const data = readImport(await importWebsite(source, controller.signal, (count) => report("organizing", count)), uid);
      if (request.current !== controller) return;
      imported.current = { ...data, reviewed: saved, resumeSaved: false, copies: {} };
      setState({ ...initial, step: "review", source: imported.current, result: describeImport(data, draft?.content ?? saved) });
    } catch (error) {
      if (request.current !== controller) return;
      const known = error instanceof ApiError;
      setState({
        ...initial,
        error: known ? error.message : "Couldn’t reach ResuMate. Check your connection and try again.",
        suggestText: known && Boolean(source.url) && [422, 502, 503, 504].includes(error.status),
      });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  async function apply({ portfolio, resume: toResume, hiddenInPortfolio, hiddenInResume, removed, removedImages = [], name }) {
    const data = imported.current;
    if (!data || locked.current || !(portfolio || toResume)) return;
    locked.current = true;
    const controller = new AbortController();
    request.current = controller;
    const active = () => imported.current === data;
    const saving = (savingStage, imageProgress) => {
      if (active()) setState((prev) => ({ ...prev, applying: true, error: "", savingStage, imageProgress }));
    };
    // From here on the portfolio may be using the copies, even if this page has closed.
    let handedOver = false;
    try {
      // A retry after a failed portfolio step must not save the résumé again.
      if (toResume && !data.resumeSaved) {
        saving("resume");
        const merged = await mergeResume(uid, data.reviewed, (previous) => mergeResumeContent(previous, data.resume, { hidden: hiddenInResume, removed, name }));
        data.resumeSaved = true;
        setResume(merged);
        if (!active()) return;
      }
      let imagesFailed = 0;
      if (portfolio) {
        const skipped = [...removed, ...removedImages, ...inPortfolio.images, ...hiddenInPortfolio.filter((id) => inPortfolio.matches.includes(id))];
        const wanted = Object.keys(data.images).filter((id) => !skipped.includes(id));
        // A retry reuses the copies it already has.
        const missing = wanted.filter((id) => !data.copies[id]);
        const copies = await copyPortfolioImages(missing.map((id) => data.images[id]), uid, controller.signal,
          (progress) => saving("images", progress));
        missing.forEach((id, index) => { if (copies[index]) data.copies[id] = copies[index]; });
        if (!active()) return;
        const unused = Object.keys(data.copies).filter((id) => !wanted.includes(id));
        void deleteUnsavedImages(unused.map((id) => data.copies[id]), uid);
        for (const id of unused) delete data.copies[id];
        imagesFailed = wanted.filter((id) => !data.copies[id]).length;
      }
      handedOver = portfolio;
      if (portfolio) saving("portfolio");
      const change = portfolio ? await importPortfolio(withImages(data.portfolio, data.copies), { hidden: hiddenInPortfolio, removed, name }) : "";
      if (!active()) return;
      if (portfolio && !change) throw new PortfolioError("Your portfolio wasn’t ready. Try again.");
      imported.current = null;
      setState((prev) => ({ ...prev, step: "done", applying: false, done: { portfolio: change, resume: data.resumeSaved, imagesFailed } }));
    } catch (error) {
      handedOver = false;
      console.error("Website import failed:", error.message);
      if (!active()) return;
      let message = error instanceof PortfolioError ? error.message : "Couldn’t save your résumé. Try again.";
      const conflict = error.currentResume !== undefined;
      if (conflict) {
        data.reviewed = error.currentResume;
        setResume(error.currentResume);
        message = "Your résumé changed in another tab. Check what will be replaced, then confirm again.";
      }
      setState((prev) => ({
        ...prev,
        applying: false,
        resumeSaved: data.resumeSaved,
        resumeRevision: conflict ? prev.resumeRevision + 1 : prev.resumeRevision,
        error: data.resumeSaved ? `Your résumé was saved, but your portfolio wasn’t. ${message}` : message,
      }));
    } finally {
      if (!active() && !handedOver) void deleteUnsavedImages(Object.values(data.copies), uid);
      if (request.current === controller) request.current = null;
      locked.current = false;
    }
  }

  const { source, ...view } = state;
  const inPortfolio = useMemo(() => findMatches(draft?.content, source?.portfolio), [draft, source]);
  const inResume = useMemo(() => findMatches(resume, source?.resume), [resume, source]);

  return {
    ...view,
    hasPortfolio: Boolean(draft),
    hasResume: Boolean(resume),
    portfolioMatches: inPortfolio.matches,
    portfolioHidden: inPortfolio.hidden,
    portfolioImages: inPortfolio.images,
    resumeMatches: inResume.matches,
    resumeHidden: inResume.hidden,
    resumeReplaces: inResume.replaces,
    read,
    apply,
    reset,
    cancel: reset,
    back: reset,
  };
}
