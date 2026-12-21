import React, { createContext, useContext, useEffect, useState } from "react";
import { getClassicSettings } from "../db/database";
import { useAuth } from "./AuthContext";

const CombinedTemplateContext = createContext();

export const CombinedTemplateProvider = ({ children }) => {
  const [classicSettings, setClassicSettings] = useState(() => {
    const stored = localStorage.getItem("ClassicTemplateSetting");
    return stored ? JSON.parse(stored) : {};
  });

  const [modernSettings, setModernSettings] = useState(() => {
    const local = localStorage.getItem("modernSettings");
    return local ? JSON.parse(local) : {};
  });

  const [standardSettings, setStandardSettings] = useState(() => {
    const local = localStorage.getItem("standardSettings");
    return local ? JSON.parse(local) : {};
  });

  const [sidebarSettings, setSidebarSettings] = useState(() => {
    const local = localStorage.getItem("sidebarSettings");
    return local ? JSON.parse(local) : {};
  });

  const { user } = useAuth();
  const uid = user?.uid ?? null;
  // Read before the effects below write the current settings back to localStorage.
  const [hadLocalClassic] = useState(() => localStorage.getItem("ClassicTemplateSetting") !== null);

  // Cloud settings only fill in a browser with none saved, so they load in the background.
  useEffect(() => {
    if (!uid || hadLocalClassic) return;
    let cancelled = false;
    getClassicSettings()
      .then((cloudData) => {
        // Never overwrite settings the user changed while this was loading.
        if (!cancelled && cloudData) {
          setClassicSettings((prev) => (Object.keys(prev).length ? prev : cloudData));
        }
      })
      .catch((err) => console.error("Failed to fetch template settings:", err.message));
    return () => {
      cancelled = true;
    };
  }, [uid, hadLocalClassic]);

  useEffect(() => {
    localStorage.setItem("ClassicTemplateSetting", JSON.stringify(classicSettings));
  }, [classicSettings]);

  useEffect(() => {
    localStorage.setItem("modernSettings", JSON.stringify(modernSettings));
  }, [modernSettings]);

  useEffect(() => {
    localStorage.setItem("standardSettings", JSON.stringify(standardSettings));
  }, [standardSettings]);

  useEffect(() => {
    localStorage.setItem("sidebarSettings", JSON.stringify(sidebarSettings));
  }, [sidebarSettings]);

  const value = {
    classicSettings,
    setClassicSettings,
    modernSettings,
    setModernSettings,
    standardSettings,
    setStandardSettings,
    sidebarSettings,
    setSidebarSettings,
  };

  return (
    <CombinedTemplateContext.Provider value={value}>
      {children}
    </CombinedTemplateContext.Provider>
  );
};

export const useClassicSetting = () => {
  const context = useContext(CombinedTemplateContext);
  if (!context) {
    throw new Error('useClassicSetting must be used within CombinedTemplateProvider');
  }
  return { 
    classicSettings: context.classicSettings || {}, 
    setClassicSettings: context.setClassicSettings 
  };
};

export const useModernSetting = () => {
  const context = useContext(CombinedTemplateContext);
  if (!context) {
    throw new Error('useModernSetting must be used within CombinedTemplateProvider');
  }
  return { 
    modernSettings: context.modernSettings || {}, 
    setModernSettings: context.setModernSettings 
  };
};

export const useStandardSetting = () => {
  const context = useContext(CombinedTemplateContext);
  if (!context) {
    throw new Error('useStandardSetting must be used within CombinedTemplateProvider');
  }
  return { 
    standardSettings: context.standardSettings || {}, 
    setStandardSettings: context.setStandardSettings 
  };
};

export const useSidebarSetting = () => {
  const context = useContext(CombinedTemplateContext);
  if (!context) {
    throw new Error('useSidebarSetting must be used within CombinedTemplateProvider');
  }
  return { 
    sidebarSettings: context.sidebarSettings || {}, 
    setSidebarSettings: context.setSidebarSettings 
  };
};