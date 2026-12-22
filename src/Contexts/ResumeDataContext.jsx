import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getResumeData } from "../db/database";
import { useAuth } from "./AuthContext";
import { visibleDetails } from "../utils/visibility";

const ResumeDataContext = createContext();

export const ResumeDataProvider = ({ children }) => {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [state, setState] = useState({ uid, resume: null, loaded: false });

  // Any account change, including sign-out, starts from an empty résumé, so no page sees stale data.
  if (state.uid !== uid) {
    setState({ uid, resume: null, loaded: false });
  }

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getResumeData()
      .then((data) => data || null)
      .catch((err) => {
        console.error("Failed to fetch resume:", err.message);
        return null;
      })
      .then((resume) => {
        if (!cancelled) setState((s) => (s.uid === uid ? { uid, resume, loaded: true } : s));
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const setResume = useCallback((next) => {
    setState((s) => {
      if (s.uid !== uid) return s;
      const resume = typeof next === "function" ? next(s.resume) : next;
      if (resume && resume.imgUrl == null && s.resume?.imgUrl) {
        return { ...s, resume: { ...resume, imgUrl: s.resume.imgUrl } };
      }
      return { ...s, resume };
    });
  }, [uid]);

  const current = state.uid === uid;
  // `resume` leaves out hidden details, so previews, exports and AI checks can't expose them by accident.
  // Only screens that edit the résumé should use `fullResume`.
  const fullResume = current ? state.resume : null;
  const resume = useMemo(() => visibleDetails(fullResume), [fullResume]);
  // Pages render right away; only signed-in pages wait for the résumé (see DashboardLayout).
  const loading = Boolean(uid) && !(current && state.loaded);

  return (
    <ResumeDataContext.Provider value={{ resume, fullResume, setResume, loading }}>
      {children}
    </ResumeDataContext.Provider>
  );
};

export const useResumeData = () => useContext(ResumeDataContext);
