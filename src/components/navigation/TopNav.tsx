import { Target, Mail, Facebook, Star } from "lucide-react";
import { useState } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useTranslation } from "@/lib/hooks/I18nProvider";
import { LanguageSwitcherCompact } from "@/components/ui/language-switcher";
import { ContactUsModal } from "@/components/modals/ContactUsModal";
import { RateAppModal } from "@/components/modals/RateAppModal";

export type ActivePage = "home" | "gallery";

export interface TopNavProps {
  activePage?: ActivePage;
  isFixed?: boolean;
}

export function TopNav({ activePage = "home", isFixed = false }: TopNavProps) {
  const t = useTranslation();
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);

  return (
    <header
      className={`border-b bg-background transition-colors duration-200 ${
        isFixed ? "top-nav fixed top-0 left-0 right-0 z-50" : "shrink-0"
      }`}
    >
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* App Logo/Name */}
          <div className="flex items-center gap-6">
            <a href="/" className="flex items-center gap-2 group">
              <Target className="h-6 w-6 text-green-700 dark:text-green-700 group-hover:text-red-600 dark:group-hover:text-red-500 transition-colors duration-300" />
              <h1 className="hidden md:block font-mono text-lg md:text-xl font-semibold bg-gradient-to-r from-green-700 via-emerald-500 to-red-700 dark:from-green-700 dark:via-emerald-500 dark:to-red-700 bg-clip-text text-transparent group-hover:from-red-600 group-hover:via-rose-500 group-hover:to-green-600 dark:group-hover:from-red-400 dark:group-hover:via-rose-400 dark:group-hover:to-green-400 transition-all duration-300">
                {t("common.appName")}
              </h1>
            </a>
          </div>

          {/* Social Media Area + Language Switcher and Theme Toggle */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsContactModalOpen(true)}
                className="p-2 rounded-lg text-foreground/80 hover:bg-accent hover:text-accent-foreground transition-colors"
                title={t("social.contactUs")}
                aria-label={t("social.contactUs")}
              >
                <Mail className="h-5 w-5" />
              </button>

              <a
                href="https://www.facebook.com/share/1BzhhJR41N/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg text-foreground/80 hover:bg-accent hover:text-accent-foreground transition-colors"
                title="Facebook"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>

              <button
                onClick={() => setIsRateModalOpen(true)}
                className="p-2 rounded-lg text-foreground/80 hover:bg-accent hover:text-accent-foreground transition-colors"
                title={t("social.rateApp")}
                aria-label={t("social.rateApp")}
              >
                <Star className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-shrink-0">
              <LanguageSwitcherCompact />
            </div>

            <div className="flex-shrink-0">
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>

      <ContactUsModal open={isContactModalOpen} onOpenChange={setIsContactModalOpen} />
      <RateAppModal open={isRateModalOpen} onOpenChange={setIsRateModalOpen} />
    </header>
  );
}

export default TopNav;
