// 1.2.4 (user, 11/30: "yes to rename"): the firm's site administrator is
// called Administrator on screen. In the database the role is still "owner"
// (no database change); only the word shown changes.
export const ROLE_LABELS = { owner: "Administrator", editor: "Editor", viewer: "Viewer" };
export const roleLabel = (role) => ROLE_LABELS[role] ?? (role ? String(role) : "");
export const roleWord = (role) => roleLabel(role).toLowerCase(); // "administrator", for the middle of a sentence
