import { useLanguage } from "../contexts/LanguageContext";
import type { NavSection, UserProfile } from "../types/erp";

interface TopBarProps {
  activeSection: NavSection;
  user: UserProfile;
  onSwitchLanguage: (lang: "en" | "mr") => void;
}

export function TopBar({ activeSection, user, onSwitchLanguage }: TopBarProps) {
  const { language, t } = useLanguage();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-6">
      <div>
        <h1 className="text-base font-semibold tracking-tight text-neutral-950">
          {t.nav[activeSection]}
        </h1>
      </div>

      <div className="flex items-center gap-4">
        <div
          className="inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 p-0.5"
          role="group"
          aria-label={t.language.label}
        >
          <button
            type="button"
            onClick={() => onSwitchLanguage("en")}
            data-testid="lang-en"
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              language === "en"
                ? "bg-neutral-950 text-white"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            {t.language.en}
          </button>
          <button
            type="button"
            onClick={() => onSwitchLanguage("mr")}
            data-testid="lang-mr"
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              language === "mr"
                ? "bg-neutral-950 text-white"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            {t.language.mr}
          </button>
        </div>

        <div className="h-5 w-px bg-neutral-200" />

        <div className="text-right">
          <div className="text-xs font-medium text-neutral-950">{user.full_name}</div>
          <div className="text-[11px] uppercase tracking-wider text-neutral-500">
            {user.role}
          </div>
        </div>
      </div>
    </header>
  );
}
