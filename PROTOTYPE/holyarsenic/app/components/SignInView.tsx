"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ApiClientError, vmApi, type AccountInfo } from "./api";
import { DEMO_ACCOUNT, DEMO_TOKEN } from "./demo";
import { BrandLogo, brandName } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";

interface SignInViewProps {
  onSignedIn: (token: string, account: AccountInfo) => void;
}

type Mode = "login" | "register" | "token";

function GoogleLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.01 24.01 0 0 0 0 21.56l7.98-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function GitHubLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2.9-.3 1.9-.4 2.9-.4s2 .1 2.9.4c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z" />
    </svg>
  );
}

export function SignInView({ onSignedIn }: SignInViewProps) {
  const [mode, setMode] = useState<Mode>("register");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [providers, setProviders] = useState<{ google: boolean; github: boolean }>({
    google: false,
    github: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    vmApi
      .authProviders()
      .then(setProviders)
      .catch(() => setProviders({ google: false, github: false }));
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  function handleOAuth(provider: "google" | "github") {
    const enabled = providers[provider];
    const label = provider === "google" ? "Google" : "GitHub";
    const envPrefix = provider === "google" ? "GOOGLE" : "GITHUB";
    if (!enabled) {
      setError(
        `${label} OAuth is not configured yet. Add ${envPrefix}_CLIENT_ID and ${envPrefix}_CLIENT_SECRET to .env and restart.`,
      );
      return;
    }
    window.location.href = `/api/v1/auth/oauth/${provider}`;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "token") {
        const trimmed = token.trim();
        if (!trimmed) {
          setError("Enter an access token or API key to continue.");
          return;
        }
        const account = await vmApi.account(trimmed);
        onSignedIn(trimmed, account);
      } else if (mode === "login") {
        const res = await vmApi.authLogin({ email: email.trim(), password });
        const account = await vmApi.account(res.token);
        onSignedIn(res.token, account);
      } else {
        const safeName = displayName.trim() || email.split("@")[0] || "Developer";
        const safeWorkspace = workspaceName.trim() || `${safeName} Workspace`;
        const res = await vmApi.authRegister({
          email: email.trim(),
          password,
          displayName: safeName,
          workspaceName: safeWorkspace,
        });
        const account = await vmApi.account(res.token);
        onSignedIn(res.token, account);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.status === 401 ? "Invalid email, password, or token." : err.message);
      } else {
        setError("Could not reach the backend API. Try demo preview below.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="signin-shell">
      <div className="signin-grid p-2.5 gap-2.5 overflow-hidden">
        <div
          className="relative min-h-60 md:min-h-144 rounded-xl overflow-hidden flex flex-col justify-between p-6 bg-zinc-950 text-white bg-cover bg-center"
          style={{ backgroundImage: "url('/login-bg.webp')" }}
        >
          <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-black/20 pointer-events-none" />

          <div className="relative z-10 inline-flex items-center gap-2 w-fit px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15">
            <BrandLogo size={20} />
            <span className="text-xs font-semibold tracking-tight">{brandName}</span>
          </div>

          <div className="relative z-10 text-center pb-2 px-2">
            <p className="text-base font-semibold tracking-tight">
              Control your virtual machines from one API.
            </p>
            <p className="mt-1.5 text-xs text-white/70">
              Isolated workspaces, persistent disks, and scoped console access.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center px-6 py-8 sm:px-10 md:px-12 gap-5 relative">
          <div className="absolute top-3 right-3">
            <ThemeToggle />
          </div>

          <div className="max-w-sm w-full mx-auto flex flex-col gap-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {mode === "register"
                  ? "Create your account"
                  : mode === "login"
                    ? "Sign in"
                    : "Sign in with token"}
              </h1>
              <p className="muted-text text-xs mt-1.5 leading-relaxed">
                {mode === "register"
                  ? "Create a durable workspace account stored in PostgreSQL."
                  : mode === "login"
                    ? "Access your isolated VM workspace and API keys."
                    : "Paste a bearer token or scoped vmk_ account key."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-3.5">
              {mode === "token" ? (
                <div className="grid gap-1.5">
                  <label htmlFor="token-input" className="text-xs font-medium muted-text">
                    Access token or API key *
                  </label>
                  <div className="relative">
                    <input
                      id="token-input"
                      type={showToken ? "text" : "password"}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="Paste token"
                      className="input input-sm h-10 data-text w-full pr-10"
                      value={token}
                      onChange={(event) => setToken(event.target.value)}
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                      onClick={() => setShowToken((prev) => !prev)}
                      aria-label={showToken ? "Hide token" : "Show token"}
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {mode === "register" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <label htmlFor="name-input" className="text-xs font-medium muted-text">
                          Full name *
                        </label>
                        <input
                          id="name-input"
                          type="text"
                          required
                          placeholder="Your name"
                          className="input input-sm h-10 w-full"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          disabled={loading}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label htmlFor="workspace-input" className="text-xs font-medium muted-text">
                          Workspace *
                        </label>
                        <input
                          id="workspace-input"
                          type="text"
                          required
                          placeholder="My Lab"
                          className="input input-sm h-10 w-full"
                          value={workspaceName}
                          onChange={(e) => setWorkspaceName(e.target.value)}
                          disabled={loading}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid gap-1.5">
                    <label htmlFor="email-input" className="text-xs font-medium muted-text">
                      Email address *
                    </label>
                    <input
                      id="email-input"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="input input-sm h-10 w-full"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
                    />
                  </div>

                  <div
                    className={`grid gap-3 ${mode === "register" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}
                  >
                    <div className="grid gap-1.5">
                      <label htmlFor="password-input" className="text-xs font-medium muted-text">
                        Password *
                      </label>
                      <div className="relative">
                        <input
                          id="password-input"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={mode === "register" ? 12 : 1}
                          autoComplete={mode === "register" ? "new-password" : "current-password"}
                          placeholder="••••••••••••"
                          className="input input-sm h-10 w-full pr-9"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          disabled={loading}
                        />
                        <button
                          type="button"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {mode === "register" && (
                      <div className="grid gap-1.5">
                        <label htmlFor="confirm-password-input" className="text-xs font-medium muted-text">
                          Confirm password *
                        </label>
                        <div className="relative">
                          <input
                            id="confirm-password-input"
                            type={showConfirm ? "text" : "password"}
                            required
                            minLength={12}
                            autoComplete="new-password"
                            placeholder="••••••••••••"
                            className="input input-sm h-10 w-full pr-9"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            disabled={loading}
                          />
                          <button
                            type="button"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                            onClick={() => setShowConfirm((prev) => !prev)}
                            aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                          >
                            {showConfirm ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {mode === "register" && (
                    <p className="text-xs muted-text -mt-1">
                      Password must be at least 12 characters.
                    </p>
                  )}
                </>
              )}

              {error && (
                <div role="alert" className="alert alert-error text-xs py-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-success w-full h-10 font-semibold mt-1"
                disabled={loading}
              >
                {loading && <span className="loading loading-spinner loading-xs" />}
                {loading
                  ? "Please wait…"
                  : mode === "register"
                    ? "Create account"
                    : mode === "login"
                      ? "Sign in"
                      : "Continue with token"}
              </button>
            </form>

            <div className="divider text-xs muted-text my-0">or continue with</div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className="btn dashboard-button h-10 flex items-center justify-center gap-2 text-xs"
                onClick={() => handleOAuth("google")}
                disabled={loading}
              >
                <GoogleLogo />
                <span>Google</span>
              </button>
              <button
                type="button"
                className="btn dashboard-button h-10 flex items-center justify-center gap-2 text-xs"
                onClick={() => handleOAuth("github")}
                disabled={loading}
              >
                <GitHubLogo />
                <span>GitHub</span>
              </button>
            </div>

            <div className="text-center text-xs muted-text flex flex-col gap-1.5 pt-1">
              <span>
                {mode === "register" ? "Already have an account? " : "Don't have an account? "}
                <button
                  type="button"
                  className="font-semibold text-base-content underline cursor-pointer"
                  onClick={() => switchMode(mode === "register" ? "login" : "register")}
                >
                  {mode === "register" ? "Sign in" : "Create account"}
                </button>
              </span>
              <span>
                <button
                  type="button"
                  className="underline cursor-pointer"
                  onClick={() => switchMode(mode === "token" ? "login" : "token")}
                >
                  {mode === "token" ? "Use email instead" : "Use API token"}
                </button>
                {" · "}
                <button
                  type="button"
                  className="underline cursor-pointer"
                  onClick={() => onSignedIn(DEMO_TOKEN, DEMO_ACCOUNT)}
                >
                  Demo preview
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
