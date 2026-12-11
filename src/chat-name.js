export function firstName(value) {
  const word = String(value || "").trim().split(/\s+/)[0] || "";
  return word.slice(0, 40);
}

export function chatName(user, profile) {
  const username = String(profile?.username || "").trim();
  if (username) {
    return username.slice(0, 24);
  }
  return firstName(user?.displayName) || firstName(profile?.stageName) || "Listener";
}

export function visibleChatName(displayName) {
  return firstName(displayName) || "Listener";
}
