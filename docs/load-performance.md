# Load performance fixes (Dec 2026)

Every reload, on the home page and inside the dashboard, took 20–40 seconds. After these changes a production build renders in about 0.55 s (headless Chrome, local server, cache disabled).

## Root cause: a blocked analytics script

`index.html` loaded the Umami analytics script from `stats.ayush-sharma.in` with `defer`. Deferred scripts run in document order, and the app's module script came after it, so the app could not start until that file finished loading. The analytics server currently answers with a Cloudflare 522 error after about 20 seconds, which added roughly 20 seconds to every page load.

Fix: the analytics tag was removed, because the stats were not being used. If a third-party script is ever added to `index.html` again, make it `async`, never `defer`.

## Smaller payload

| What | Before | After |
|---|---|---|
| JavaScript before first render (gzip) | 405 KB, one file | ~175 KB (react, firebase-auth, motion, app) plus the opened page |
| Total download, home page | ~1.76 MB | ~0.57 MB |
| Total download, login page | ~1.72 MB | ~0.24 MB |

- **Route splitting** (`src/App.jsx`): every page is a `React.lazy` chunk. The `pageLoaders` map also starts downloading the opened page at startup, in parallel with sign-in. `lazyPage` reloads once if a chunk is missing after a deploy.
- **Vendor chunks** (`vite.config.js`): react, firebase-auth and framer-motion get separate long-cached files.
- **Lazy Firestore** (`src/firebase.js`): `loadFirestore()` downloads Firestore (74 KB gzip) on first data access. Signed-out visitors never download it. Do not import `firebase/firestore` statically anywhere.
- **Auth** (`src/firebase.js`): `initializeAuth` with the same persistence as `getAuth()`, without the unused popup/redirect code. Import `auth` from `src/firebase.js` instead of calling `getAuth()`, which pulls that code back in.
- **Compression** (`src/server/app.js`): the `compression` middleware serves Brotli/gzip. `/assets` keeps one-year immutable caching.

## No more blocking chain at startup

Before, nothing rendered until three requests had finished one after another: the Firebase sign-in check, then the résumé read, then the template-settings read. The settings result was never used: an effect wrote `{}` to localStorage before the read returned.

- `AuthProvider` shows `PageLoader` while the sign-in check runs instead of a blank page. `index.html` shows the same spinner before any JavaScript runs.
- `ResumeDataProvider` uses `useAuth()`, never blocks rendering and exposes `loading`. Its state is keyed by uid, so any account change (including sign-out) starts from an empty résumé. `DashboardLayout` shows the loader in the content area until the résumé is ready. Navbar and sidebar appear right away.
- `CombinedTemplateProvider` reads cloud classic settings in the background, only when the browser had none saved. The result only fills empty settings and never overwrites an edit.

## Account safety with lazy Firestore

Each function in `src/db/database.js` reads the signed-in user **before** waiting for Firestore. `firestoreFor(user)` then refuses to continue if a different account signed in during the download, so data is never written to or read from the wrong account. This was verified with a test that delays the download and switches accounts mid-call: no writes, every call rejected.

## CDN assets (Cloudinary)

Images now use `f_auto,q_auto` and a width that fits how they are displayed:

| Image | Before | After |
|---|---|---|
| Logo (navbar, footer) | 120 KB PNG | ~1 KB |
| Home hero | 575 KB | ~158 KB |
| Template previews (carousel, Templates page) | 700–840 KB each | ~160 KB each |
| Testimonial avatars | up to 348 KB | ~3 KB |

The Templates page used the large JPGs from `/public`. It now uses the same Cloudinary images.

The "How ResuMate Works" section autoplayed 5 videos with `preload="auto"` (about 4 MB as soon as the page opened). `LazyVideo` in `src/Components/Home/Steps.jsx` shows a Cloudinary poster frame, and each video downloads and plays only while it is on screen.

## Fonts

Three render-blocking Google Fonts stylesheets became one non-blocking link (`media="print"` + `onload`). Unused families (Ancizar Sans, Cal Sans, Cascadia Mono, Lilita One) were dropped. Raleway (app font) and the résumé template fonts remain.

## Not changed (possible follow-ups)

- `react-icons/fa` puts every Font Awesome icon used anywhere into the entry chunk (~15 KB gzip).
- A failed résumé read still looks the same as "no résumé yet" (behaviour unchanged from before).
- `/public` still holds about 13 MB of unused images and videos. They don't affect load time, only the Docker image size.
