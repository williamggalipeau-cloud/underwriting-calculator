"use client";
// 1.2.24 (user, 12/1: "if anyone on the internet pulls up the site what will they see? The entire app? Should we layer
// a login screen in front of it?"): nothing of the app shows until a person has signed in and their firm's data has
// opened. Before 1.2.24 a visitor who was not signed in saw every screen, read-only, on the made-up sample portfolio.
// Three states: "loading" (checking the sign-in, or opening the firm's data), "signin" (the sign-in form), and
// "noaccess" (signed in, but not a member of a firm). This hides the screens; the site's files stay public until the
// host itself is locked (the plan recast of 12/2).
import LogoMark from "@/components/LogoMark";
import CloudPanel from "@/components/CloudPanel";
import { TAGLINE } from "@/lib/logo";

export default function SignInGate({ state, session = null, error = "", startMsg = "", recovery = false, onRecoveryDone, onSignOut, onSwitchAccount }) {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-white" data-testid="sign-in-gate" data-state={state}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white"><LogoMark className="h-9 w-9" /></div>
          <div>
            <h1 className="text-2xl font-semibold leading-7">Baywise</h1>
            <p className="text-sm text-white/80" data-testid="gate-tagline">{TAGLINE}</p>
          </div>
        </div>
        {state === "loading" && <p className="text-sm text-white/80" role="status" data-testid="gate-loading">{session ? "Opening your firm's data…" : "Opening Baywise…"}</p>}
        {state === "signin" && (
          <div className="rounded-2xl bg-white p-5 text-gray-900 shadow-xl" data-testid="gate-signin">
            <CloudPanel page session={null} link={null} recovery={recovery} onRecoveryDone={onRecoveryDone} onClose={() => {}} onSaveNow={() => {}} onSignOut={onSignOut} onSwitchAccount={onSwitchAccount} startMsg={startMsg} />
          </div>
        )}
        {state === "noaccess" && (
          <div className="rounded-2xl bg-white p-5 text-gray-900 shadow-xl" data-testid="gate-noaccess">
            {/* The panel's own words for an account that is in no firm (who to ask; Apple's hidden address; a different account). */}
            <CloudPanel page session={session} link={null} recovery={false} onClose={() => {}} onSaveNow={() => {}} onSignOut={onSignOut} onSwitchAccount={onSwitchAccount} />
            {error && <p className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-700" data-testid="gate-error">{error}</p>}
          </div>
        )}
        <p className="text-xs text-white/60">For the people of firms that use Baywise. Your firm&apos;s administrator adds you.</p>
      </div>
    </div>
  );
}
