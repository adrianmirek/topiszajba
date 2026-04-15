/* eslint-disable react/prop-types */
import React from "react";
import { Target, Trophy, Mail, Facebook, Star } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useTranslation, I18nProvider } from "@/lib/hooks/I18nProvider";
import { LanguageSwitcherCompact } from "@/components/ui/language-switcher";
import { ContactUsModal } from "@/components/modals/ContactUsModal";
import { RateAppModal } from "@/components/modals/RateAppModal";
import { defaultLanguage } from "@/lib/i18n/config";

export type HeaderNavView = "home" | "setup" | "scoring";

export interface HeaderNavProps {
  currentView?: HeaderNavView;
  onViewChange?: Dispatch<SetStateAction<HeaderNavView>> | ((view: HeaderNavView) => void);
}

const HeaderNavContent: React.FC<HeaderNavProps> = ({ currentView, onViewChange }) => {
  const t = useTranslation();
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);

  return (
    <header className="border-b bg-background transition-colors duration-200">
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

            {/* Desktop Navigation Menu */}
            {onViewChange && (
              <>
                <nav className="hidden md:flex items-center gap-1">
                  <button
                    onClick={() => {
                      if (typeof onViewChange === "function") {
                        onViewChange("home");
                      }
                    }}
                    className={`hidden md:flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                      currentView === "home"
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground/90 hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    <Trophy className="h-4 w-4" />
                    <span className="text-sm font-medium">{t("nav.tournaments")}</span>
                  </button>
                </nav>

                {/* Mobile Navigation Menu (2-line button) */}
                <div className="flex md:hidden items-center justify-end space-x-2">
                  <Trophy className="h-5 w-5 text-foreground/80" />
                  <button
                    onClick={() => setIsContactModalOpen(true)}
                    className="flex flex-col items-center justify-center p-2 rounded-lg bg-transparent text-foreground/80 hover:bg-accent hover:text-accent-foreground transition-colors h-auto min-h-[44px] px-2 w-max"
                  >
                    <span className="text-xs font-medium leading-none">{t("nav.noTournaments")}</span>
                    <span className="text-xs font-medium leading-none">{t("nav.contactUsSmall")}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Social Media Area + Language Switcher and Theme Toggle */}
          <div className="flex items-center gap-3">
            {/* Social Media Area */}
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

      {/* Contact Us Modal */}
      <ContactUsModal open={isContactModalOpen} onOpenChange={setIsContactModalOpen} />

      {/* Rate App Modal */}
      <RateAppModal open={isRateModalOpen} onOpenChange={setIsRateModalOpen} />
    </header>
  );
};

export const HeaderNav: React.FC<HeaderNavProps> = (props) => {
  return (
    <I18nProvider lang={defaultLanguage}>
      <HeaderNavContent {...props} />
    </I18nProvider>
  );
};

export default HeaderNav;
