"use client";

import "./i18n";
import { ReactNode, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

// i18n reads the saved language from localStorage, which only exists in the
// browser. Render children on the client only, so server HTML never mismatches.
export default function Providers({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return null;
  return <>{children}</>;
}
