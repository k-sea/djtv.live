import { ADMIN_EMAIL, isSiteAdmin } from "./admin.js";
import { chatName, visibleChatName } from "./chat-name.js";
import { GENRES, emptySocials, genreById } from "./genres.js";
import { chatKind, chatUrl, playerUrl, sourceFields } from "./embed.js";
import { formatMastDate, formatWhen, phase } from "./format.js";
import { startAnalytics } from "./firebase.js";
import {
  deleteShow,
  explain,
  getState,
  joinNewsletter,
  accountUser,
  postMessage,
  postShow,
  saveProfile,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  start,
  subscribe,
  updateShow,
  watchMessages
} from "./store.js";

const SOCIAL_KEYS = Object.keys(emptySocials());
const PAGES = {
  about: {
    title: "ABOUT US",
    paragraphs: [
      "DJTV.LIVE is a live DJ station. The channels are genres: Drum & Bass, Dubstep, House, Techno, Trap, and Bass / Club.",
      "DJs sign in, post a show time, and point the player at YouTube, Twitch, or Mixcloud. Twitch and YouTube use their own chat. Mixcloud uses the station chat.",
      "The page keeps the original station colors and layout. The menu used to name DJ software. It now names genres. Add another genre in the genre list and the security rules."
    ]
  },
  contact: {
    title: "CONTACT",
    paragraphs: [
      "Sign in with the email you perform under. The station uses that address.",
      "There is no separate public inbox on this page."
    ]
  },
  advertise: {
    title: "ADVERTISE",
    paragraphs: [
      "The gray boxes are the original sample placements: 300 by 250 above 300 by 100, plus the lower rail.",
      "They are placeholders from the 2009 template. They are not serving ads."
    ]
  }
};

let heroKey = "";
let playerKey = "";
let chatKey = "";
let pageKey = "";
let searchQuery = "";

function parseRoute() {
  const parts = (location.hash.replace(/^#/, "") || "/").split("/").filter(Boolean);
  const route = { name: "genre", genreId: "drum-and-bass", slug: "", showId: "", page: "" };
  if (parts[0] === "g" && parts[1]) {
    route.genreId = parts[1] === "all" || genreById(parts[1]) ? parts[1] : "drum-and-bass";
    if (parts[2] === "s" && parts[3]) {
      route.showId = decodeURIComponent(parts[3]);
    }
    return route;
  }
  if (parts[0] === "dj" && parts[1]) {
    route.name = "dj";
    route.slug = decodeURIComponent(parts[1]);
    if (parts[2] === "s" && parts[3]) {
      route.showId = decodeURIComponent(parts[3]);
    }
    return route;
  }
  if (parts[0] === "studio") {
    route.name = "profile";
    route.page = "profile";
    return route;
  }
  if (parts[0] === "admin") {
    if (isSiteAdmin(getState().user)) {
      route.name = "admin";
      route.page = "admin";
    }
    return route;
  }
  if (PAGES[parts[0]] || parts[0] === "auth" || parts[0] === "profile" || parts[0] === "schedule") {
    route.name = parts[0];
    route.page = parts[0];
  }
  return route;
}

function showHref(route, show) {
  if (route.name === "dj") {
    return `#/dj/${encodeURIComponent(route.slug)}/s/${encodeURIComponent(show.id)}`;
  }
  const genreId = route.genreId && route.genreId !== "all" ? route.genreId : show.genreId;
  return `#/g/${genreId}/s/${encodeURIComponent(show.id)}`;
}

function visibleShows(state, route) {
  let shows = state.shows.slice();
  if (route.name === "dj") {
    const dj = state.djs.find((item) => item.slug === route.slug);
    shows = dj ? shows.filter((show) => show.djId === dj.id) : [];
  } else if (route.genreId && route.genreId !== "all") {
    shows = shows.filter((show) => show.genreId === route.genreId);
  }
  if (searchQuery) {
    shows = shows.filter((show) => {
      const dj = state.djs.find((item) => item.id === show.djId);
      const genre = genreById(show.genreId);
      return [show.title, dj?.stageName, genre?.label, show.platform].join(" ").toLowerCase().includes(searchQuery);
    });
  }
  shows.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  return shows;
}

function selectedShow(state, route, shows) {
  if (route.showId) {
    return state.shows.find((show) => show.id === route.showId) || shows[0] || null;
  }
  return shows.find((show) => phase(show) === "live")
    || shows.find((show) => phase(show) === "scheduled")
    || shows[0]
    || null;
}

function djFor(state, show) {
  return show ? state.djs.find((dj) => dj.id === show.djId) || null : null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text != null) {
    node.textContent = text;
  }
  return node;
}

function renderAccount(state) {
  const nav = document.querySelector("#account-links");
  nav.replaceChildren();
  if (!state.user) {
    const link = el("a", "account-link", "DJ SIGN IN");
    link.href = "#/auth";
    nav.append(link);
    return;
  }
  const profile = el("a", "account-link", "PROFILE");
  profile.href = "#/profile";
  const schedule = el("a", "account-link", "SCHEDULE");
  schedule.href = "#/schedule";
  nav.append(profile, schedule);
  if (isSiteAdmin(state.user)) {
    const admin = el("a", "account-link", "ADMIN");
    admin.href = "#/admin";
    nav.append(admin);
  }
}

function renderNote(state) {
  const note = document.querySelector("#cloud-note");
  if (state.source === "cloud") {
    note.hidden = true;
    note.textContent = "";
    return;
  }
  note.hidden = false;
  note.textContent = state.source === "preview"
    ? state.cloudError
    : "Opening lineup until DJs post shows to Firestore.";
}

function renderGenres(route) {
  const nav = document.querySelector("#genres");
  nav.replaceChildren();
  const active = route.name === "dj"
    ? (getState().djs.find((dj) => dj.slug === route.slug)?.genres[0] || "")
    : route.genreId;
  GENRES.forEach((genre) => {
    const link = el("a", `genre-tab${genre.id === active ? " is-active" : ""}`, genre.menu);
    link.href = `#/g/${genre.id}`;
    if (genre.id === active) {
      link.setAttribute("aria-current", "page");
    }
    nav.append(link);
  });
}

function renderTicker(state) {
  const ticker = document.querySelector("#ticker");
  ticker.replaceChildren();
  const live = state.shows.filter((show) => phase(show) === "live").slice(0, 6);
  const items = live.length ? live : state.shows.slice(0, 4);
  items.forEach((show, index) => {
    const link = el("a", "", `${index + 1}. ${show.stageName} — ${show.title}`);
    link.href = `#/g/${show.genreId}/s/${encodeURIComponent(show.id)}`;
    ticker.append(link);
  });
}

function socialLinks(dj) {
  const row = el("div", "socials");
  const labels = {
    instagram: "INSTAGRAM",
    soundcloud: "SOUNDCLOUD",
    x: "X",
    mixcloud: "MIXCLOUD",
    twitch: "TWITCH",
    youtube: "YOUTUBE",
    website: "WEBSITE"
  };
  SOCIAL_KEYS.forEach((key) => {
    const href = dj.socials?.[key];
    if (!href || !href.startsWith("https://")) {
      return;
    }
    const link = el("a", "", labels[key]);
    link.href = href;
    link.target = "_blank";
    link.rel = "noreferrer";
    row.append(link);
  });
  return row;
}

function renderHero(state, route, show) {
  const dj = route.name === "dj"
    ? state.djs.find((item) => item.slug === route.slug) || null
    : djFor(state, show);
  const key = JSON.stringify({
    mode: route.name,
    slug: route.slug,
    show: show?.id || "",
    phase: show ? phase(show) : "",
    name: dj?.stageName || ""
  });
  if (key === heroKey) {
    return;
  }
  heroKey = key;
  const hero = document.querySelector("#hero");
  hero.replaceChildren();
  const photo = dj?.photoURL?.startsWith("https://") ? dj.photoURL : "/hero.png";
  const image = el("img", "hero-photo");
  image.src = photo;
  image.alt = "";
  hero.append(image);
  const copy = el("div", "hero-copy");
  if (!dj && route.name === "dj") {
    copy.append(el("h1", "hero-name", "NO DJ"));
    copy.append(el("p", "hero-when", "That profile is not on the station."));
    hero.append(copy);
    return;
  }
  const genre = genreById(show?.genreId || dj?.genres?.[0] || route.genreId);
  copy.append(el("p", "hero-kicker", genre ? `${genre.menu} CHANNEL` : "DJTV.LIVE"));
  copy.append(el("h1", "hero-name", dj?.stageName || show?.title || "DJTV.LIVE"));
  if (show) {
    copy.append(el("p", "hero-when", `${phase(show) === "live" ? "ON AIR" : formatWhen(show.startsAt)} · ${show.title}`));
  }
  if (route.name === "dj" && dj?.bio) {
    copy.append(el("p", "hero-bio", dj.bio));
    const links = socialLinks(dj);
    if (links.childNodes.length) {
      copy.append(links);
    }
  }
  if (dj) {
    const action = el(
      "a",
      "hero-button",
      route.name === "dj" ? "BACK TO CHANNEL" : "VIEW BIO & INFO PAGE"
    );
    action.href = route.name === "dj"
      ? `#/g/${dj.genres[0] || "drum-and-bass"}`
      : `#/dj/${encodeURIComponent(dj.slug)}`;
    copy.append(action);
  }
  hero.append(copy);
}

function renderPlayer(show) {
  const key = show
    ? `${show.id}:${show.platform}:${show.youtubeVideoId}:${show.twitchChannel}:${show.mixcloudFeed}`
    : "";
  const frame = document.querySelector("#player");
  const status = document.querySelector("#player-status");
  if (key !== playerKey) {
    playerKey = key;
    frame.replaceChildren();
    const src = show ? playerUrl(show) : "";
    if (src) {
      const iframe = el("iframe");
      iframe.src = src;
      iframe.title = show.title || "Streaming player";
      iframe.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
      iframe.allowFullscreen = true;
      frame.append(iframe);
    } else if (!show) {
      frame.append(el("p", "chat-help", "No show is on this channel yet."));
    } else {
      frame.append(el("p", "chat-help", "This show has no playable YouTube, Twitch, or Mixcloud source."));
    }
  }
  status.replaceChildren();
  if (!show) {
    status.append(el("span", "", "NO SHOW SELECTED"));
    return;
  }
  const current = phase(show);
  const pill = el("span", `air-pill${current === "live" ? " is-live" : ""}`, current === "live" ? "ON AIR" : current.toUpperCase());
  status.append(pill);
  status.append(el("span", "", `${show.stageName} · ${show.platform.toUpperCase()} · ${formatWhen(show.startsAt)}`));
}

function renderChatLog(messages) {
  const log = document.querySelector("#chat-log");
  if (!log) {
    return;
  }
  log.replaceChildren();
  if (!messages.length) {
    log.append(el("p", "chat-line", "No messages yet."));
    return;
  }
  messages.forEach((message) => {
    const line = el("p", "chat-line");
    line.append(el("strong", "", visibleChatName(message.displayName)));
    line.append(document.createTextNode(` ${message.text}`));
    log.append(line);
  });
  log.scrollTop = log.scrollHeight;
}

function renderChat(state, show) {
  const kind = chatKind(show);
  const title = document.querySelector("#chat-title");
  title.textContent = kind === "twitch" ? "TWITCH CHAT" : kind === "youtube" ? "YOUTUBE CHAT" : "STATION CHAT";
  const key = `${show?.id || ""}:${kind}`;
  const mount = document.querySelector("#chat");
  if (key !== chatKey) {
    chatKey = key;
    mount.replaceChildren();
    if (!show) {
      mount.append(el("p", "chat-help", "Pick a show to open chat."));
      return;
    }
    if (kind === "station") {
      mount.append(el("p", "chat-help", "Mixcloud has no embeddable chat. This room is the station chat for the show."));
      const log = el("div", "chat-log");
      log.id = "chat-log";
      const form = el("form", "chat-form");
      const name = el("input");
      name.name = "name";
      name.maxLength = 40;
      name.placeholder = "Your name";
      name.autocomplete = "nickname";
      applyChatName(name, state);
      const text = el("input");
      text.name = "text";
      text.maxLength = 400;
      text.placeholder = "Message";
      text.required = true;
      const button = el("button", "", "SEND");
      button.type = "submit";
      form.append(name, text, button);
      const error = el("p", "chat-error");
      error.hidden = true;
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        error.hidden = true;
        try {
          const current = getState();
          const user = accountUser();
          const spoken = user ? chatName(user, current.profile) : (name.value.trim() || "Listener");
          await postMessage(show.id, text.value, spoken);
          if (current.user) {
            name.value = spoken;
          }
          text.value = "";
        } catch (err) {
          error.hidden = false;
          error.textContent = explain(err);
        }
      });
      mount.append(log, form, error);
    } else {
      const src = chatUrl(show);
      const frame = el("div", "chat-frame");
      const iframe = el("iframe");
      iframe.src = src;
      iframe.title = title.textContent;
      frame.append(iframe);
      mount.append(frame);
      if (kind === "youtube") {
        mount.append(el("p", "chat-help", "YouTube live chat loads when that broadcast is live."));
      }
    }
  }
  if (kind === "station") {
    const name = mount.querySelector("input[name='name']");
    applyChatName(name, state);
    renderChatLog(state.messages);
  }
}

function applyChatName(name, state) {
  if (!name) {
    return;
  }
  const user = accountUser();
  if (!user) {
    if (name.readOnly) {
      name.readOnly = false;
      name.value = "";
      name.title = "";
    }
    return;
  }
  name.readOnly = true;
  name.value = chatName(user, state.profile);
  name.title = "Chat uses your profile username, or the first name on the account.";
}

function renderLineup(state, route, shows, current) {
  const lineup = document.querySelector("#lineup");
  lineup.replaceChildren();
  if (!shows.length) {
    lineup.append(el("p", "lineup-empty", "No shows in this lineup."));
    return;
  }
  shows.forEach((show) => {
    const row = el("div", `lineup-row${current?.id === show.id ? " is-selected" : ""}`);
    row.append(el("span", "when", formatWhen(show.startsAt)));
    const dj = djFor(state, show);
    const link = el("a", "dj-link", show.stageName);
    link.href = dj ? `#/dj/${encodeURIComponent(dj.slug)}` : "#/g/all";
    row.append(link);
    const title = el("button", "show-title", show.title);
    title.type = "button";
    title.addEventListener("click", () => {
      location.hash = showHref(route.name === "dj" ? route : { ...route, name: "genre", genreId: route.genreId || show.genreId }, show);
    });
    row.append(title);
    const currentPhase = phase(show);
    row.append(el("span", `badge${currentPhase === "live" ? " is-live" : ""}`, currentPhase.toUpperCase()));
    row.append(el("span", "platform-tag", show.platform.toUpperCase()));
    lineup.append(row);
  });
}

function field(labelText, control) {
  const label = el("label", "", labelText);
  label.append(control);
  return label;
}

function renderStaticPage(name) {
  const page = document.querySelector("#page");
  const copy = PAGES[name];
  page.replaceChildren();
  page.append(el("h2", "panel-bar", copy.title));
  const body = el("div", "page-copy");
  copy.paragraphs.forEach((paragraph) => body.append(el("p", "", paragraph)));
  page.append(body);
}

function renderAuth(state) {
  const page = document.querySelector("#page");
  page.replaceChildren();
  page.append(el("h2", "panel-bar", state.user ? "DJ ACCOUNT" : "DJ SIGN IN"));
  const form = el("form", "form-grid");
  if (state.user) {
    form.append(el("p", "", `Signed in as ${state.user.email || "this account"}.`));
    const profile = el("a", "primary-button", "PROFILE");
    profile.href = "#/profile";
    const schedule = el("a", "ghost-button", "SCHEDULE");
    schedule.href = "#/schedule";
    const out = el("button", "ghost-button", "SIGN OUT");
    out.type = "button";
    out.addEventListener("click", () => signOut().catch((error) => {
      const note = el("p", "form-error", explain(error));
      form.append(note);
    }));
    const actions = el("div", "form-actions");
    actions.append(profile, schedule, out);
    if (isSiteAdmin(state.user)) {
      const admin = el("a", "ghost-button", "ADMIN");
      admin.href = "#/admin";
      actions.append(admin);
    }
    form.append(actions);
    page.append(form);
    return;
  }
  let mode = "signup";
  const email = el("input");
  email.type = "email";
  email.required = true;
  email.autocomplete = "email";
  const password = el("input");
  password.type = "password";
  password.required = true;
  password.minLength = 6;
  password.autocomplete = "current-password";
  const stage = el("input");
  stage.type = "text";
  stage.minLength = 2;
  stage.maxLength = 40;
  stage.required = true;
  const stageField = field("Stage name", stage);
  const error = el("p", "form-error");
  error.hidden = true;
  const submit = el("button", "primary-button", "CREATE ACCOUNT");
  submit.type = "submit";
  const toggle = el("button", "text-button", "I ALREADY HAVE AN ACCOUNT");
  toggle.type = "button";
  const google = el("button", "ghost-button", "CONTINUE WITH GOOGLE");
  google.type = "button";
  toggle.addEventListener("click", () => {
    mode = mode === "signup" ? "signin" : "signup";
    const signingUp = mode === "signup";
    stageField.hidden = !signingUp;
    stage.required = signingUp;
    submit.textContent = signingUp ? "CREATE ACCOUNT" : "SIGN IN";
    toggle.textContent = signingUp ? "I ALREADY HAVE AN ACCOUNT" : "CREATE AN ACCOUNT";
    password.autocomplete = signingUp ? "new-password" : "current-password";
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    try {
      if (mode === "signup") {
        await signUp(email.value, password.value, stage.value);
      } else {
        await signIn(email.value, password.value);
      }
      location.hash = "#/profile";
    } catch (err) {
      error.hidden = false;
      error.textContent = explain(err);
    }
  });
  google.addEventListener("click", async () => {
    error.hidden = true;
    try {
      await signInWithGoogle();
      location.hash = "#/profile";
    } catch (err) {
      error.hidden = false;
      error.textContent = explain(err);
    }
  });
  const actions = el("div", "form-actions");
  actions.append(submit, toggle, google);
  form.append(
    field("Email", email),
    field("Password", password),
    stageField,
    error,
    actions
  );
  page.append(form);
}

function inputControl(type, value) {
  const input = el("input");
  input.type = type;
  input.value = value || "";
  return input;
}

function signOutControl() {
  const out = el("button", "text-button", "SIGN OUT");
  out.type = "button";
  return out;
}

function wireSignOut(button, error) {
  button.addEventListener("click", () => {
    signOut().then(() => {
      location.hash = "#/auth";
    }).catch((err) => {
      error.hidden = false;
      error.textContent = explain(err);
    });
  });
}

function profileInputFrom(fields) {
  const genres = [...fields.checks.querySelectorAll("input:checked")].map((box) => box.value);
  const socials = emptySocials();
  SOCIAL_KEYS.forEach((key) => {
    socials[key] = fields.socialInputs[key].value.trim();
  });
  return {
    stageName: fields.stage.value,
    username: fields.username.value,
    hometown: fields.hometown.value,
    bio: fields.bio.value,
    genres,
    socials,
    photoURL: fields.photo.value.trim()
  };
}

function validateProfile(input) {
  if (input.stageName.trim().length < 2 || input.stageName.trim().length > 40) {
    throw new Error("Stage name needs 2 to 40 characters.");
  }
  const username = input.username.trim();
  if (username && (username.length < 2 || username.length > 24 || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(username) || username.includes("@"))) {
    throw new Error("Username needs 2 to 24 characters, without an email address.");
  }
  if (input.bio.length > 600) {
    throw new Error("Keep the bio under 600 characters.");
  }
  if (input.genres.length > 6) {
    throw new Error("Pick up to 6 genres.");
  }
  SOCIAL_KEYS.forEach((key) => {
    const value = input.socials[key];
    if (value && (!value.startsWith("https://") || value.length > 200)) {
      throw new Error("Social links have to be https addresses under 200 characters.");
    }
  });
  if (input.photoURL && (!input.photoURL.startsWith("https://") || input.photoURL.length > 400)) {
    throw new Error("The photo URL has to start with https://.");
  }
}

function renderProfile(state) {
  const page = document.querySelector("#page");
  page.replaceChildren();
  page.append(el("h2", "panel-bar", "PROFILE"));
  const form = el("form", "form-grid");
  form.addEventListener("submit", (event) => event.preventDefault());
  if (!state.user) {
    form.append(el("p", "", "Sign in to edit your DJ profile."));
    const link = el("a", "primary-button", "DJ SIGN IN");
    link.href = "#/auth";
    form.append(link);
    page.append(form);
    return;
  }
  const profile = state.profile;
  const stage = inputControl("text", profile?.stageName || state.user.displayName || "");
  stage.name = "stage";
  stage.maxLength = 40;
  stage.required = true;
  const username = inputControl("text", profile?.username || "");
  username.name = "username";
  username.maxLength = 24;
  username.autocomplete = "username";
  username.placeholder = "Chat name";
  const hometown = inputControl("text", profile?.hometown || "");
  hometown.maxLength = 40;
  const bio = el("textarea");
  bio.maxLength = 600;
  bio.rows = 3;
  bio.value = profile?.bio || "";
  const checks = el("div", "checks");
  GENRES.forEach((genre) => {
    const box = el("input");
    box.type = "checkbox";
    box.value = genre.id;
    box.checked = Boolean(profile?.genres?.includes(genre.id));
    const label = el("label", "", genre.label);
    label.prepend(box);
    checks.append(label);
  });
  const socialInputs = {};
  SOCIAL_KEYS.forEach((key) => {
    const input = inputControl("url", profile?.socials?.[key] || "");
    input.placeholder = "https://";
    socialInputs[key] = input;
  });
  const photo = inputControl("url", profile?.photoURL || "");
  photo.placeholder = "https://";
  const error = el("p", "form-error");
  error.hidden = true;
  const notice = el("p", "news-note");
  const save = el("button", "primary-button", "SAVE PROFILE");
  save.type = "button";
  const schedule = el("a", "ghost-button", "SCHEDULE");
  schedule.href = "#/schedule";
  const out = signOutControl();
  const fields = { stage, username, hometown, bio, checks, socialInputs, photo };
  save.addEventListener("click", async () => {
    error.hidden = true;
    notice.textContent = "";
    try {
      const input = profileInputFrom(fields);
      validateProfile(input);
      await saveProfile(input);
      notice.textContent = "Profile saved.";
    } catch (err) {
      error.hidden = false;
      error.textContent = explain(err);
    }
  });
  wireSignOut(out, error);
  const actions = el("div", "form-actions");
  actions.append(save, schedule, out);
  if (state.user.email.toLowerCase() === ADMIN_EMAIL && !state.user.emailVerified) {
    form.append(el("p", "", "Sign in with Google for this Gmail address to open the station desk. The desk stays hidden until that sign-in is verified."));
  }
  form.append(
    field("Stage name", stage),
    field("Username", username),
    el("p", "", "Station chat uses the username. Leave it blank to use the first name on the account. Google does not lock this."),
    field("Hometown", hometown),
    field("Bio", bio),
    field("Genres", checks),
    field("Photo URL", photo)
  );
  SOCIAL_KEYS.forEach((key) => form.append(field(key, socialInputs[key])));
  form.append(error, notice, actions);
  page.append(form);
}

function toDatetimeLocal(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sourceValue(show) {
  if (!show) {
    return "";
  }
  if (show.platform === "twitch") {
    return show.twitchChannel || "";
  }
  if (show.platform === "mixcloud") {
    return show.mixcloudFeed || "";
  }
  return show.youtubeVideoId || "";
}

function renderSchedule(state) {
  const page = document.querySelector("#page");
  page.replaceChildren();
  page.append(el("h2", "panel-bar", "SCHEDULE"));
  const form = el("form", "form-grid");
  form.addEventListener("submit", (event) => event.preventDefault());
  if (!state.user) {
    form.append(el("p", "", "Sign in to manage your shows."));
    const link = el("a", "primary-button", "DJ SIGN IN");
    link.href = "#/auth";
    form.append(link);
    page.append(form);
    return;
  }
  const editing = el("input");
  editing.type = "hidden";
  editing.name = "editing";
  const title = inputControl("text", "");
  title.maxLength = 120;
  title.required = true;
  const showGenre = el("select");
  GENRES.forEach((genre) => {
    const option = el("option", "", genre.label);
    option.value = genre.id;
    showGenre.append(option);
  });
  const start = inputControl("datetime-local", "");
  const end = inputControl("datetime-local", "");
  const platform = el("select");
  ["youtube", "twitch", "mixcloud"].forEach((name) => {
    const option = el("option", "", name.toUpperCase());
    option.value = name;
    platform.append(option);
  });
  const source = inputControl("text", "");
  const hint = el("p", "", "YouTube video ID or URL.");
  const hints = {
    youtube: "YouTube video ID or URL.",
    twitch: "Twitch channel name or URL.",
    mixcloud: "Mixcloud path, like /artist/mix-name/."
  };
  platform.addEventListener("change", () => {
    hint.textContent = hints[platform.value];
  });
  const description = el("textarea");
  description.maxLength = 500;
  description.rows = 2;
  const status = el("select");
  ["scheduled", "live", "ended"].forEach((name) => {
    const option = el("option", "", name.toUpperCase());
    option.value = name;
    status.append(option);
  });
  const error = el("p", "form-error");
  error.hidden = true;
  const notice = el("p", "news-note");
  const heading = el("h3", "", "POST A SHOW");
  const post = el("button", "primary-button", "POST SHOW");
  post.type = "button";
  const clear = el("button", "ghost-button", "NEW SHOW");
  clear.type = "button";
  const profileLink = el("a", "ghost-button", "PROFILE");
  profileLink.href = "#/profile";
  const out = signOutControl();

  function resetForm() {
    editing.value = "";
    title.value = "";
    source.value = "";
    description.value = "";
    start.value = "";
    end.value = "";
    status.value = "scheduled";
    platform.value = "youtube";
    hint.textContent = hints.youtube;
    heading.textContent = "POST A SHOW";
    post.textContent = "POST SHOW";
  }

  function fillForm(show) {
    editing.value = show.id;
    title.value = show.title || "";
    showGenre.value = show.genreId;
    start.value = toDatetimeLocal(show.startsAt);
    end.value = toDatetimeLocal(show.endsAt);
    platform.value = show.platform || "youtube";
    source.value = sourceValue(show);
    description.value = show.description || "";
    status.value = show.status || "scheduled";
    hint.textContent = hints[platform.value] || hints.youtube;
    heading.textContent = "EDIT SHOW";
    post.textContent = "SAVE SHOW";
    form.scrollIntoView({ block: "start" });
  }

  clear.addEventListener("click", () => {
    error.hidden = true;
    notice.textContent = "";
    resetForm();
  });
  post.addEventListener("click", async () => {
    error.hidden = true;
    notice.textContent = "";
    try {
      const profile = getState().profile;
      const stageName = profile?.stageName || "";
      if (!profile || stageName.trim().length < 2) {
        throw new Error("Save your profile before posting a show.");
      }
      if (!profile.genres?.includes(showGenre.value)) {
        throw new Error("Add that genre on your profile before posting the show.");
      }
      const sourceInfo = sourceFields(platform.value, source.value);
      const startsAt = new Date(start.value);
      const endsAt = new Date(end.value);
      if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
        throw new Error("Set a start and end.");
      }
      if (endsAt <= startsAt || endsAt - startsAt >= 24 * 60 * 60 * 1000) {
        throw new Error("End the show after it starts, and keep it under 24 hours.");
      }
      if (title.value.trim().length < 2) {
        throw new Error("Give the show a title.");
      }
      const input = {
        stageName: stageName.trim(),
        genreId: showGenre.value,
        title: title.value,
        description: description.value,
        startsAt,
        endsAt,
        status: status.value,
        ...sourceInfo
      };
      if (editing.value) {
        await updateShow(editing.value, input);
        notice.textContent = "Show saved.";
      } else {
        if (input.status === "ended") {
          throw new Error("Post the show as scheduled or live. Mark it ended after it is on the schedule.");
        }
        await postShow(input);
        notice.textContent = "Show posted.";
        resetForm();
      }
    } catch (err) {
      error.hidden = false;
      error.textContent = explain(err);
    }
  });
  wireSignOut(out, error);
  const actions = el("div", "form-actions");
  actions.append(post, clear, profileLink, out);
  form.append(
    editing,
    heading,
    field("Title", title),
    field("Genre", showGenre),
    field("Starts (Mountain Time on this machine)", start),
    field("Ends", end),
    field("Platform", platform),
    field("Channel or video", source),
    hint,
    field("Description", description),
    field("Status", status),
    error,
    notice,
    actions
  );
  const mine = el("div", "desk-block");
  mine.id = "schedule-shows";
  page.append(form, mine);
  renderScheduleShows(getState(), fillForm);
}

function renderScheduleShows(state, fillForm) {
  const mine = document.querySelector("#schedule-shows");
  if (!mine || !state.user) {
    return;
  }
  const edit = fillForm || mine._fillForm;
  if (fillForm) {
    mine._fillForm = fillForm;
  }
  mine.replaceChildren();
  mine.append(el("h3", "", "YOUR SHOWS"));
  const shows = state.shows
    .filter((show) => show.djId === state.user.uid)
    .slice()
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  if (!shows.length) {
    mine.append(el("p", "lineup-empty", "No shows posted from this account yet."));
    return;
  }
  shows.forEach((show) => {
    const row = el("div", "desk-row");
    const genre = genreById(show.genreId);
    row.append(el("span", "", `${formatWhen(show.startsAt)} · ${phase(show).toUpperCase()}`));
    row.append(el("span", "", `${show.title}${genre ? ` · ${genre.label}` : ""}`));
    const actions = el("div", "desk-actions");
    const editButton = el("button", "ghost-button", "EDIT");
    editButton.type = "button";
    editButton.addEventListener("click", () => {
      if (edit) {
        edit(show);
      }
    });
    const remove = el("button", "text-button", "REMOVE");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove “${show.title}” from your schedule?`)) {
        return;
      }
      const error = document.querySelector("#page .form-error");
      const notice = document.querySelector("#page .news-note");
      if (error) {
        error.hidden = true;
      }
      if (notice) {
        notice.textContent = "";
      }
      try {
        await deleteShow(show.id);
        if (notice) {
          notice.textContent = "Show removed.";
        }
        const editing = document.querySelector("#page input[name='editing']");
        if (editing && editing.value === show.id) {
          editing.value = "";
        }
      } catch (err) {
        if (error) {
          error.hidden = false;
          error.textContent = explain(err);
        }
      }
    });
    actions.append(editButton, remove);
    row.append(actions);
    mine.append(row);
  });
}

function renderAdmin(state) {
  const page = document.querySelector("#page");
  page.replaceChildren();
  page.append(el("h2", "panel-bar", "ADMIN"));
  const body = el("div", "page-copy");
  body.append(el("p", "", "Station desk. Remove a show here when it should leave the lineup."));
  if (state.source !== "cloud") {
    body.append(el("p", "", "The public page is still on the opening lineup. Removal starts once shows are in Firestore."));
  }
  body.append(el("h3", "", "DJS"));
  if (!state.djs.length) {
    body.append(el("p", "", "No DJ profiles yet."));
  }
  state.djs.forEach((dj) => {
    const row = el("div", "desk-row");
    const link = el("a", "", dj.stageName || "DJ");
    link.href = dj.slug ? `#/dj/${encodeURIComponent(dj.slug)}` : "#/g/all";
    row.append(link);
    const names = (dj.genres || []).map((id) => genreById(id)?.label || id).join(", ");
    row.append(el("span", "", names || "No genres"));
    body.append(row);
  });
  body.append(el("h3", "", "SHOWS"));
  if (!state.shows.length) {
    body.append(el("p", "", "No shows yet."));
  }
  state.shows.forEach((show) => {
    const row = el("div", "desk-row");
    const genre = genreById(show.genreId);
    row.append(el("span", "", formatWhen(show.startsAt)));
    row.append(el("span", "", `${show.stageName} · ${show.title}${genre ? ` · ${genre.label}` : ""}`));
    row.append(el("span", "", phase(show).toUpperCase()));
    if (state.source === "cloud" && !String(show.id).startsWith("seed-")) {
      const remove = el("button", "text-button", "REMOVE");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm(`Remove “${show.title}” from the lineup?`)) {
          return;
        }
        const note = el("p", "form-error");
        try {
          await deleteShow(show.id);
        } catch (err) {
          note.textContent = explain(err);
          row.append(note);
        }
      });
      row.append(remove);
    }
    body.append(row);
  });
  const out = signOutControl();
  const error = el("p", "form-error");
  error.hidden = true;
  wireSignOut(out, error);
  body.append(error, out);
  page.append(body);
}

function renderPage(state, route) {
  const page = document.querySelector("#page");
  const broadcast = document.querySelector("#broadcast");
  if (route.name === "genre" || route.name === "dj") {
    page.hidden = true;
    broadcast.hidden = false;
    pageKey = "";
    return;
  }
  broadcast.hidden = true;
  page.hidden = false;
  if (route.name === "profile") {
    const uid = state.user?.uid || "out";
    const stageInput = page.querySelector("input[name='stage']");
    if (pageKey !== `profile:${uid}` || (state.profile && stageInput && !stageInput.value)) {
      pageKey = `profile:${uid}`;
      renderProfile(state);
      return;
    }
    const usernameInput = page.querySelector("input[name='username']");
    if (usernameInput && state.profile && usernameInput.dataset.synced !== "yes" && document.activeElement !== usernameInput) {
      usernameInput.value = state.profile.username || "";
      usernameInput.dataset.synced = "yes";
    }
    const user = accountUser();
    if (stageInput && !stageInput.value && !state.profile && user?.displayName && document.activeElement !== stageInput) {
      stageInput.value = user.displayName;
    }
    return;
  }
  if (route.name === "schedule") {
    const uid = state.user?.uid || "out";
    if (pageKey !== `schedule:${uid}`) {
      pageKey = `schedule:${uid}`;
      renderSchedule(state);
      return;
    }
    renderScheduleShows(state);
    return;
  }
  if (route.name === "admin") {
    pageKey = `admin:${state.user?.uid || "out"}`;
    renderAdmin(state);
    return;
  }
  const key = `${route.name}:${state.user?.uid || "out"}`;
  if (key === pageKey) {
    return;
  }
  pageKey = key;
  if (route.name === "auth") {
    renderAuth(state);
    return;
  }
  renderStaticPage(route.name);
}
function render() {
  const state = getState();
  const route = parseRoute();
  renderAccount(state);
  renderNote(state);
  renderGenres(route);
  renderTicker(state);
  renderPage(state, route);
  if (route.name !== "genre" && route.name !== "dj") {
    return;
  }
  const shows = visibleShows(state, route);
  const show = selectedShow(state, route, shows);
  if (show) {
    watchMessages(show.id);
  }
  renderHero(state, route, show);
  renderPlayer(show);
  renderChat(getState(), show);
  renderLineup(state, route, shows, show);
}

function boot() {
  const today = document.querySelector("#today");
  const label = formatMastDate();
  today.textContent = label;
  today.dateTime = new Date().toISOString();
  if (!location.hash) {
    location.replace("#/g/drum-and-bass");
  }
  if (location.hash === "#/studio" || location.hash === "#/studio/") {
    location.replace("#/profile");
  }
  document.querySelector("#search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    searchQuery = document.querySelector("#search").value.trim().toLowerCase();
    render();
    document.querySelector("#lineup-panel").scrollIntoView({ block: "start" });
  });
  document.querySelector("#jump-live").addEventListener("click", () => {
    const route = parseRoute();
    const shows = visibleShows(getState(), route);
    const live = shows.find((show) => phase(show) === "live") || shows[0];
    if (!live) {
      return;
    }
    location.hash = showHref(route, live);
    document.querySelector("#player").scrollIntoView({ block: "center" });
  });
  document.querySelector("#jump-schedule").addEventListener("click", () => {
    document.querySelector("#lineup-panel").scrollIntoView({ block: "start" });
  });
  document.querySelector("#jump-djs").addEventListener("click", () => {
    document.querySelector("#lineup-panel").scrollIntoView({ block: "start" });
  });
  document.querySelector("#news-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const note = document.querySelector("#news-note");
    try {
      await joinNewsletter();
      note.textContent = "You're on the list.";
    } catch (error) {
      note.textContent = explain(error);
    }
  });
  window.addEventListener("hashchange", () => {
    heroKey = "";
    playerKey = "";
    chatKey = "";
    render();
  });
  subscribe(() => render());
  start();
  startAnalytics();
  render();
}

boot();
