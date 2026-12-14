import { useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";

export function LoginPage() {
  const { login } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

  return (
    <div className="flex min-h-screen flex-col justify-between bg-neutral-100 px-4 py-8">
      <div className="mx-auto flex w-full max-w-md justify-end">
        <div className="inline-flex items-center rounded-md border border-neutral-300 bg-white p-0.5">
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

      <main className="mx-auto w-full max-w-md rounded-lg border border-neutral-200 bg-white p-8 shadow-sm">
        <div className="border-b border-neutral-200 pb-5">
          <div className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
            {t.app.subtitle}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950">
            {t.auth.title}
          </h1>
          <p className="mt-1 text-sm text-neutral-500">{t.auth.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.auth.passwordPlaceholder}
              className="mt-1.5 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
            />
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
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-neutral-500">
        {t.app.tagline}
      </footer>
    </div>
  );
}
