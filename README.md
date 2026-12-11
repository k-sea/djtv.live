# DJTV.LIVE

A live DJ station website. The channels are music genres. DJs sign in, post a show time, and point the player at YouTube, Twitch, or Mixcloud. Visitors browse the schedule, watch the player, and use the station chat.

The site is a static single page. It talks to Firebase directly from the browser. There is no server of its own.

- Live site: https://djtv.live
- Firebase project: `dvsdjtv-f5e0d`
- Hosting: Firebase Hosting, serving the built `dist` folder

## Stack

- [Vite](https://vite.dev) as the build tool and dev server
- Plain JavaScript modules and one CSS file. No UI framework
- Firebase Authentication: email and password, plus Google sign-in
- Cloud Firestore for DJ profiles, shows, chat, and newsletter sign-ups
- Firebase Analytics (started only when the browser supports it)
- Firebase Hosting for deploy

## Local setup

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173.

The dev server uses the real Firebase project `dvsdjtv-f5e0d`. The web config in `src/firebase.js` is a public key, so it is safe in this repository.

### Firebase emulators (optional)

Start the emulators in a second terminal:

```bash
firebase emulators:start --only auth,firestore
```

Then run the dev server with the emulators turned on:

```bash
VITE_USE_FIREBASE_EMULATORS=true npm run dev
```

The emulators are opt-in. If they are off, the site uses the real project.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on port 5173 |
| `npm run build` | Build the site into `dist` |
| `npm run preview` | Serve the built site on port 4173 |

## Deploy

Build the site, then deploy the hosting folder and the Firestore rules:

```bash
npm run build
firebase deploy
```

To deploy only the security rules:

```bash
firebase deploy --only firestore:rules
```

Hosting rewrites every path to `index.html`, because the app uses hash routes.

## Routes

The app uses hash routes, so every page works on a static host.

| Route | Page |
| --- | --- |
| `#/g/drum-and-bass` | Genre channel and home page |
| `#/g/all` | All channels |
| `#/g/<genre>/s/<showId>` | One show on a genre channel |
| `#/dj/<slug>/s/<showId>` | One show on a DJ page |
| `#/schedule` | Full schedule |
| `#/auth` | Sign in or sign up |
| `#/profile` | DJ profile editor (`#/studio` goes to the same page) |
| `#/admin` | Admin page, for the site admin only |
| `#/about`, `#/contact`, `#/advertise` | Text pages |

## Project layout

```
index.html            Page shell: masthead, menus, player frame, footer
vite.config.js        Dev and preview server settings (127.0.0.1)
firebase.json         Hosting, Firestore, and Auth settings
.firebaserc           Default Firebase project
firestore.rules       Security rules. The data model is written at the top
firestore.indexes.json
public/               Logo, hero image, sample ad images
src/main.js           Routing and all page rendering
src/store.js          Firebase calls and app state
src/firebase.js       Firebase setup and the emulator switch
src/genres.js         Genre list and helpers
src/embed.js          Player and chat embed URLs, source parsing
src/format.js         Date and time helpers (America/Denver)
src/chat-name.js      Chat display name rules
src/admin.js          Site admin check
src/seed.js           Sample DJs and shows for the preview
src/styles.css        All styles
```

## How the data works

Firestore holds five groups of data. The full field list and the rules for each field are at the top of `firestore.rules`.

| Collection | Who reads | Who writes |
| --- | --- | --- |
| `djs_public` | Everyone | The DJ, for their own document |
| `users_private` | The owner only | The owner. Holds the email |
| `shows` | Everyone | The DJ who posted the show |
| `shows/{showId}/messages` | Everyone | Signed-in users. Append only |
| `newsletterSignups` | No one | The owner, on create only |

A DJ profile lives in two documents: `users_private` keeps the email, and `djs_public` keeps the public page data. The document ID is the user's ID in both.

If Firestore returns an error or has no shows, the app shows the sample lineup from `src/seed.js` and sets a note on the page. Chat for a sample show is saved in the browser's local storage.

Twitch and YouTube shows use the chat of that platform. Mixcloud and sample shows use the station chat.

## Admin

The site admin email is set in two places. Keep them the same:

- `src/admin.js`: `ADMIN_EMAIL`, for the admin page in the app
- `firestore.rules`: `isAdmin()`, which also allows deleting any show

The admin account must have a verified email.

## Add a genre

1. Add an entry to `GENRES` in `src/genres.js`.
2. Add the same id to the `isGenre()` list in `firestore.rules`.
3. Deploy the rules.

The page shows a genre that only exists in one of the two files, but DJs cannot save a profile or a show for it.

## Notes

- The gray ad boxes are placeholders from the original template. They do not serve ads.
- All times show in Mountain Time (`America/Denver`).
- The rules are prototype rules. Review them before a wide launch.
