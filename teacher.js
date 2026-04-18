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
let currentUserData = null;
let currentSection = 'assignments';
let selectedSubmissionId = null;

onAuthStateChanged(auth, async (user) => {
    if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().role === 'teacher') {
            currentUser = user;
            currentUserData = userDoc.data();
            document.getElementById('userEmail').textContent = user.email;
            document.getElementById('userSubject').textContent = `Subject: ${currentUserData.subject}`;
            loadAssignments();
            loadSubmissions();
            loadTests();
            loadNotes();
            loadNotifications();
        } else {
            window.location.href = 'index.html';
        }
    } else {
        window.location.href = 'index.html';
    }
});

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        const section = e.currentTarget.dataset.section;
        if (section) {
            e.preventDefault();
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));

            e.currentTarget.classList.add('active');
            document.getElementById(section).classList.add('active');
            currentSection = section;
        }
    });
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    await signOut(auth);
    window.location.href = 'index.html';
});

document.getElementById('createAssignmentBtn').addEventListener('click', () => {
    document.getElementById('assignmentModal').classList.add('show');
});

const assignmentModal = document.getElementById('assignmentModal');
assignmentModal.querySelector('.close').addEventListener('click', () => {
    assignmentModal.classList.remove('show');
});

document.getElementById('assignmentForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('assignmentTitle').value;
    const dueDate = document.getElementById('assignmentDueDate').value;

    await addDoc(collection(db, 'assignments'), {
        title: title,
        subject: currentUserData.subject,
        createdBy: currentUser.uid,
        createdByEmail: currentUser.email,
        dueDate: dueDate,
        createdAt: serverTimestamp()
    });

    assignmentModal.classList.remove('show');
    document.getElementById('assignmentForm').reset();
    loadAssignments();
    alert('Assignment created successfully!');
});

async function loadAssignments() {
    const assignmentsRef = collection(db, 'assignments');
    const q = query(
        assignmentsRef,
        where('subject', '==', currentUserData.subject),
        orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);

    const assignmentsList = document.getElementById('assignmentsList');
    assignmentsList.innerHTML = '';

    snapshot.forEach(assignmentDoc => {
        const assignment = assignmentDoc.data();

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${assignment.title}</h3>
            <p><strong>Subject:</strong> <span class="badge badge-subject">${assignment.subject}</span></p>
            <p><strong>Due Date:</strong> ${new Date(assignment.dueDate).toLocaleString()}</p>
            <p><strong>Created:</strong> ${assignment.createdAt ? new Date(assignment.createdAt.toDate()).toLocaleString() : 'Just now'}</p>
        `;

        assignmentsList.appendChild(card);
    });
}

async function loadSubmissions() {
    const assignmentsRef = collection(db, 'assignments');
    const assignmentsQuery = query(
        assignmentsRef,
        where('subject', '==', currentUserData.subject)
    );
    const assignmentsSnapshot = await getDocs(assignmentsQuery);

    const assignmentIds = assignmentsSnapshot.docs.map(doc => doc.id);
    const assignmentMap = {};
    assignmentsSnapshot.docs.forEach(doc => {
        assignmentMap[doc.id] = doc.data();
    });

    const submissionsList = document.getElementById('submissionsList');
    submissionsList.innerHTML = '';

    for (const assignmentId of assignmentIds) {
        const submissionsQuery = query(
            collection(db, 'submissions'),
            where('assignmentId', '==', assignmentId)
        );
        const submissionsSnapshot = await getDocs(submissionsQuery);

        submissionsSnapshot.forEach(subDoc => {
            const submission = subDoc.data();
            const assignment = assignmentMap[assignmentId];

            const card = document.createElement('div');
            card.className = 'submission-card';
            card.innerHTML = `
                <h3>${assignment.title}</h3>
                <p><strong>Student:</strong> ${submission.studentEmail}</p>
                <p><strong>Submitted:</strong> ${submission.submittedAt ? new Date(submission.submittedAt.toDate()).toLocaleString() : 'Recently'}</p>
                <div class="answer">
                    <strong>Answer:</strong><br>
                    ${submission.answerText}
                </div>
                ${submission.marks !== undefined ? `
                    <span class="badge badge-graded">Graded</span>
                    <p><strong>Marks:</strong> ${submission.marks}/100</p>
                    <p><strong>Feedback:</strong> ${submission.feedback}</p>
                ` : `
                    <button class="btn btn-primary grade-btn" data-id="${subDoc.id}" data-student="${submission.studentEmail}" data-answer="${submission.answerText}">Grade Submission</button>
                `}
            `;

            submissionsList.appendChild(card);
        });
    }

    document.querySelectorAll('.grade-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            selectedSubmissionId = e.target.dataset.id;
            const studentEmail = e.target.dataset.student;
            const answer = e.target.dataset.answer;

            const detailsDiv = document.getElementById('submissionDetails');
            detailsDiv.innerHTML = `
                <p><strong>Student:</strong> ${studentEmail}</p>
                <div class="answer">
                    <strong>Answer:</strong><br>
                    ${answer}
                </div>
            `;

            document.getElementById('gradeModal').classList.add('show');
        });
    });
}

const gradeModal = document.getElementById('gradeModal');
gradeModal.querySelector('.close').addEventListener('click', () => {
    gradeModal.classList.remove('show');
});

document.getElementById('gradeForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const marks = parseInt(document.getElementById('marks').value);
    const feedback = document.getElementById('feedback').value;

    await updateDoc(doc(db, 'submissions', selectedSubmissionId), {
        marks: marks,
        feedback: feedback,
        gradedAt: serverTimestamp()
    });

    gradeModal.classList.remove('show');
    document.getElementById('gradeForm').reset();
    loadSubmissions();
    alert('Submission graded successfully!');
});

document.getElementById('createTestBtn').addEventListener('click', () => {
    const testModal = document.getElementById('testModal');
    document.getElementById('questionsContainer').innerHTML = '';
    document.getElementById('testForm').reset();
    addQuestionField();
    testModal.classList.add('show');
});

const testModal = document.getElementById('testModal');
testModal.querySelector('.close').addEventListener('click', () => {
    testModal.classList.remove('show');
});

let questionCount = 0;

function addQuestionField() {
    questionCount++;
    const container = document.getElementById('questionsContainer');

    const questionDiv = document.createElement('div');
    questionDiv.className = 'question-group';
    questionDiv.innerHTML = `
        <h4>Question ${questionCount}</h4>
        <div class="form-group">
            <label>Question Text</label>
            <input type="text" class="question-text" required>
        </div>
        <div class="form-group">
            <label>Option 1</label>
            <input type="text" class="option" required>
        </div>
        <div class="form-group">
            <label>Option 2</label>
            <input type="text" class="option" required>
        </div>
        <div class="form-group">
            <label>Option 3</label>
            <input type="text" class="option" required>
        </div>
        <div class="form-group">
            <label>Option 4</label>
            <input type="text" class="option" required>
        </div>
        <div class="form-group">
            <label>Correct Answer (0-3)</label>
            <input type="number" class="correct-answer" min="0" max="3" required>
        </div>
    `;

    container.appendChild(questionDiv);
}

document.getElementById('addQuestionBtn').addEventListener('click', (e) => {
    e.preventDefault();
    addQuestionField();
});

document.getElementById('testForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('testTitle').value;
    const duration = parseInt(document.getElementById('testDuration').value);

    const questionGroups = document.querySelectorAll('.question-group');
    const questions = [];

    questionGroups.forEach(group => {
        const questionText = group.querySelector('.question-text').value;
        const options = Array.from(group.querySelectorAll('.option')).map(opt => opt.value);
        const correctAnswer = parseInt(group.querySelector('.correct-answer').value);

        questions.push({
            question: questionText,
            options: options,
            correctAnswer: correctAnswer
        });
    });

    await addDoc(collection(db, 'tests'), {
        title: title,
        subject: currentUserData.subject,
        createdBy: currentUser.uid,
        duration: duration,
        questions: questions,
        createdAt: serverTimestamp()
    });

    testModal.classList.remove('show');
    questionCount = 0;
    loadTests();
    alert('Test created successfully!');
});

async function loadTests() {
    const testsRef = collection(db, 'tests');
    const q = query(
        testsRef,
        where('subject', '==', currentUserData.subject),
        orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);

    const testsList = document.getElementById('testsList');
    testsList.innerHTML = '';

    snapshot.forEach(testDoc => {
        const test = testDoc.data();

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${test.title}</h3>
            <p><strong>Subject:</strong> <span class="badge badge-subject">${test.subject}</span></p>
            <p><strong>Duration:</strong> ${test.duration} minutes</p>
            <p><strong>Questions:</strong> ${test.questions.length}</p>
            <p><strong>Created:</strong> ${test.createdAt ? new Date(test.createdAt.toDate()).toLocaleString() : 'Just now'}</p>
        `;

        testsList.appendChild(card);
    });
}

document.getElementById('createNoteBtn').addEventListener('click', () => {
    document.getElementById('noteModal').classList.add('show');
});

const noteModal = document.getElementById('noteModal');
noteModal.querySelector('.close').addEventListener('click', () => {
    noteModal.classList.remove('show');
});

document.getElementById('noteForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('noteTitle').value;
    const content = document.getElementById('noteContent').value;

    await addDoc(collection(db, 'notes'), {
        title: title,
        subject: currentUserData.subject,
        content: content,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp()
    });

    noteModal.classList.remove('show');
    document.getElementById('noteForm').reset();
    loadNotes();
    alert('Note uploaded successfully!');
});

async function loadNotes() {
    const notesRef = collection(db, 'notes');
    const q = query(
        notesRef,
        where('subject', '==', currentUserData.subject),
        orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);

    const notesList = document.getElementById('notesList');
    notesList.innerHTML = '';

    snapshot.forEach(noteDoc => {
        const note = noteDoc.data();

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

document.getElementById('createNotificationBtn').addEventListener('click', () => {
    document.getElementById('notificationModal').classList.add('show');
});

const notificationModal = document.getElementById('notificationModal');
notificationModal.querySelector('.close').addEventListener('click', () => {
    notificationModal.classList.remove('show');
});

document.getElementById('notificationForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const message = document.getElementById('notificationMessage').value;
    const type = document.getElementById('notificationType').value;

    await addDoc(collection(db, 'notifications'), {
        message: message,
        type: type,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp()
    });

    notificationModal.classList.remove('show');
    document.getElementById('notificationForm').reset();
    loadNotifications();
    alert('Announcement sent successfully!');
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
