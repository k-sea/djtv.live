import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  updateProfile
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc
} from "firebase/firestore";
import { isSiteAdmin } from "./admin.js";
import { chatName } from "./chat-name.js";
import { auth, db } from "./firebase.js";
import { emptySocials, slugify } from "./genres.js";
import { seedDjs, seedShows } from "./seed.js";
import { toIso } from "./format.js";

const listeners = new Set();
const googleProvider = new GoogleAuthProvider();

const state = {
  source: "opening",
  cloudError: "",
  user: null,
  profile: null,
  djs: seedDjs,
  shows: seedShows,
  messages: [],
  notice: "",
  formError: ""
};

let cloudDjs = null;
let cloudShows = null;
let cloudFailed = false;
let profileUnsub = null;
let messageUnsub = null;
let watchKey = "";
let started = false;

function emit() {
  listeners.forEach((listener) => listener(getState()));
}

export function getState() {
  return state;
}

export function accountUser() {
  const live = auth.currentUser;
  if (state.user && live && state.user.uid === live.uid && live.displayName && state.user.displayName !== live.displayName) {
    state.user.displayName = live.displayName;
  }
  return state.user;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function normalizeDj(id, data) {
  return {
    id,
    slug: data.slug || "",
    stageName: data.stageName || "",
    username: data.username || "",
    hometown: data.hometown || "",
    bio: data.bio || "",
    genres: Array.isArray(data.genres) ? data.genres : [],
    socials: { ...emptySocials(), ...(data.socials || {}) },
    photoURL: data.photoURL || "",
    createdAt: toIso(data.createdAt)
  };
}

function normalizeShow(id, data) {
  return {
    id,
    djId: data.djId || "",
    stageName: data.stageName || "",
    genreId: data.genreId || "",
    title: data.title || "",
    description: data.description || "",
    platform: data.platform || "",
    youtubeVideoId: data.youtubeVideoId || "",
    twitchChannel: data.twitchChannel || "",
    mixcloudFeed: data.mixcloudFeed || "",
    status: data.status || "scheduled",
    startsAt: toIso(data.startsAt),
    endsAt: toIso(data.endsAt),
    createdAt: toIso(data.createdAt)
  };
}

function publishCatalog() {
  const hasCloud = !cloudFailed && cloudDjs && cloudShows && (cloudDjs.length > 0 || cloudShows.length > 0);
  if (hasCloud) {
    state.source = "cloud";
    state.djs = cloudDjs;
    state.shows = cloudShows;
  } else {
    state.source = cloudFailed ? "preview" : "opening";
    state.djs = seedDjs;
    state.shows = seedShows;
  }
  emit();
}

function cloudMessage(error) {
  if (error?.code === "permission-denied") {
    return "Firestore denied the read. Deploy firestore.rules before the live schedule can replace this opening lineup.";
  }
  if (error?.code === "unavailable" || error?.code === "failed-precondition") {
    return "Firestore is not ready on dvsdjtv-f5e0d yet. Showing the opening lineup.";
  }
  return `Firestore could not be read (${error?.code || "unavailable"}). Showing the opening lineup.`;
}

function chatStorageKey(showId) {
  return `dvsdj-chat:${showId}`;
}

function readLocal(showId) {
  if (!showId) {
    return [];
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(chatStorageKey(showId)) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function explain(error) {
  const code = error?.code || "";
  const known = {
    "auth/email-already-in-use": "That email already has an account. Sign in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use at least 6 characters.",
    "auth/invalid-credential": "Email or password did not match.",
    "auth/operation-not-allowed": "That sign-in method is not enabled on dvsdjtv-f5e0d yet.",
    "auth/configuration-not-found": "Firebase Authentication is not set up on dvsdjtv-f5e0d yet.",
    "auth/unauthorized-domain": "This domain is not authorized for sign-in yet.",
    "auth/popup-blocked": "The browser blocked the Google sign-in popup.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "permission-denied": "Firestore rejected the write. Deploy the prototype security rules, then try again."
  };
  return known[code] || error?.message || "Something went wrong.";
}

async function ensureProfile(user, stageName) {
  const name = String(stageName || user.displayName || "DJ").trim().slice(0, 40);
  const publicRef = doc(db, "djs_public", user.uid);
  const privateRef = doc(db, "users_private", user.uid);
  await setDoc(privateRef, {
    email: user.email || "",
    displayName: name,
    createdAt: serverTimestamp()
  });
  await setDoc(publicRef, {
    stageName: name,
    username: "",
    slug: slugify(name),
    bio: "",
    genres: [],
    socials: emptySocials(),
    hometown: "",
    photoURL: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export function start() {
  if (started) {
    return;
  }
  started = true;
  onAuthStateChanged(auth, (user) => {
    state.user = user
      ? {
        uid: user.uid,
        email: user.email || "",
        displayName: user.displayName || "",
        emailVerified: user.emailVerified === true
      }
      : null;
    if (profileUnsub) {
      profileUnsub();
      profileUnsub = null;
    }
    if (!user) {
      state.profile = null;
      emit();
      return;
    }
    profileUnsub = onSnapshot(
      doc(db, "djs_public", user.uid),
      (snap) => {
        state.profile = snap.exists() ? normalizeDj(snap.id, snap.data()) : null;
        emit();
      },
      () => {
        state.profile = null;
        emit();
      }
    );
  });

  onSnapshot(
    collection(db, "djs_public"),
    (snap) => {
      cloudDjs = snap.docs.map((item) => normalizeDj(item.id, item.data()));
      publishCatalog();
    },
    (error) => {
      cloudFailed = true;
      state.cloudError = cloudMessage(error);
      publishCatalog();
    }
  );

  onSnapshot(
    query(collection(db, "shows"), orderBy("startsAt", "asc")),
    (snap) => {
      cloudShows = snap.docs.map((item) => normalizeShow(item.id, item.data()));
      publishCatalog();
    },
    (error) => {
      cloudFailed = true;
      state.cloudError = cloudMessage(error);
      publishCatalog();
    }
  );
}

export function watchMessages(showId) {
  const key = `${state.source}:${showId || ""}`;
  if (key === watchKey) {
    return;
  }
  watchKey = key;
  if (messageUnsub) {
    messageUnsub();
    messageUnsub = null;
  }
  const local = !showId || String(showId).startsWith("seed-") || state.source !== "cloud";
  if (local) {
    state.messages = readLocal(showId);
    return;
  }
  state.messages = [];
  messageUnsub = onSnapshot(
    query(collection(db, "shows", showId, "messages"), orderBy("createdAt", "asc")),
    (snap) => {
      state.messages = snap.docs.map((item) => ({
        id: item.id,
        displayName: item.data().displayName || "",
        text: item.data().text || "",
        createdAt: toIso(item.data().createdAt)
      }));
      emit();
    },
    () => {
      state.messages = readLocal(showId);
      emit();
    }
  );
}

export async function signUp(email, password, stageName) {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const name = stageName.trim();
  await updateProfile(credential.user, { displayName: name });
  if (state.user && state.user.uid === credential.user.uid) {
    state.user.displayName = name;
    emit();
  }
  await ensureProfile(credential.user, name);
}

export async function signIn(email, password) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signInWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  const publicSnap = await getDoc(doc(db, "djs_public", credential.user.uid));
  if (!publicSnap.exists()) {
    await ensureProfile(credential.user, credential.user.displayName || "DJ");
  }
}

export async function signOut() {
  await firebaseSignOut(auth);
}

export async function saveProfile(input) {
  if (!state.user) {
    throw new Error("Sign in before saving a DJ profile.");
  }
  const ref = doc(db, "djs_public", state.user.uid);
  const payload = {
    stageName: input.stageName.trim(),
    username: String(input.username || "").trim(),
    slug: state.profile?.slug || slugify(input.stageName),
    bio: input.bio.trim(),
    genres: input.genres,
    socials: { ...emptySocials(), ...input.socials },
    hometown: input.hometown.trim(),
    photoURL: input.photoURL.trim(),
    updatedAt: serverTimestamp()
  };
  if (state.profile) {
    await updateDoc(ref, payload);
    return;
  }
  await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
}

export async function postShow(input) {
  if (!state.user) {
    throw new Error("Sign in before posting a show.");
  }
  await addDoc(collection(db, "shows"), showPayload({
    ...input,
    djId: state.user.uid
  }, serverTimestamp()));
}

function showPayload(input, createdAt) {
  return {
    djId: input.djId,
    stageName: input.stageName,
    genreId: input.genreId,
    title: input.title.trim(),
    description: input.description.trim(),
    startsAt: input.startsAt instanceof Date ? Timestamp.fromDate(input.startsAt) : input.startsAt,
    endsAt: input.endsAt instanceof Date ? Timestamp.fromDate(input.endsAt) : input.endsAt,
    platform: input.platform,
    youtubeVideoId: input.youtubeVideoId,
    twitchChannel: input.twitchChannel,
    mixcloudFeed: input.mixcloudFeed,
    status: input.status,
    createdAt,
    updatedAt: serverTimestamp()
  };
}

function ownedShow(showId) {
  if (!state.user) {
    throw new Error("Sign in before changing a show.");
  }
  const existing = state.shows.find((show) => show.id === showId);
  if (!existing || existing.djId !== state.user.uid) {
    throw new Error("That show is not on this account.");
  }
  if (String(showId).startsWith("seed-") || state.source !== "cloud" || !existing.createdAt) {
    throw new Error("Opening lineup shows are a preview. Post a show before editing it.");
  }
  return existing;
}

export async function updateShow(showId, input) {
  const existing = ownedShow(showId);
  await updateDoc(doc(db, "shows", showId), showPayload({
    ...input,
    djId: state.user.uid
  }, Timestamp.fromDate(new Date(existing.createdAt))));
}

export async function deleteShow(showId) {
  if (!state.user) {
    throw new Error("Sign in before removing a show.");
  }
  const existing = state.shows.find((show) => show.id === showId);
  const allowed = existing && (existing.djId === state.user.uid || isSiteAdmin(state.user));
  if (!allowed) {
    throw new Error("That show is not one this account can remove.");
  }
  if (String(showId).startsWith("seed-") || state.source !== "cloud") {
    throw new Error("This lineup is the opening preview, so there is nothing to remove in Firestore yet.");
  }
  await deleteDoc(doc(db, "shows", showId));
}

export async function postMessage(showId, text, displayName) {
  const clean = String(text || "").trim().slice(0, 400);
  const user = accountUser();
  const name = (user
    ? chatName(user, state.profile)
    : String(displayName || "").trim()
  ).slice(0, 40);
  if (!clean || !name) {
    throw new Error("Add a name and a message.");
  }
  const local = !showId || String(showId).startsWith("seed-") || state.source !== "cloud";
  if (local) {
    const entry = {
      id: crypto.randomUUID(),
      displayName: name,
      text: clean,
      createdAt: new Date().toISOString()
    };
    const all = readLocal(showId).concat(entry);
    localStorage.setItem(chatStorageKey(showId), JSON.stringify(all));
    state.messages = all;
    emit();
    return;
  }
  if (!state.user) {
    throw new Error("Sign in to post on the station chat.");
  }
  await addDoc(collection(db, "shows", showId, "messages"), {
    authorUid: state.user.uid,
    displayName: name,
    text: clean,
    showId,
    createdAt: serverTimestamp()
  });
}

export async function joinNewsletter() {
  if (!state.user?.email) {
    throw new Error("Sign in to join the e-news list.");
  }
  await setDoc(doc(db, "newsletterSignups", state.user.uid), {
    uid: state.user.uid,
    email: state.user.email,
    createdAt: serverTimestamp()
  });
}
