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

## Optional cloud sync
Copy `.env.example` to `.env.local` and fill in your Firebase web settings. Rules to publish are in `firebase/`. Set `NEXT_PUBLIC_FIREBASE_MEDIA_SYNC=off` if Cloud Storage is not set up.

## Tests
```bash
npx playwright test --trace off
```

## Credits
Stickers are from [OpenMoji](https://openmoji.org), licensed CC BY-SA 4.0. Icons: Lucide. Font: Inter.
