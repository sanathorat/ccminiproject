import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: "AIzaSyBAU-hr4rSYa34cSlE7o2eyoOMMFqeozGU",
    authDomain: "cloud-assignment-system.firebaseapp.com",
    projectId: "cloud-assignment-system",
    storageBucket: "cloud-assignment-system.firebasestorage.app",
    messagingSenderId: "638858489722",
    appId: "1:638858489722:web:8fe58529f2083bb26730c3"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
