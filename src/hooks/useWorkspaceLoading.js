import { useLayoutEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";

// Only the initial page can delay the workspace. Later actions keep the sidebar in place.
export default function useWorkspaceLoading(loading) {
  const { onInitialLoad } = useOutletContext();
  const [hold, setHold] = useState(() => loading ? onInitialLoad : null);

  useLayoutEffect(() => {
    if (!hold) return;
    if (!loading) {
      setHold(null);
      return;
    }
    hold(true);
    return () => hold(false);
  }, [hold, loading]);

  return Boolean(hold && loading);
}
