// Add a genre here and in the isGenre() list in firestore.rules.
export const GENRES = [
  { id: "drum-and-bass", label: "Drum & Bass", menu: "DRUM & BASS" },
  { id: "dubstep", label: "Dubstep", menu: "DUBSTEP" },
  { id: "house", label: "House", menu: "HOUSE" },
  { id: "techno", label: "Techno", menu: "TECHNO" },
  { id: "trap", label: "Trap", menu: "TRAP" },
  { id: "bass-club", label: "Bass / Club", menu: "BASS / CLUB" }
];

export function genreById(id) {
  return GENRES.find((genre) => genre.id === id) || null;
}

export function slugify(value) {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug.length >= 2 ? slug : "dj";
}

export function emptySocials() {
  return {
    instagram: "",
    soundcloud: "",
    x: "",
    mixcloud: "",
    twitch: "",
    youtube: "",
    website: ""
  };
}
