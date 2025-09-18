# Secure Password Manager (Demo)

This is a minimal demo of a client-side encrypted password manager using Web Crypto and Firebase Authentication + Firestore.

Features
- Client-side encryption using AES-GCM with keys derived via PBKDF2 from a master password.
- Uses Firebase Authentication (email/password) for user accounts.
- Encrypted entries stored in Firestore under `users/{uid}/entries`.

Important security notes
- The master password is never sent to the server. Only a salt is stored in Firestore for key derivation.
- Do not commit real Firebase credentials to public repositories.

Setup
1. Create a Firebase project and enable Email/Password Authentication and Firestore.
2. Add the Firebase Web SDK scripts to `index.html` (example below).
3. Copy your Firebase config into `firebase-config.js` replacing the placeholders.

Example Firebase scripts to include before `firebase-config.js` in `index.html` (CDN):

<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js"></script>
<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js"></script>
<script src="https://www.gstatic.com/firebasejs/8.10.1/firebase-firestore.js"></script>

Firestore security rules (starter)
---------------------------------
Allow read/write only to authenticated users and restrict access to their own documents:

rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /entries/{entryId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}

How to run (development)
1. Serve these files from a local static server (avoid opening via file://). For example, use VS Code Live Server or a simple `python -m http.server` in the folder.
2. Open the page in your browser, create an account and choose a master password. The app stores only a salt server-side; the master password is never uploaded.

Production checklist & recommendations
- Use HTTPS everywhere. Host on Firebase Hosting, Netlify, Vercel, or any static host with TLS.
- Configure a tight Content Security Policy (CSP) to restrict where scripts can load from; allow Firebase CDN or self-host SDKs.
- Review and tighten Firestore rules (example below). Only authenticated users should access their own data.
- Rotate project API keys if they were committed by mistake.
- Consider migrating to Firebase Web SDK v9 (modular) and a small build step (Vite) for better performance and tree-shaking.

Recommended Firestore rules (production-ready starter)
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /entries/{entryId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}

Security notes & hardening
- Move to Argon2 (WASM) for the KDF to better resist GPU cracking if you expect high-value secrets.
- Consider HSM or platform keystore integration for secret storage on mobile/browsers that support WebAuthn/credential management.
- Add optional 2FA (Firebase supports SMS or TOTP providers) for account login protection.
- Minimize third-party scripts. Self-host critical scripts when possible and pin subresource integrity (SRI) hashes.

Hosting example (Firebase Hosting)
1. Install Firebase tools and init hosting in this folder.
2. Deploy the static site. Ensure your `firebase-config.js` contains the correct config and not secrets you don't intend to publish.

What I implemented in this repo
- Client-side encryption (PBKDF2 + AES-GCM) in `crypto.js`.
- Responsive UI, password generator, copy/export features, and a cleaner layout.

Next steps I can implement
- Convert to Firebase v9 modular SDK + small build (Vite) for production bundle.
- Add Argon2 KDF (WASM) and an automated test for encrypt/decrypt.
- Add import flow, encrypted backup restore, and optional sync conflict handling.

