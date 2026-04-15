import { useI18n } from "@/lib/hooks/I18nProvider";
import { languages, type Language } from "@/lib/i18n/config";

export function LanguageSwitcherCompact() {
  const { lang, setLang } = useI18n();

  const toggleLang = () => {
    const nextLang: Language = lang === "pl" ? "en" : "pl";
    setLang(nextLang);
  };

  return (
    <button
      onClick={toggleLang}
      className="flex items-center justify-center h-9 w-9 rounded-lg text-sm font-medium text-foreground/80 hover:bg-accent hover:text-accent-foreground transition-colors"
      title={`Switch to ${lang === "pl" ? languages.en : languages.pl}`}
      aria-label={`Switch to ${lang === "pl" ? languages.en : languages.pl}`}
    >
      {lang.toUpperCase()}
    </button>
  );
}
