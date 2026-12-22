import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import PageLoader from "../Components/Loaders/PageLoader";
import { useResumeData } from "../Contexts/ResumeDataContext";
import Sidebar, { MobileBar } from "../Components/Sidebar";
import { readPreference, writePreference } from "../utils/workspacePreferences";
import "./workspace.css";

const COLLAPSE_KEY = "resumate:sidebar-collapsed";

const DashboardLayout = () => {
  const { pathname } = useLocation();
  const { loading: resumeLoading } = useResumeData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => readPreference(COLLAPSE_KEY) === "1");
  // A page can hold the nav on its rail for a while (e.g. the portfolio editor). Toggling during a hold only
  // peeks the nav open; nothing is saved and the saved preference returns when the hold ends.
  const [held, setHeld] = useState(false);
  const [peek, setPeek] = useState(false);
  const railed = held ? !peek : collapsed;
  // A page with unsaved work registers `guard(action)` here; navigation runs through it.
  const guardRef = useRef(null);
  const mainRef = useRef(null);
  const [opening, setOpening] = useState(true);
  const [waiting, setWaiting] = useState(false);

  useLayoutEffect(() => {
    if (!resumeLoading) setOpening(false);
  }, [resumeLoading]);

  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  const openMobile = useCallback(() => setMobileOpen(true), []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const holdSidebar = useCallback((on) => {
    setHeld(on);
    setPeek(false);
  }, []);
  const toggleCollapsed = useCallback(() => {
    if (held) {
      setPeek((open) => !open);
      return;
    }
    const next = !collapsed;
    setCollapsed(next);
    writePreference(COLLAPSE_KEY, next ? "1" : "0");
  }, [collapsed, held]);

  if (resumeLoading) return <PageLoader />;

  return (
    <MotionConfig reducedMotion="user">
      {waiting && <PageLoader />}
      <div className={waiting ? undefined : "workspace"} hidden={waiting}>
        <a href="#ws-main" className="ws-skip">
          Skip to content
        </a>
        <MobileBar open={mobileOpen} onOpen={openMobile} guardRef={guardRef} />
        <Sidebar
          collapsed={railed}
          onToggleCollapse={toggleCollapsed}
          mobileOpen={mobileOpen}
          onMobileClose={closeMobile}
          guardRef={guardRef}
        />

        {/* No transform or remount here: pages change instantly and their fixed dialogs and sticky panels keep working. */}
        <main ref={mainRef} id="ws-main" className="ws-main" tabIndex={-1}>
          <div className="ws-content">
            <Outlet context={{ guardRef, holdSidebar, onInitialLoad: opening ? setWaiting : null }} />
          </div>
        </main>
      </div>
    </MotionConfig>
  );
};

export default DashboardLayout;
