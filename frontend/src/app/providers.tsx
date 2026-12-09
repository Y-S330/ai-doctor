"use client";

import i18n from "./i18n";
import { ReactNode, useEffect, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** Put the language and reading direction on <html>, so every page is right-to-left in Arabic. */
function applyLanguage(lang: string) {
  const arabic = lang.toLowerCase().startsWith("ar");
  document.documentElement.lang = arabic ? "ar" : "en";
  document.documentElement.dir = arabic ? "rtl" : "ltr";
}

// i18n reads the saved language from localStorage, which only exists in the
// browser. Render children on the client only, so server HTML never mismatches.
export default function Providers({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    applyLanguage(i18n.language ?? "en");
    i18n.on("languageChanged", applyLanguage);
    return () => i18n.off("languageChanged", applyLanguage);
  }, []);

  if (!mounted) return null;
  return <>{children}</>;
}
