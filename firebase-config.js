// firebase-config.js
// Replace the config below with your Firebase project's config object.
// Do NOT commit real credentials to public repos. For local testing, it's fine.

const firebaseConfig = {
  apiKey: "AIzaSyCB8pKkOVGrDVCXHH2v-NF4r0_CxSRQWEA",
  authDomain: "the-redsea.firebaseapp.com",
  projectId: "the-redsea",
  storageBucket: "the-redsea.firebasestorage.app",
  messagingSenderId: "380503992422",
  appId: "1:380503992422:web:d9e523b2d1dae540e425a7"
};

// Initialize Firebase when included
if (typeof firebase !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
}
