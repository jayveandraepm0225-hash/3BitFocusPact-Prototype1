// dashboard.js - User dashboard and statistics

// Achievement definitions
const ACHIEVEMENTS = {
    first_session: { name: "First Steps", desc: "Complete your first focus session", icon: "🎯", unlocked: false },
    week_warrior: { name: "Week Warrior", desc: "Complete 7 sessions in a week", icon: "⚔️", unlocked: false },
    focus_master: { name: "Focus Master", desc: "Complete 50 focus sessions", icon: "👑", unlocked: false },
    streak_7: { name: "Dedicated Scholar", desc: "Maintain a 7-day focus streak", icon: "🔥", unlocked: false },
    streak_30: { name: "Unbreakable Will", desc: "Maintain a 30-day focus streak", icon: "💎", unlocked: false },
    early_bird: { name: "Early Bird", desc: "Complete 5 sessions before 8 AM", icon: "🌅", unlocked: false },
    night_owl: { name: "Night Owl", desc: "Complete 5 sessions after 10 PM", icon: "🦉", unlocked: false },
    partner_sync: { name: "Perfect Sync", desc: "Complete 10 sessions with the same partner", icon: "🤝", unlocked: false }
};

// Load user data from localStorage
function loadUserData() {
    const data = JSON.parse(localStorage.getItem('focuspact_user_data') || '{}');

    // Initialize default data structure
    if (!data.sessions) data.sessions = [];
    if (!data.stats) data.stats = { totalSessions: 0, totalHours: 0, currentStreak: 0, bestStreak: 0 };
    if (!data.achievements) data.achievements = {};

    return data;
}

// Save user data to localStorage
function saveUserData(data) {
    localStorage.setItem('focuspact_user_data', JSON.stringify(data));
}

// Update dashboard statistics
function updateDashboard() {
    const data = loadUserData();

    // Update stat cards
    document.getElementById('total-sessions').textContent = data.stats.totalSessions;
    document.getElementById('total-hours').textContent = Math.floor(data.stats.totalHours / 60);
    document.getElementById('current-streak').textContent = data.stats.currentStreak;
    document.getElementById('best-streak').textContent = data.stats.bestStreak;

    // Generate calendar
    generateCalendar(data);

    // Update achievements
    updateAchievements(data);

    // Show recent sessions
    showRecentSessions(data);
}

// Generate focus calendar
function generateCalendar(data) {
    const calendar = document.getElementById('focus-calendar');
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    // Get days in month
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();

    let calendarHTML = '<div class="calendar-title">' + new Date(currentYear, currentMonth).toLocaleString('default', { month: 'long' }) + ' ' + currentYear + '</div>';
    calendarHTML += '<div class="calendar-header">';
    calendarHTML += '<div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>';
    calendarHTML += '</div><div class="calendar-body">';

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
        calendarHTML += '<div class="calendar-day empty"></div>';
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(currentYear, currentMonth, day);
        const dateString = date.toDateString();

        // Check if user had a session on this day
        const hasSession = data.sessions.some(session =>
            new Date(session.date).toDateString() === dateString
        );

        const isToday = day === today.getDate() && currentMonth === today.getMonth();
        const classes = `calendar-day ${hasSession ? 'has-session' : ''} ${isToday ? 'today' : ''}`;

        calendarHTML += `<div class="${classes}">${day}</div>`;
    }

    calendarHTML += '</div>';
    calendar.innerHTML = calendarHTML;
}

// Update achievements display
function updateAchievements(data) {
    const achievementsGrid = document.getElementById('achievements-grid');
    let achievementsHTML = '';

    Object.keys(ACHIEVEMENTS).forEach(key => {
        const achievement = ACHIEVEMENTS[key];
        const isUnlocked = data.achievements[key] || false;
        const classes = `achievement-card ${isUnlocked ? 'unlocked' : 'locked'}`;

        achievementsHTML += `
            <div class="${classes}">
                <div class="achievement-icon">${achievement.icon}</div>
                <h4>${achievement.name}</h4>
                <p>${achievement.desc}</p>
                ${isUnlocked ? '<div class="achievement-badge">✓</div>' : ''}
            </div>
        `;
    });

    achievementsGrid.innerHTML = achievementsHTML;
}

// Show recent sessions
function showRecentSessions(data) {
    const historyContainer = document.getElementById('session-history');
    const recentSessions = data.sessions.slice(-5).reverse(); // Last 5 sessions

    if (recentSessions.length === 0) {
        historyContainer.innerHTML = '<p>No sessions completed yet. Start your first focus session!</p>';
        return;
    }

    let historyHTML = '';
    recentSessions.forEach(session => {
        const date = new Date(session.date).toLocaleDateString();
        const duration = Math.floor(session.duration / 60);

        historyHTML += `
            <div class="session-item">
                <div class="session-date">${date}</div>
                <div class="session-duration">${duration} min</div>
                <div class="session-task">${session.task || 'Focus Session'}</div>
            </div>
        `;
    });

    historyContainer.innerHTML = historyHTML;
}

// Check and unlock achievements
function checkAchievements(data) {
    const stats = data.stats;

    // First session
    if (stats.totalSessions >= 1 && !data.achievements.first_session) {
        data.achievements.first_session = true;
    }

    // Focus master (50 sessions)
    if (stats.totalSessions >= 50 && !data.achievements.focus_master) {
        data.achievements.focus_master = true;
    }

    // Streak achievements
    if (stats.currentStreak >= 7 && !data.achievements.streak_7) {
        data.achievements.streak_7 = true;
    }

    if (stats.currentStreak >= 30 && !data.achievements.streak_30) {
        data.achievements.streak_30 = true;
    }

    saveUserData(data);
    return data;
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    let data = loadUserData();
    data = checkAchievements(data);
    updateDashboard();
});