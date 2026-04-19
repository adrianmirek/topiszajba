import { useState, useEffect } from "react";
import { flushSync } from "react-dom";
import { I18nProvider } from "@/lib/hooks/I18nProvider";
import { TopNav } from "./TopNav";
import type { ActivePage } from "./TopNav";
import type { Language } from "@/lib/i18n";

const detectActivePage = (): ActivePage => {
  if (typeof window === "undefined") return "home";
  const { pathname } = window.location;
  if (pathname === "/" || pathname === "") return "home";
  return "gallery";
};

function NavShellContent() {
  const [activePage, setActivePage] = useState<ActivePage>(detectActivePage);

  useEffect(() => {
    setActivePage(detectActivePage());

    // flushSync ensures React commits synchronously inside the
    // startViewTransition callback so the new DOM snapshot captures the
    // correct active tab before the transition animation runs.
    const handleAfterSwap = () => {
      flushSync(() => setActivePage(detectActivePage()));
    };

    document.addEventListener("astro:after-swap", handleAfterSwap);
    return () => document.removeEventListener("astro:after-swap", handleAfterSwap);
  }, []);

  return <TopNav activePage={activePage} isFixed />;
}

interface NavShellProps {
  lang: Language;
}

/**
 * Persistent top-nav shell.
 * Rendered once and kept alive across page navigations via transition:persist.
 * Provides I18nProvider so TopNav has access to translations.
 */
export default function NavShell({ lang }: NavShellProps) {
  return (
    <I18nProvider lang={lang}>
      <NavShellContent />
    </I18nProvider>
  );
}
