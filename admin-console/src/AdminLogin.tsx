import { ArrowRight, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "./brand";

export default function AdminLogin({
  onLogin,
  error,
  busy,
}: {
  onLogin: () => void;
  error?: string | null;
  busy?: boolean;
}) {
  const year = new Date().getFullYear();

  return (
    <div className="admin-login">
      <aside className="admin-login-stage">
        <div className="admin-login-atmosphere" aria-hidden>
          <span className="admin-login-orb admin-login-orb--a" />
          <span className="admin-login-orb admin-login-orb--b" />
          <span className="admin-login-grid" />
          <span className="admin-login-sheen" />
        </div>

        <div className="admin-login-stage-inner">
          <div className="admin-login-mark">
            <img src="/koddlylogo3.png" alt="" className="admin-login-logo" />
            <span className="admin-login-kicker">Admin Console</span>
          </div>

          <h1 className="admin-login-brand-title">{APP_NAME}</h1>
          <p className="admin-login-lede">
            Platform command for merchants, properties, and live operations.
          </p>
        </div>
      </aside>

      <main className="admin-login-panel">
        <div className="admin-login-panel-inner">
          <div className="admin-login-access-box">
            <div className="admin-login-panel-head">
              <p className="admin-login-panel-eyebrow">
                <LockKeyhole size={14} aria-hidden />
                Restricted access
              </p>
              <h2 className="admin-login-title">Continue</h2>
              <p className="admin-login-sub">
                Admin account via SSO.
              </p>
            </div>

            {error ? <p className="admin-login-error">{error}</p> : null}

            <Button
              className="admin-login-btn w-full"
              size="lg"
              onClick={onLogin}
              disabled={busy}
            >
              {busy ? "Redirecting…" : "Sign in"}
              {!busy ? <ArrowRight size={16} aria-hidden /> : null}
            </Button>

            <p className="admin-login-foot">
              Authorised personnel only · © {year} {APP_NAME}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
