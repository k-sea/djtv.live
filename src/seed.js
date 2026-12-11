import { emptySocials } from "./genres.js";

const hour = 60 * 60 * 1000;
const now = Date.now();

function span(startHours, durationHours) {
  return {
    startsAt: new Date(now + startHours * hour).toISOString(),
    endsAt: new Date(now + (startHours + durationHours) * hour).toISOString(),
    status: "scheduled"
  };
}

function dj(partial) {
  return {
    hometown: "",
    photoURL: "",
    socials: emptySocials(),
    ...partial,
    socials: { ...emptySocials(), ...(partial.socials || {}) }
  };
}

export const seedDjs = [
  dj({
    id: "seed-nova",
    slug: "nova-kade",
    stageName: "Nova Kade",
    hometown: "Denver",
    genres: ["drum-and-bass"],
    bio: "Drum & Bass resident. This slot plays the public YouTube mix posted on the show.",
    socials: {
      youtube: "https://www.youtube.com/watch?v=81ewdeBpnjo",
      soundcloud: "https://soundcloud.com"
    }
  }),
  dj({
    id: "seed-ivo",
    slug: "ivo-pike",
    stageName: "Ivo Pike",
    hometown: "London",
    genres: ["dubstep"],
    bio: "Dubstep channel. The player follows the Twitch channel posted for this show.",
    socials: {
      twitch: "https://www.twitch.tv/monstercat",
      x: "https://x.com"
    }
  }),
  dj({
    id: "seed-nia",
    slug: "nia-sol",
    stageName: "Nia Sol",
    hometown: "Los Angeles",
    genres: ["house"],
    bio: "House resident. Mixcloud has no embeddable chat, so the station chat sits beside the player.",
    socials: {
      mixcloud: "https://www.mixcloud.com/4TheMusicClub/house-mix-central-on-4themusic-deep-vocal-house-mix-vol-1/",
      instagram: "https://www.instagram.com"
    }
  }),
  dj({
    id: "seed-maren",
    slug: "maren-holt",
    stageName: "Maren Holt",
    hometown: "Berlin",
    genres: ["techno"],
    bio: "Techno channel, tuned to the public YouTube broadcast posted for the slot.",
    socials: {
      youtube: "https://www.youtube.com/watch?v=4xDzrJKXOOY"
    }
  }),
  dj({
    id: "seed-cass",
    slug: "cass-rourke",
    stageName: "Cass Rourke",
    hometown: "Atlanta",
    genres: ["trap"],
    bio: "Trap resident. The next show is a public Mixcloud mix, with station chat.",
    socials: {
      mixcloud: "https://www.mixcloud.com/Axecellent/trap-mix-vol-1/"
    }
  })
];

export const seedShows = [
  {
    id: "seed-dnb-live",
    djId: "seed-nova",
    stageName: "Nova Kade",
    genreId: "drum-and-bass",
    title: "Copyright Free Liquid Drum & Bass Mix",
    description: "Public YouTube mix scheduled on the Drum & Bass channel.",
    platform: "youtube",
    youtubeVideoId: "81ewdeBpnjo",
    twitchChannel: "",
    mixcloudFeed: "",
    ...span(-1, 3)
  },
  {
    id: "seed-dnb-next",
    djId: "seed-nova",
    stageName: "Nova Kade",
    genreId: "drum-and-bass",
    title: "Mortus by Draeko",
    description: "Follow-up YouTube mix.",
    platform: "youtube",
    youtubeVideoId: "8ACMCJkX9XU",
    twitchChannel: "",
    mixcloudFeed: "",
    ...span(20, 2)
  },
  {
    id: "seed-dub-live",
    djId: "seed-ivo",
    stageName: "Ivo Pike",
    genreId: "dubstep",
    title: "Monstercat channel",
    description: "Public Twitch channel scheduled on the Dubstep channel.",
    platform: "twitch",
    youtubeVideoId: "",
    twitchChannel: "monstercat",
    mixcloudFeed: "",
    ...span(-2, 6)
  },
  {
    id: "seed-house-live",
    djId: "seed-nia",
    stageName: "Nia Sol",
    genreId: "house",
    title: "House Mix Central — Deep Vocal House Vol 1",
    description: "Public Mixcloud mix. Chat is the station room.",
    platform: "mixcloud",
    youtubeVideoId: "",
    twitchChannel: "",
    mixcloudFeed: "/4TheMusicClub/house-mix-central-on-4themusic-deep-vocal-house-mix-vol-1/",
    ...span(-0.5, 2)
  },
  {
    id: "seed-techno-live",
    djId: "seed-maren",
    stageName: "Maren Holt",
    genreId: "techno",
    title: "Synthwave radio — beats to chill/game to",
    description: "Public YouTube broadcast on the Techno channel.",
    platform: "youtube",
    youtubeVideoId: "4xDzrJKXOOY",
    twitchChannel: "",
    mixcloudFeed: "",
    ...span(-1, 4)
  },
  {
    id: "seed-trap-next",
    djId: "seed-cass",
    stageName: "Cass Rourke",
    genreId: "trap",
    title: "Trap Mix Vol 1",
    description: "Upcoming Mixcloud show.",
    platform: "mixcloud",
    youtubeVideoId: "",
    twitchChannel: "",
    mixcloudFeed: "/Axecellent/trap-mix-vol-1/",
    ...span(3, 2)
  }
];
