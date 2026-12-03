"use client";

import { useEffect, useState } from "react";
import { emptyLibrary, LIBRARY_CHANGED, LIBRARY_KEY, readLibrary } from "./library-storage";

export function useLibrary() {
  const [library, setLibrary] = useState(emptyLibrary);
  const [error, setError] = useState(false);
  useEffect(() => {
    const load = () => {
      try {
        setLibrary(readLibrary(localStorage));
        setError(false);
      } catch {
        setLibrary(emptyLibrary());
        setError(true);
      }
    };
    const changed = (event: StorageEvent) => {
      if (event.key === LIBRARY_KEY || event.key === null) load();
    };
    load();
    window.addEventListener("storage", changed);
    window.addEventListener(LIBRARY_CHANGED, load);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener(LIBRARY_CHANGED, load);
    };
  }, []);
  return { library, error };
}
