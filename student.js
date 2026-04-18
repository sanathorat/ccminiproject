import { auth, db } from './firebase.js';
import {
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    collection,
    query,
    getDocs,
    addDoc,
    where,
    orderBy,
    doc,
    getDoc,
    updateDoc,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

let currentUser = null;
let currentSection = 'assignments';
let selectedAssignmentId = null;
let currentTest = null;
let testTimer = null;

onAuthStateChanged(auth, async (user) => {
    if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().role === 'student') {
            currentUser = user;
            document.getElementById('userEmail').textContent = user.email;
            loadAssignments();
            loadTests();
            loadNotes();
            loadNotifications();
            loadProgress();
            loadLeaderboard();
        } else {
            window.location.href = 'index.html';
        }
    } else {
        window.location.href = 'index.html';
    }
});

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const section = e.target.dataset.section;
        if (section) {
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));

            e.target.classList.add('active');
            document.getElementById(section).classList.add('active');
            currentSection = section;
        }
    });
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    await signOut(auth);
    window.location.href = 'index.html';
});

async function loadAssignments(filterSubject = '') {
    const assignmentsRef = collection(db, 'assignments');
    const q = query(assignmentsRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    const assignmentsList = document.getElementById('assignmentsList');
    assignmentsList.innerHTML = '';

    for (const assignmentDoc of snapshot.docs) {
        const assignment = assignmentDoc.data();

        if (filterSubject && assignment.subject !== filterSubject) {
            continue;
        }

        const submissionQuery = query(
            collection(db, 'submissions'),
            where('studentId', '==', currentUser.uid),
            where('assignmentId', '==', assignmentDoc.id)
        );
        const submissionSnapshot = await getDocs(submissionQuery);
        const submission = submissionSnapshot.empty ? null : submissionSnapshot.docs[0].data();

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${assignment.title}</h3>
            <p><strong>Subject:</strong> <span class="badge badge-subject">${assignment.subject}</span></p>
            <p><strong>Due Date:</strong> ${new Date(assignment.dueDate).toLocaleString()}</p>
            ${submission ? `
                <span class="badge badge-submitted">Submitted</span>
                ${submission.marks !== undefined ? `
                    <p><strong>Marks:</strong> ${submission.marks}/100</p>
                    <p><strong>Feedback:</strong> ${submission.feedback}</p>
                ` : '<span class="badge badge-pending">Pending Review</span>'}
            ` : `
                <button class="btn btn-primary submit-btn" data-id="${assignmentDoc.id}">Submit Assignment</button>
            `}
        `;

        assignmentsList.appendChild(card);
    }

    document.querySelectorAll('.submit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            selectedAssignmentId = e.target.dataset.id;
            document.getElementById('submissionModal').classList.add('show');
        });
    });
}

document.getElementById('subjectFilter').addEventListener('change', (e) => {
    loadAssignments(e.target.value);
});

const submissionModal = document.getElementById('submissionModal');
submissionModal.querySelector('.close').addEventListener('click', () => {
    submissionModal.classList.remove('show');
});

document.getElementById('submissionForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const answerText = document.getElementById('answerText').value;

    await addDoc(collection(db, 'submissions'), {
        studentId: currentUser.uid,
        studentEmail: currentUser.email,
        assignmentId: selectedAssignmentId,
        answerText: answerText,
        status: 'submitted',
        submittedAt: serverTimestamp()
    });

    submissionModal.classList.remove('show');
    document.getElementById('answerText').value = '';
    loadAssignments();
    alert('Assignment submitted successfully!');
});

async function loadTests() {
    const testsRef = collection(db, 'tests');
    const snapshot = await getDocs(testsRef);

    const testsList = document.getElementById('testsList');
    testsList.innerHTML = '';

    for (const testDoc of snapshot.docs) {
        const test = testDoc.data();

        const submissionQuery = query(
            collection(db, 'testSubmissions'),
            where('studentId', '==', currentUser.uid),
            where('testId', '==', testDoc.id)
        );
        const submissionSnapshot = await getDocs(submissionQuery);
        const submission = submissionSnapshot.empty ? null : submissionSnapshot.docs[0].data();

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${test.title}</h3>
            <p><strong>Subject:</strong> <span class="badge badge-subject">${test.subject}</span></p>
            <p><strong>Duration:</strong> ${test.duration} minutes</p>
            <p><strong>Questions:</strong> ${test.questions.length}</p>
            ${submission ? `
                <span class="badge badge-graded">Completed</span>
                <p><strong>Score:</strong> ${submission.score}/${test.questions.length}</p>
            ` : `
                <button class="btn btn-primary test-btn" data-id="${testDoc.id}">Start Test</button>
            `}
        `;

        testsList.appendChild(card);
    }

    document.querySelectorAll('.test-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const testId = e.target.dataset.id;
            const testDoc = await getDoc(doc(db, 'tests', testId));
            currentTest = { id: testId, ...testDoc.data() };
            startTest();
        });
    });
}

function startTest() {
    const modal = document.getElementById('testModal');
    document.getElementById('testTitle').textContent = currentTest.title;

    const questionsContainer = document.getElementById('questionsContainer');
    questionsContainer.innerHTML = '';

    currentTest.questions.forEach((q, index) => {
        const questionDiv = document.createElement('div');
        questionDiv.className = 'question-group';
        questionDiv.innerHTML = `
            <h4>Question ${index + 1}: ${q.question}</h4>
            <div class="options-group">
                ${q.options.map((opt, optIndex) => `
                    <div class="option-item">
                        <input type="radio" id="q${index}_opt${optIndex}" name="question${index}" value="${optIndex}" required>
                        <label for="q${index}_opt${optIndex}">${opt}</label>
                    </div>
                `).join('')}
            </div>
        `;
        questionsContainer.appendChild(questionDiv);
    });

    modal.classList.add('show');
    startTimer(currentTest.duration * 60);
}

function startTimer(seconds) {
    let timeLeft = seconds;
    const timerDisplay = document.getElementById('timer');

    testTimer = setInterval(() => {
        const minutes = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

        if (timeLeft <= 0) {
            clearInterval(testTimer);
            document.getElementById('testForm').dispatchEvent(new Event('submit'));
        }

        timeLeft--;
    }, 1000);
}

document.getElementById('testForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    clearInterval(testTimer);

    let score = 0;
    currentTest.questions.forEach((q, index) => {
        const selected = document.querySelector(`input[name="question${index}"]:checked`);
        if (selected && parseInt(selected.value) === q.correctAnswer) {
            score++;
        }
    });

    await addDoc(collection(db, 'testSubmissions'), {
        studentId: currentUser.uid,
        studentEmail: currentUser.email,
        testId: currentTest.id,
        score: score,
        totalQuestions: currentTest.questions.length,
        submittedAt: serverTimestamp()
    });

    document.getElementById('testModal').classList.remove('show');

    const resultModal = document.getElementById('resultModal');
    document.getElementById('resultScore').textContent = `${score}/${currentTest.questions.length}`;
    document.getElementById('resultPercentage').textContent = `${((score / currentTest.questions.length) * 100).toFixed(2)}%`;
    resultModal.classList.add('show');

    loadTests();
    loadProgress();
});

const resultModal = document.getElementById('resultModal');
resultModal.querySelector('.close').addEventListener('click', () => {
    resultModal.classList.remove('show');
});

async function loadNotes(filterSubject = '') {
    const notesRef = collection(db, 'notes');
    const q = query(notesRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    const notesList = document.getElementById('notesList');
    notesList.innerHTML = '';

    snapshot.forEach(noteDoc => {
        const note = noteDoc.data();

        if (filterSubject && note.subject !== filterSubject) {
            return;
        }

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${note.title}</h3>
            <p><strong>Subject:</strong> <span class="badge badge-subject">${note.subject}</span></p>
            <div style="margin-top: 15px; padding: 15px; background: #f8f9fa; border-radius: 10px; white-space: pre-wrap;">${note.content}</div>
        `;

        notesList.appendChild(card);
    });
}

document.getElementById('notesSubjectFilter').addEventListener('change', (e) => {
    loadNotes(e.target.value);
});

async function loadNotifications() {
    const notificationsRef = collection(db, 'notifications');
    const q = query(notificationsRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    const notificationsList = document.getElementById('notificationsList');
    notificationsList.innerHTML = '';

    snapshot.forEach(notifDoc => {
        const notif = notifDoc.data();

        const card = document.createElement('div');
        card.className = `notification-card ${notif.type}`;
        card.innerHTML = `
            <p>${notif.message}</p>
            <small>${notif.createdAt ? new Date(notif.createdAt.toDate()).toLocaleString() : 'Just now'}</small>
        `;

        notificationsList.appendChild(card);
    });
}

async function loadProgress() {
    const assignmentsSnapshot = await getDocs(collection(db, 'assignments'));
    const totalAssignments = assignmentsSnapshot.size;

    const submissionsQuery = query(
        collection(db, 'submissions'),
        where('studentId', '==', currentUser.uid)
    );
    const submissionsSnapshot = await getDocs(submissionsQuery);
    const submittedAssignments = submissionsSnapshot.size;

    let totalMarks = 0;
    let gradedCount = 0;

    submissionsSnapshot.forEach(subDoc => {
        const sub = subDoc.data();
        if (sub.marks !== undefined) {
            totalMarks += sub.marks;
            gradedCount++;
        }
    });

    const averageMarks = gradedCount > 0 ? (totalMarks / gradedCount).toFixed(2) : 0;

    const testsQuery = query(
        collection(db, 'testSubmissions'),
        where('studentId', '==', currentUser.uid)
    );
    const testsSnapshot = await getDocs(testsQuery);
    const testsCompleted = testsSnapshot.size;

    document.getElementById('totalAssignments').textContent = totalAssignments;
    document.getElementById('submittedAssignments').textContent = submittedAssignments;
    document.getElementById('averageMarks').textContent = `${averageMarks}%`;
    document.getElementById('testsCompleted').textContent = testsCompleted;

    const marksData = [];
    submissionsSnapshot.forEach(subDoc => {
        const sub = subDoc.data();
        if (sub.marks !== undefined) {
            marksData.push(sub.marks);
        }
    });

    const ctx = document.getElementById('progressChart');
    if (ctx) {
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: marksData.map((_, i) => `Assignment ${i + 1}`),
                datasets: [{
                    label: 'Marks',
                    data: marksData,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: true
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    }
}

async function loadLeaderboard() {
    const usersRef = collection(db, 'users');
    const usersQuery = query(usersRef, where('role', '==', 'student'));
    const usersSnapshot = await getDocs(usersQuery);

    const studentScores = [];

    for (const userDoc of usersSnapshot.docs) {
        const userId = userDoc.id;
        const userData = userDoc.data();

        const submissionsQuery = query(
            collection(db, 'submissions'),
            where('studentId', '==', userId)
        );
        const submissionsSnapshot = await getDocs(submissionsQuery);

        let totalMarks = 0;
        let count = 0;

        submissionsSnapshot.forEach(subDoc => {
            const sub = subDoc.data();
            if (sub.marks !== undefined) {
                totalMarks += sub.marks;
                count++;
            }
        });

        if (count > 0) {
            studentScores.push({
                email: userData.email,
                average: (totalMarks / count).toFixed(2)
            });
        }
    }

    studentScores.sort((a, b) => b.average - a.average);

    const leaderboardTable = document.getElementById('leaderboardTable');
    leaderboardTable.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Rank</th>
                    <th>Student</th>
                    <th>Average Marks</th>
                </tr>
            </thead>
            <tbody>
                ${studentScores.map((student, index) => `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${student.email}</td>
                        <td>${student.average}%</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}
