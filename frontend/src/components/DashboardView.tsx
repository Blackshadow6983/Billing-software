import { RefreshCw } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import type { HealthStatus, UserProfile } from "../types/erp";

interface DashboardViewProps {
  user: UserProfile;
  health: HealthStatus | null;
  healthError: string | null;
  isCheckingHealth: boolean;
  onRefreshHealth: () => void;
  onSwitchLanguage: (lang: "en" | "mr") => void;
}

export function DashboardView({
  user,
  health,
  healthError,
  isCheckingHealth,
  onRefreshHealth,
  onSwitchLanguage,
}: DashboardViewProps) {
  const { language, t } = useLanguage();

  const backendOnline = Boolean(health) && !healthError;
  const dbConnected = health?.database === "connected";

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-lg border border-neutral-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            {t.dashboard.welcome}, {user.full_name}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">{t.dashboard.overviewSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={onRefreshHealth}
          disabled={isCheckingHealth}
          data-testid="refresh-health-button"
          className="inline-flex items-center gap-2 self-start rounded-md border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-900 transition-colors hover:bg-neutral-100 disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isCheckingHealth ? "animate-spin" : ""}`} />
          <span>{isCheckingHealth ? t.dashboard.refreshing : t.dashboard.refreshStatus}</span>
        </button>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            {t.dashboard.systemStatus}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-medium text-neutral-700">
              {t.dashboard.backendApi}
            </span>
            <span
              data-testid="backend-status-badge"
              className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${
                backendOnline
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-200 text-neutral-800"
              }`}
            >
              {backendOnline ? t.dashboard.online : t.dashboard.offline}
            </span>
          </div>
          <div className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
            <div className="flex justify-between">
              <span>{t.dashboard.environment}</span>
              <span className="font-mono text-neutral-800">
                {health?.environment ?? "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{t.dashboard.version}</span>
              <span className="font-mono text-neutral-800">{health?.version ?? "—"}</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            {t.dashboard.databaseStatus}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-medium text-neutral-700">PostgreSQL</span>
            <span
              data-testid="database-status-badge"
              className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${
                dbConnected
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-200 text-neutral-800"
              }`}
            >
              {dbConnected ? t.dashboard.connected : t.dashboard.unavailable}
            </span>
          </div>
          <div className="mt-3 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
            <div className="truncate font-mono text-neutral-700">
              {healthError ?? health?.database_detail ?? "—"}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            {t.dashboard.currentUser}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-950" data-testid="current-username">
              {user.username}
            </span>
            <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-800">
              {user.is_active ? t.dashboard.active : t.dashboard.inactive}
            </span>
          </div>
          <div className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
            <div className="flex justify-between">
              <span>{t.dashboard.role}</span>
              <span className="font-mono text-neutral-800">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span>{t.language.label}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchLanguage("en")}
                  className={`underline-offset-2 ${
                    language === "en"
                      ? "font-semibold text-neutral-950 underline"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {t.language.en}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchLanguage("mr")}
                  className={`underline-offset-2 ${
                    language === "mr"
                      ? "font-semibold text-neutral-950 underline"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {t.language.mr}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-5">
        <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">
          {t.dashboard.permissions}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {user.permissions.map((perm) => (
            <span
              key={perm}
              className="rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1 font-mono text-xs text-neutral-800"
            >
              {perm}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
