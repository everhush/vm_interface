"use client";

import { useState, type FormEvent } from "react";
import { ApiClientError, vmApi, type AccountInfo } from "./api";
import { DEMO_ACCOUNT, DEMO_TOKEN } from "./demo";
import { BrandLogo, brandName } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";
import { UiIcon } from "./UiIcon";

interface SignInViewProps {
  onSignedIn: (token: string, account: AccountInfo) => void;
}

export function SignInView({ onSignedIn }: SignInViewProps) {
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed) {
      setError("Enter an access token or API key to continue.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const account = await vmApi.account(trimmed);
      onSignedIn(trimmed, account);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(
          err.status === 401
            ? "Invalid or expired token. Check your token and try again."
            : err.message,
        );
      } else {
        setError("Could not reach /api/v1/account. Try Demo Preview below.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="signin-shell">
      <div className="signin-grid">
        <div className="signin-intro">
          <div className="workspace-brand cursor-auto">
            <BrandLogo size={36} />
            <span>{brandName}</span>
          </div>
          <div>
            <h1 className="signin-title">Manage virtual machines</h1>
            <p className="mt-3">
              Provision Linux VMs, monitor quotas, and review workspace activity.
            </p>
          </div>
        </div>

        <div className="signin-form">
          <div className="signin-form-heading">
            <div>
              <h2 className="text-2xl font-bold">Sign in</h2>
              <p className="muted-text mt-1">
                Use your bearer token or scoped API key to open your workspace.
              </p>
            </div>
            <ThemeToggle />
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor="token-input" className="text-sm font-semibold">
                Access token or API key
              </label>
              <div className="flex gap-2">
                <input
                  id="token-input"
                  type={showToken ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste token"
                  className="input data-text"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="btn dashboard-button"
                  onClick={() => setShowToken((prev) => !prev)}
                  disabled={loading}
                  aria-label={showToken ? "Hide access token" : "Show access token"}
                  aria-controls="token-input"
                >
                  {showToken ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="alert alert-error text-sm">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary dashboard-button" disabled={loading}>
              {loading && <span className="loading loading-spinner loading-xs" />}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <button
            type="button"
            className="signin-preview"
            onClick={() => onSignedIn(DEMO_TOKEN, DEMO_ACCOUNT)}
            disabled={loading}
          >
            <span>
              <strong className="block">Try demo preview</strong>
              <span className="mt-0.5 block text-sm">Explore sample VMs and resource quotas.</span>
            </span>
            <UiIcon name="arrow" />
          </button>
        </div>
      </div>
    </main>
  );
}
