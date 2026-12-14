import { useCallback, useEffect, useState } from "react";
import { apiClient } from "./api/client";
import { DashboardView } from "./components/DashboardView";
import { ModulePlaceholder } from "./components/ModulePlaceholder";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import { LoginPage } from "./pages/LoginPage";
import type { HealthStatus, NavSection } from "./types/erp";

function AuthenticatedShell() {
  const {
    user,
    token,
    isLoading,
    hydrationError,
    retryHydration,
    logout,
    switchUserLanguage,
  } = useAuth();
  const { t } = useLanguage();
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  const refreshHealth = useCallback(async () => {
    setIsCheckingHealth(true);
    setHealthError(null);
    try {
      const status = await apiClient.getHealth();
      setHealth(status);
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : "Backend unreachable");
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void refreshHealth();
    }
  }, [user, refreshHealth]);

  if (isLoading) {
    return (
      <div
        data-testid="auth-loading"
        className="flex min-h-screen items-center justify-center bg-neutral-100"
      >
        <div className="rounded-lg border border-neutral-200 bg-white px-6 py-4 text-sm font-medium text-neutral-700 shadow-sm">
          {t.app.name} — {t.auth.signingIn}
        </div>
      </div>
    );
  }

  if (token && !user && hydrationError) {
    return (
      <div
        data-testid="auth-hydration-error"
        className="flex min-h-screen items-center justify-center bg-neutral-100 px-4"
      >
        <div className="w-full max-w-md rounded-lg border border-neutral-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-semibold text-neutral-950">
            {t.auth.backendUnavailable}
          </h1>
          <p className="mt-2 text-xs text-neutral-600">{hydrationError}</p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={retryHydration}
              data-testid="retry-hydration-button"
              className="rounded-md bg-neutral-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              {t.dashboard.refreshStatus}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              data-testid="hydration-signout-button"
              className="rounded-md border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
            >
              {t.auth.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onLogout={() => void logout()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          user={user}
          onSwitchLanguage={(lang) => void switchUserLanguage(lang)}
        />

        <main className="flex-1 overflow-y-auto p-6">
          {activeSection === "dashboard" ? (
            <DashboardView
              user={user}
              health={health}
              healthError={healthError}
              isCheckingHealth={isCheckingHealth}
              onRefreshHealth={() => void refreshHealth()}
              onSwitchLanguage={(lang) => void switchUserLanguage(lang)}
            />
          ) : (
            <ModulePlaceholder section={activeSection} />
          )}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthenticatedShell />
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
