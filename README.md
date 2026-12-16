# Trimyard

A browser video editor: multi-track timeline, text, stickers, filters, effects, speed, fades, keyframes, SRT captions and mp4 export. Editing and export run in the browser, and projects are stored on the device. Optional accounts and sync use Firebase.

Status: early. Nothing is deployed yet and paid plans do not exist.

## Run it
```bash
npm install --legacy-peer-deps
npm run build
npm start
```
Open http://localhost:3000. With no environment variables the app is fully local.

## Deploying
The app deploys to Vercel from the `main` branch (Next.js, root directory left empty). Set the `NEXT_PUBLIC_FIREBASE_*` variables from `.env.example` in the project's environment variables; they are public web settings, not secrets. Add the deployed address under Firebase Authentication > Settings > Authorized domains.

## Optional cloud sync
Copy `.env.example` to `.env.local` and fill in your Firebase web settings. Rules to publish are in `firebase/`. Set `NEXT_PUBLIC_FIREBASE_MEDIA_SYNC=off` if Cloud Storage is not set up.

## Tests
```bash
npx playwright test --trace off
```

## Credits
Stickers are from [OpenMoji](https://openmoji.org), licensed CC BY-SA 4.0. Icons: Lucide. Font: Inter.
