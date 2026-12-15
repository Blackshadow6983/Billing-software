import { Eye, EyeOff, Lock, ShieldCheck, Database } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiClient } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import type { HealthStatus } from "../types/erp";

type AuthMode = "signin" | "signup";

export function LoginPage() {
  const { login, register } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Sign-in state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Sign-up state
  const [fullName, setFullName] = useState("");
  const [signUpUsername, setSignUpUsername] = useState("");
  const [email, setEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [preferredLang, setPreferredLang] = useState<"en" | "mr">(language);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getHealth()
      .then((res) => {
        if (!cancelled) setHealth(res);
      })
      .catch(() => {
        if (!cancelled) setHealth(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await login(username.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.status === 401 ? t.auth.invalidCredentials : err.message);
      } else {
        setError(t.auth.backendUnavailable);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedUsername = signUpUsername.trim();
    if (!/^[a-zA-Z0-9_.-]{3,64}$/.test(trimmedUsername)) {
      setError(t.auth.usernameInvalid);
      return;
    }
    if (signUpPassword.length < 8) {
      setError(t.auth.passwordTooShort);
      return;
    }
    if (signUpPassword !== confirmPassword) {
      setError(t.auth.passwordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        username: trimmedUsername,
        full_name: fullName.trim(),
        email: email.trim() ? email.trim() : null,
        password: signUpPassword,
        preferred_language: preferredLang,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(t.auth.backendUnavailable);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const backendOnline = Boolean(health);
  const dbConnected = health?.database === "connected";

  return (
    <div className="grid min-h-screen grid-cols-1 bg-neutral-100 lg:grid-cols-12">
      {/* Left Brand & Live System Panel */}
      <aside className="flex flex-col justify-between bg-neutral-950 px-8 py-10 text-neutral-100 lg:col-span-5 lg:px-12">
        <div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-base font-semibold tracking-widest text-white">
                {t.app.name}
              </div>
              <div className="text-xs text-neutral-400">{t.app.subtitle}</div>
            </div>
            <span className="rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 font-mono text-[11px] text-neutral-300">
              v{health?.version ?? "0.1.0"}
            </span>
          </div>

          <div className="mt-12">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {t.auth.workspaceHeading}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">
              {t.auth.workspaceSummary}
            </p>
          </div>

          <div className="mt-8 space-y-3 border-t border-neutral-800 pt-6">
            <div className="flex items-center gap-3 text-xs text-neutral-300">
              <Lock className="h-4 w-4 text-neutral-400" />
              <span>{t.auth.securityBadge1}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-neutral-300">
              <ShieldCheck className="h-4 w-4 text-neutral-400" />
              <span>{t.auth.securityBadge2}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-neutral-300">
              <Database className="h-4 w-4 text-neutral-400" />
              <span>{t.auth.securityBadge3}</span>
            </div>
          </div>
        </div>

        <div className="mt-10 space-y-4">
          <div className="rounded-lg border border-neutral-800 bg-neutral-900/70 p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              {t.dashboard.systemStatus}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-950 px-3 py-2">
                <span className="text-neutral-400">API</span>
                <span
                  data-testid="auth-api-status"
                  className="font-mono font-medium text-white"
                >
                  {backendOnline ? t.dashboard.online : t.dashboard.offline}
                </span>
              </div>
              <div className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-950 px-3 py-2">
                <span className="text-neutral-400">DB</span>
                <span
                  data-testid="auth-db-status"
                  className="font-mono font-medium text-white"
                >
                  {dbConnected ? t.dashboard.connected : t.dashboard.unavailable}
                </span>
              </div>
            </div>
          </div>

          <div className="text-xs text-neutral-500">{t.app.tagline}</div>
        </div>
      </aside>

      {/* Right Sign-In / Sign-Up Form Panel */}
      <div className="flex flex-col justify-between px-6 py-8 lg:col-span-7 lg:px-14">
        <div className="flex justify-end">
          <div
            className="inline-flex items-center rounded-md border border-neutral-300 bg-white p-0.5"
            role="group"
            aria-label={t.language.label}
          >
            <button
              type="button"
              onClick={() => setLanguage("en")}
              data-testid="login-lang-en"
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
              onClick={() => setLanguage("mr")}
              data-testid="login-lang-mr"
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                language === "mr"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              {t.language.mr}
            </button>
          </div>
        </div>

        <main className="mx-auto my-8 w-full max-w-md rounded-xl border border-neutral-200 bg-white p-8 shadow-sm">
          {/* Segmented Tab Switcher */}
          <div
            className="grid grid-cols-2 rounded-lg border border-neutral-200 bg-neutral-100 p-1"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              data-testid="tab-signin"
              onClick={() => switchMode("signin")}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === "signin"
                  ? "bg-neutral-950 text-white shadow-xs"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              {t.auth.signInTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              data-testid="tab-signup"
              onClick={() => switchMode("signup")}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === "signup"
                  ? "bg-neutral-950 text-white shadow-xs"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              {t.auth.signUpTab}
            </button>
          </div>

          <div className="mt-6 border-b border-neutral-200 pb-4">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-950">
              {mode === "signin" ? t.auth.title : t.auth.signUpTitle}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              {mode === "signin" ? t.auth.subtitle : t.auth.signUpSubtitle}
            </p>
          </div>

          {mode === "signin" ? (
            <form onSubmit={handleSignIn} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                >
                  {t.auth.username}
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.auth.usernamePlaceholder}
                  className="mt-1.5 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                >
                  {t.auth.password}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 pr-14 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute inset-y-0 right-2 flex items-center px-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  data-testid="login-error"
                  className="rounded-md border border-neutral-300 bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-900"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="login-submit"
                className="w-full rounded-md bg-neutral-950 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
              >
                {isSubmitting ? t.auth.signingIn : t.auth.signIn}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="signup-fullname"
                  className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                >
                  {t.auth.fullName}
                </label>
                <input
                  id="signup-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-username"
                    className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                  >
                    {t.auth.username}
                  </label>
                  <input
                    id="signup-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    value={signUpUsername}
                    onChange={(e) => setSignUpUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-neutral-500">{t.auth.usernameHint}</p>
                </div>

                <div>
                  <label
                    htmlFor="signup-language"
                    className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                  >
                    {t.auth.preferredLanguage}
                  </label>
                  <select
                    id="signup-language"
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as "en" | "mr")}
                    className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-none"
                  >
                    <option value="en">{t.language.en}</option>
                    <option value="mr">{t.language.mr}</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                >
                  {t.auth.email}
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                  >
                    {t.auth.password}
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="signup-password"
                      name="password"
                      type={showSignUpPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      placeholder={t.auth.passwordMinHint}
                      className="block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 pr-9 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((prev) => !prev)}
                      aria-label={
                        showSignUpPassword ? t.auth.hidePassword : t.auth.showPassword
                      }
                      className="absolute inset-y-0 right-1.5 flex items-center px-1 text-neutral-500 hover:text-neutral-900"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm"
                    className="block text-xs font-medium uppercase tracking-wider text-neutral-700"
                  >
                    {t.auth.confirmPassword}
                  </label>
                  <input
                    id="signup-confirm"
                    name="confirmPassword"
                    type={showSignUpPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.auth.confirmPasswordPlaceholder}
                    className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  data-testid="signup-error"
                  className="rounded-md border border-neutral-300 bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-900"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="signup-submit"
                className="w-full rounded-md bg-neutral-950 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
              >
                {isSubmitting ? t.auth.creatingAccount : t.auth.createAccount}
              </button>
            </form>
          )}
        </main>

        <div className="text-center text-xs text-neutral-500 lg:text-right">
          {t.app.name} · {t.app.subtitle}
        </div>
      </div>
    </div>
  );
}
