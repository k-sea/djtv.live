export const ADMIN_EMAIL = "casey.dougall@gmail.com";

export function isSiteAdmin(user) {
  const email = String(user?.email || "").toLowerCase();
  return email === ADMIN_EMAIL && user?.emailVerified === true;
}
