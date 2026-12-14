import {
  BarChart3,
  Building2,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import type { NavSection } from "../types/erp";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", icon: LayoutDashboard },
  { id: "billing", icon: Receipt },
  { id: "inventory", icon: Package },
  { id: "purchases", icon: ShoppingCart },
  { id: "customers", icon: Users },
  { id: "suppliers", icon: Building2 },
  { id: "reports", icon: BarChart3 },
  { id: "settings", icon: Settings },
];

export function Sidebar({ activeSection, onSelectSection, onLogout }: SidebarProps) {
  const { t } = useLanguage();

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-neutral-200 bg-neutral-950 text-neutral-100">
      <div className="border-b border-neutral-800 px-5 py-4">
        <div className="text-sm font-semibold tracking-wider text-white">
          {t.app.name}
        </div>
        <div className="mt-0.5 text-xs text-neutral-400">{t.app.subtitle}</div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSection(id)}
              data-testid={`nav-${id}`}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "bg-white text-neutral-950"
                  : "text-neutral-300 hover:bg-neutral-900 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t.nav[id]}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-neutral-800 p-3">
        <button
          type="button"
          onClick={onLogout}
          data-testid="logout-button"
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{t.auth.signOut}</span>
        </button>
      </div>
    </aside>
  );
}
