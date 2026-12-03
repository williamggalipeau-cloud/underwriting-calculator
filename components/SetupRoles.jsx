"use client";

// 1.3.1 (mockup picture B): Setup → Roles. One table of what each of the four
// roles can do, read from lib/roles.js, the same list the app's buttons ask.
import { PERMISSIONS, ROLES, roleArticle, roleLabel } from "@/lib/roles";

const SHORT = { developer: "Dev", owner: "Admin", editor: "User", viewer: "Read" };

export default function SetupRoles({ role = "viewer" }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white" data-testid="setup-roles">
      <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Roles</h3>
      <p className="px-4 pt-3 text-xs text-gray-500" data-testid="setup-roles-mine">You are {roleArticle(role)} {roleLabel(role)}. Each person has one role; an Admin changes it under People.</p>
      <div className="px-4 py-3">
        <table className="w-full text-sm" data-own-heading>
          <thead>
            <tr className="text-left text-xs text-gray-500">
              <th className="py-1.5 font-semibold">What a person can do</th>
              {ROLES.map((r) => <th key={r} className={`w-11 py-1.5 text-center font-semibold ${r === role ? "text-gray-900" : ""}`} title={roleLabel(r)}><span className="sr-only">{roleLabel(r)}</span><span aria-hidden="true">{SHORT[r]}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p.id} className="border-t border-gray-100" data-testid={`perm-${p.id}`}>
                <td className="py-1.5 text-gray-800">{p.label}</td>
                {ROLES.map((r) => <td key={r} className={`py-1.5 text-center ${r === role ? "bg-gray-50" : ""}`} data-role={r} data-on={p.roles.includes(r) ? "yes" : "no"}>{p.roles.includes(r) ? <span className="font-bold text-emerald-700" aria-label="Yes">✓</span> : <span className="text-gray-400" aria-label="No">–</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">A Developer is an Admin who can also load the sample data. That role is set by Baywise; an Admin cannot give it out.</p>
    </section>
  );
}
