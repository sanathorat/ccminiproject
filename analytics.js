import { auth, db } from './firebase.js';
import {
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    collection,
    query,
    getDocs,
    where,
    doc,
    getDoc
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

let currentUser = null;
let currentUserData = null;

onAuthStateChanged(auth, async (user) => {
    if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().role === 'teacher') {
            currentUser = user;
            currentUserData = userDoc.data();
            document.getElementById('userEmail').textContent = user.email;
            loadAnalytics();
        } else {
            window.location.href = 'index.html';
        }
    } else {
        window.location.href = 'index.html';
    }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    await signOut(auth);
    window.location.href = 'index.html';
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
        }
    });
});

async function loadAnalytics() {
    const usersRef = collection(db, 'users');
    const studentsQuery = query(usersRef, where('role', '==', 'student'));
    const studentsSnapshot = await getDocs(studentsQuery);
    const totalStudents = studentsSnapshot.size;

    const assignmentsRef = collection(db, 'assignments');
    const assignmentsQuery = query(
        assignmentsRef,
        where('subject', '==', currentUserData.subject)
    );
    const assignmentsSnapshot = await getDocs(assignmentsQuery);
    const totalAssignments = assignmentsSnapshot.size;

    const assignmentIds = assignmentsSnapshot.docs.map(doc => doc.id);
    const assignmentMap = {};
    assignmentsSnapshot.docs.forEach(doc => {
        assignmentMap[doc.id] = doc.data();
    });

    let allSubmissions = [];

    for (const assignmentId of assignmentIds) {
        const submissionsQuery = query(
            collection(db, 'submissions'),
            where('assignmentId', '==', assignmentId)
        );
        const submissionsSnapshot = await getDocs(submissionsQuery);

        submissionsSnapshot.forEach(subDoc => {
            const submission = subDoc.data();
            if (submission.marks !== undefined) {
                allSubmissions.push({
                    ...submission,
                    assignmentTitle: assignmentMap[assignmentId].title
                });
            }
        });
    }

    const totalMarks = allSubmissions.reduce((sum, sub) => sum + sub.marks, 0);
    const averageMarks = allSubmissions.length > 0 ? (totalMarks / allSubmissions.length).toFixed(2) : 0;

    const passCount = allSubmissions.filter(sub => sub.marks >= 40).length;
    const failCount = allSubmissions.filter(sub => sub.marks < 40).length;
    const passRate = allSubmissions.length > 0 ? ((passCount / allSubmissions.length) * 100).toFixed(2) : 0;

    document.getElementById('totalStudents').textContent = totalStudents;
    document.getElementById('totalAssignments').textContent = totalAssignments;
    document.getElementById('averageMarks').textContent = `${averageMarks}%`;
    document.getElementById('passRate').textContent = `${passRate}%`;

    createMarksChart(assignmentMap, assignmentIds);
    createPassFailChart(passCount, failCount);
    createTestTrendsChart();
    createSubmissionStatsChart(assignmentIds);
    loadWeakStudents(studentsSnapshot);
    loadTopStudents(studentsSnapshot);
}

async function createMarksChart(assignmentMap, assignmentIds) {
    const assignmentAverages = [];

    for (const assignmentId of assignmentIds) {
        const submissionsQuery = query(
            collection(db, 'submissions'),
            where('assignmentId', '==', assignmentId)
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
            assignmentAverages.push({
                title: assignmentMap[assignmentId].title,
                average: (totalMarks / count).toFixed(2)
            });
        }
    }

    const ctx = document.getElementById('marksChart');
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: assignmentAverages.map(a => a.title),
            datasets: [{
                label: 'Average Marks',
                data: assignmentAverages.map(a => a.average),
                backgroundColor: 'rgba(85, 107, 47, 0.7)',
                borderColor: 'rgba(85, 107, 47, 1)',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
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

function createPassFailChart(passCount, failCount) {
    const ctx = document.getElementById('passFailChart');
    new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Pass (≥40)', 'Fail (<40)'],
            datasets: [{
                data: [passCount, failCount],
                backgroundColor: [
                    'rgba(40, 167, 69, 0.7)',
                    'rgba(220, 53, 69, 0.7)'
                ],
                borderColor: [
                    'rgba(40, 167, 69, 1)',
                    'rgba(220, 53, 69, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

async function createTestTrendsChart() {
    const testsRef = collection(db, 'tests');
    const testsQuery = query(
        testsRef,
        where('subject', '==', currentUserData.subject)
    );
    const testsSnapshot = await getDocs(testsQuery);

    const testAverages = [];

    for (const testDoc of testsSnapshot.docs) {
        const test = testDoc.data();
        const testId = testDoc.id;

        const submissionsQuery = query(
            collection(db, 'testSubmissions'),
            where('testId', '==', testId)
        );
        const submissionsSnapshot = await getDocs(submissionsQuery);

        let totalScore = 0;
        let count = 0;

        submissionsSnapshot.forEach(subDoc => {
            const sub = subDoc.data();
            const percentage = (sub.score / sub.totalQuestions) * 100;
            totalScore += percentage;
            count++;
        });

        if (count > 0) {
            testAverages.push({
                title: test.title,
                average: (totalScore / count).toFixed(2)
            });
        }
    }

    const ctx = document.getElementById('testTrendsChart');
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: testAverages.map(t => t.title),
            datasets: [{
                label: 'Average Test Score (%)',
                data: testAverages.map(t => t.average),
                borderColor: 'rgba(143, 188, 143, 1)',
                backgroundColor: 'rgba(143, 188, 143, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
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

async function createSubmissionStatsChart(assignmentIds) {
    const submissionData = [];

    for (const assignmentId of assignmentIds) {
        const submissionsQuery = query(
            collection(db, 'submissions'),
            where('assignmentId', '==', assignmentId)
        );
        const submissionsSnapshot = await getDocs(submissionsQuery);

        const submitted = submissionsSnapshot.size;
        submissionData.push(submitted);
    }

    const ctx = document.getElementById('submissionStatsChart');
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: assignmentIds.map((_, i) => `Assignment ${i + 1}`),
            datasets: [{
                label: 'Number of Submissions',
                data: submissionData,
                backgroundColor: 'rgba(255, 193, 7, 0.7)',
                borderColor: 'rgba(255, 193, 7, 1)',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

async function loadWeakStudents(studentsSnapshot) {
    const weakStudents = [];

    for (const userDoc of studentsSnapshot.docs) {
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
            const average = totalMarks / count;
            if (average < 40) {
                weakStudents.push({
                    email: userData.email,
                    average: average.toFixed(2)
                });
            }
        }
    }

    const weakStudentsList = document.getElementById('weakStudentsList');
    weakStudentsList.innerHTML = '';

    if (weakStudents.length === 0) {
        weakStudentsList.innerHTML = '<p style="color: white;">No students need attention at this time.</p>';
    } else {
        weakStudents.forEach(student => {
            const div = document.createElement('div');
            div.className = 'weak-student';
            div.innerHTML = `
                <span>${student.email}</span>
                <span style="font-weight: bold; color: #dc3545;">${student.average}%</span>
            `;
            weakStudentsList.appendChild(div);
        });
    }
}

async function loadTopStudents(studentsSnapshot) {
    const allStudents = [];

    for (const userDoc of studentsSnapshot.docs) {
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
            const average = totalMarks / count;
            allStudents.push({
                email: userData.email,
                average: average.toFixed(2)
            });
        }
    }

    allStudents.sort((a, b) => b.average - a.average);
    const topStudents = allStudents.slice(0, 10);

    const topStudentsList = document.getElementById('topStudentsList');
    topStudentsList.innerHTML = '';

    if (topStudents.length === 0) {
        topStudentsList.innerHTML = '<p style="color: white;">No student data available yet.</p>';
    } else {
        topStudents.forEach((student, index) => {
            const div = document.createElement('div');
            div.className = 'top-student';
            div.innerHTML = `
                <span>${index + 1}. ${student.email}</span>
                <span style="font-weight: bold; color: #28a745;">${student.average}%</span>
            `;
            topStudentsList.appendChild(div);
        });
    }
}
