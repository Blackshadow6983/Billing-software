import { useLanguage } from "../contexts/LanguageContext";
import type { NavSection } from "../types/erp";

interface ModulePlaceholderProps {
  section: Exclude<NavSection, "dashboard">;
}

export function ModulePlaceholder({ section }: ModulePlaceholderProps) {
  const { t } = useLanguage();
  const label = t.nav[section];

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-8">
      <div className="max-w-xl">
        <span className="inline-block rounded border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-neutral-700">
          {label}
        </span>
        <h2 className="mt-3 text-lg font-semibold text-neutral-950">
          {t.placeholder.moduleTitle}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          {t.placeholder.moduleDescription.replace("{module}", label)}
        </p>
      </div>
    </div>
  );
}
