import { useEffect, useRef, useState } from "react";
import { useAuth } from "../Contexts/AuthContext";
import { getPortraitData, savePortraitSettings } from "../db/database";
import { cleanupUnusedPhoto, uploadResumeImage } from "../services/fileStorage";
import { defaultSettings, normalizeSettings } from "../utils/portrait.js";

export function usePortraitSettings(templateId) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState(null);
  const busy = useRef(false);
  const current = state?.uid === uid && state?.id === templateId && state?.retry === retry ? state : null;
  const settings = current?.settings ?? defaultSettings(templateId);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const key = { uid, id: templateId, retry };
    getPortraitData(templateId, uid)
      .then((data) => {
        if (!cancelled) setState({ ...key, ...data, saved: data.settings });
      })
      .catch(() => {
        if (!cancelled) setState({ ...key, error: "Could not load your template settings. Please retry." });
      });
    return () => { cancelled = true; };
  }, [uid, templateId, retry]);

  function change(patch) {
    if (!current?.saved || busy.current) return;
    setState((prev) => ({
      ...prev, settings: normalizeSettings(templateId, { ...prev.settings, ...patch }),
    }));
  }

  async function persist({ file, remove = false } = {}) {
    if (!current?.saved || busy.current) throw new Error("Wait for your settings to finish loading or saving.");
    busy.current = true;
    setState({ ...current, saving: true });
    let uploaded;
    try {
      let next = settings;
      if (file || remove) {
        if (file) uploaded = await uploadResumeImage(file, templateId, uid);
        next = {
          ...settings,
          customImageUrl: uploaded?.imgUrl ?? "",
          photoMode: remove ? "initials" : "custom",
          photoPosition: { x: 50, y: 50 },
          photoZoom: 1,
        };
      }
      await savePortraitSettings(templateId, next, current.revision, uid);
      if (next.customImageUrl !== current.saved.customImageUrl) {
        void cleanupUnusedPhoto(current.saved.customImageUrl, uid);
      }
      setState((prev) => prev.saved === current.saved
        ? { ...current, saving: false, settings: next, saved: next, revision: current.revision + 1 }
        : prev);
    } catch (error) {
      if (uploaded) void cleanupUnusedPhoto(uploaded.imgUrl, uid);
      setState((prev) => prev.saved === current.saved ? current : prev);
      throw error;
    } finally {
      busy.current = false;
    }
  }

  return {
    settings,
    profileUrl: current?.profileUrl || "",
    loading: !current,
    saving: Boolean(current?.saving),
    error: current?.error || "",
    dirty: Boolean(current?.saved && JSON.stringify(settings) !== JSON.stringify(current.saved)),
    change,
    save: () => persist(),
    upload: (file) => persist({ file }),
    removePhoto: () => persist({ remove: true }),
    reset: () => change({ ...defaultSettings(templateId), customImageUrl: settings.customImageUrl }),
    reload: () => setRetry((n) => n + 1),
  };
}
