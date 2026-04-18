import { auth, db } from './firebase.js';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    doc,
    setDoc,
    getDoc
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const showError = (message) => {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 5000);
};

if (window.location.pathname.includes('signup.html')) {
    const roleSelect = document.getElementById('role');
    const subjectGroup = document.getElementById('subjectGroup');

    roleSelect.addEventListener('change', (e) => {
        if (e.target.value === 'teacher') {
            subjectGroup.style.display = 'block';
            document.getElementById('subject').required = true;
        } else {
            subjectGroup.style.display = 'none';
            document.getElementById('subject').required = false;
        }
    });

    document.getElementById('signupForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const role = document.getElementById('role').value;
        const subject = document.getElementById('subject').value;

        if (role === 'teacher' && !subject) {
            showError('Please select a subject');
            return;
        }

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            const userData = {
                email: user.email,
                role: role
            };

            if (role === 'teacher') {
                userData.subject = subject;
            }

            await setDoc(doc(db, 'users', user.uid), userData);

            window.location.href = 'index.html';
        } catch (error) {
            console.error('Error signing up:', error);
            showError(error.message);
        }
    });
}

if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                const userData = userDoc.data();
                if (userData.role === 'student') {
                    window.location.href = 'student.html';
                } else if (userData.role === 'teacher') {
                    window.location.href = 'teacher.html';
                }
            }
        }
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            const userDoc = await getDoc(doc(db, 'users', user.uid));

            if (userDoc.exists()) {
                const userData = userDoc.data();
                if (userData.role === 'student') {
                    window.location.href = 'student.html';
                } else if (userData.role === 'teacher') {
                    window.location.href = 'teacher.html';
                }
            }
        } catch (error) {
            console.error('Error logging in:', error);
            showError('Invalid email or password');
        }
    });
}
