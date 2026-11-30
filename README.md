# Charity Manager / إدارة الجمعية الخيرية

Vite + React + Tailwind CSS + Firebase (Auth + Firestore). Mobile-first, Arabic (default, RTL) and English.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## First-time setup

1. In the Firebase console: enable **Authentication → Email/Password** and create a **Firestore** database.
2. Deploy rules + indexes: `npm run deploy:firestore` (or `npm run deploy:indexes` / `npm run deploy:rules`).
3. Provide the Firebase web config through environment variables (never in code): copy `.env.example` to `.env` for local dev, and add the same `VITE_FIREBASE_*` variables in Vercel → Project → Settings → Environment Variables, then redeploy. Every device then connects automatically.
4. The first sign-in screen creates the **first admin** account. Only one bootstrap is allowed (enforced by rules).
5. The admin adds members on the **Users** page. Use **Settings → Copy setup link** to configure members' phones in one tap.

Optionally bake the config into the build with `.env` (see `.env.example`); a config saved on the device overrides it.

## Roles

| | Admin | Charity Member |
|---|---|---|
| Settings, Users (add / edit / activate / deactivate / reset password) | ✅ | ❌ |
| Add / edit persons and records | ✅ | ✅ |
| Delete persons and records | ✅ | ❌ |

Deactivated users are signed out immediately and blocked by the Firestore rules.

## Data model

- `users/{uid}`: name, nameLower, email, keywords[], role (`admin`|`member`), active
- `persons/{idNumber}`: idNumber, name, nameLower, keywords[], defaultCurrency (`USD`|`ILS`|`JOD`), phone, notes
- `records/{auto}`: personId, personName, amount, currency, date, notes, createdBy, createdByName
- `meta/setup`: marks that the first admin exists

## Search, filtering and pagination

Every list uses Firestore cursor pagination (`startAfter` + `limit`), a total count (`getCountFromServer`) and page sizes of 10/20/50.
Name search uses a `keywords` array (prefixes of the full name and of each word) with `array-contains`, so "ali" finds "Mohammad Ali".
All filter combinations are backed by composite indexes in `firestore.indexes.json`.
