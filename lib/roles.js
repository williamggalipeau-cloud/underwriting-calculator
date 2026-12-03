// 1.3.1 (user, 12/3: "yes to all your 7 questions" on docs/mockups/setup_131_mockup.html): four roles,
// Developer, Admin, User and Read Only, and one table of what each can do.
// In the database the roles are still "owner", "editor" and "viewer" (no
// change for the people a firm has today: Administrator became Admin, Editor
// became User, Viewer became Read Only). A Developer is an Admin with the
// `developer` mark on their row (supabase/release_1_3_1.sql); the mark is set
// in the database only, so an Admin cannot give it out.
// (1.2.4, user 11/30: the "owner" role was first shown as Administrator.)
export const ROLE_LABELS = { developer: "Developer", owner: "Admin", editor: "User", viewer: "Read Only" };
export const roleLabel = (role) => ROLE_LABELS[role] ?? (role ? String(role) : "");
export const roleWord = roleLabel; // the same words in the middle of a sentence ("you're an Admin")
// "an Admin", but "a User": the article follows the sound, and User starts with a "y" sound.
export const roleArticle = (role) => (/^[aeio]/i.test(roleLabel(role)) ? "an" : "a");

// The four roles in the order the Roles table shows them.
export const ROLES = ["developer", "owner", "editor", "viewer"];
// The roles an Admin can give a person (Developer is not one of them).
export const GIVABLE_ROLES = ["owner", "editor", "viewer"];

// A person's role as the app sees it: the database role, or "developer" for an Admin with the mark.
export const roleOf = (member) => (member?.role === "owner" && member?.developer ? "developer" : member?.role ?? "viewer");

// What a person can do, one row each (the Roles table reads this list, and the
// app asks `can` so the table and the buttons cannot disagree).
export const PERMISSIONS = [
  { id: "open", label: "Open every page", roles: ["developer", "owner", "editor", "viewer"] },
  { id: "export", label: "Export and print", roles: ["developer", "owner", "editor", "viewer"] },
  { id: "edit", label: "Change data, upload documents", roles: ["developer", "owner", "editor"] },
  { id: "chat", label: "Ask Baywise, read documents", roles: ["developer", "owner", "editor"] },
  { id: "step", label: "Do a workflow step given to them", roles: ["developer", "owner", "editor"] },
  { id: "approve", label: "Approve, when named as approver", roles: ["developer", "owner", "editor"] },
  { id: "portfolio", label: "Set up a new portfolio", roles: ["developer", "owner"] },
  { id: "people", label: "People and roles", roles: ["developer", "owner"] },
  { id: "workflows", label: "Set up and edit workflows", roles: ["developer", "owner"] },
  { id: "firm", label: "Chat budget and firm settings", roles: ["developer", "owner"] },
  { id: "diagnostics", label: "Sample data and diagnostics", roles: ["developer"] },
];
export const can = (role, what) => !!PERMISSIONS.find((p) => p.id === what)?.roles.includes(role);
export const isAdminRole = (role) => role === "owner" || role === "developer";

// "Dana Reyes and Marcus Lee" from the firm's people, for the reason beside a grey button.
export function adminNames(members = []) {
  const names = members.filter((m) => m.role === "owner").map((m) => m.email).filter(Boolean).sort();
  if (!names.length) return "";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The last Admin cannot be removed or changed to another role.
export function isLastAdmin(members = [], email) {
  const admins = members.filter((m) => m.role === "owner");
  return admins.length === 1 && String(admins[0].email ?? "").toLowerCase() === String(email ?? "").toLowerCase();
}
