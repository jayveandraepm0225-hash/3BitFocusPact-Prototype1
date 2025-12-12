// profile.js - Profile page management

function loadProfileData() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) {
        window.location.href = 'signin.html';
        return;
    }
    
    const user = users[currentUser];
    
    // Update profile header
    document.getElementById('profile-name').textContent = currentUser;
    document.getElementById('profile-email').textContent = user.email || 'Not provided';
    document.getElementById('profile-avatar').textContent = currentUser.charAt(0).toUpperCase();
    document.getElementById('profile-bio').textContent = user.bio || 'No bio yet.';
    
    // Update stats
    document.getElementById('stat-sessions').textContent = user.sessionsCompleted || 0;
    document.getElementById('stat-xp').textContent = user.rewards?.xp || 0;
    document.getElementById('stat-reputation').textContent = user.reputationScore || 100;
    document.getElementById('stat-streak').textContent = user.currentStreak || 0;
    
    // Load study buddies
    loadStudyBuddies(user);
    
    // Load colleagues
    loadColleagues(user);
    
    // Load achievements
    loadAchievements(user);
}

function loadStudyBuddies(user) {
    const buddiesList = document.getElementById('buddies-list');
    const buddies = user.studyBuddies || [];
    
    if (buddies.length === 0) {
        buddiesList.innerHTML = '<p class="empty-message">No study buddies yet. Add one during a session!</p>';
        return;
    }
    
    let html = '';
    buddies.forEach(buddy => {
        html += `
            <div class="buddy-card">
                <div class="buddy-avatar">${buddy.charAt(0).toUpperCase()}</div>
                <div class="buddy-info">
                    <div class="buddy-name">${buddy}</div>
                    <button onclick="removeBuddy('${buddy}')" class="remove-btn">Remove</button>
                </div>
            </div>
        `;
    });
    
    buddiesList.innerHTML = html;
}

function loadColleagues(user) {
    const colleaguesList = document.getElementById('colleagues-list');
    const colleagues = user.colleagues || [];
    
    if (colleagues.length === 0) {
        colleaguesList.innerHTML = '<p class="empty-message">No colleagues added yet.</p>';
        return;
    }
    
    let html = '';
    colleagues.forEach(colleague => {
        html += `
            <div class="colleague-card">
                <div class="colleague-avatar">${colleague.charAt(0).toUpperCase()}</div>
                <div class="colleague-info">
                    <div class="colleague-name">${colleague}</div>
                    <button onclick="removeColleague('${colleague}')" class="remove-btn">Remove</button>
                </div>
            </div>
        `;
    });
    
    colleaguesList.innerHTML = html;
}

function loadAchievements(user) {
    const achievementsList = document.getElementById('achievements-list');
    const achievements = user.achievements || [];
    
    const achievementData = {
        first_session: { name: 'First Session', icon: '🎯' },
        study_marathon: { name: 'Study Marathon', icon: '🏃' },
        unstoppable: { name: 'Unstoppable', icon: '⚡' },
        social_butterfly: { name: 'Social Butterfly', icon: '🦋' },
        high_earner: { name: 'High XP Earner', icon: '💎' }
    };
    
    if (achievements.length === 0) {
        achievementsList.innerHTML = '<p class="empty-message">Unlock achievements by completing sessions!</p>';
        return;
    }
    
    let html = '';
    achievements.forEach(achId => {
        const ach = achievementData[achId];
        if (ach) {
            html += `
                <div class="achievement-card">
                    <div class="achievement-icon">${ach.icon}</div>
                    <div class="achievement-name">${ach.name}</div>
                </div>
            `;
        }
    });
    
    if (html === '') {
        achievementsList.innerHTML = '<p class="empty-message">Keep studying to unlock more achievements!</p>';
    } else {
        achievementsList.innerHTML = html;
    }
}

function editBio() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    const currentBio = users[currentUser].bio || '';
    
    const newBio = prompt('Edit your bio:', currentBio);
    
    if (newBio !== null) {
        users[currentUser].bio = newBio;
        safeLocalStorageSet('users', users);
        document.getElementById('profile-bio').textContent = newBio;
        alert('Bio updated!');
    }
}

function addNewBuddy() {
    const name = prompt('Enter study buddy\'s username:');
    if (!name) return;
    
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!users[name]) {
        alert('User not found.');
        return;
    }
    
    if (users[currentUser].studyBuddies.includes(name)) {
        alert('Already a study buddy!');
        return;
    }
    
    users[currentUser].studyBuddies.push(name);
    safeLocalStorageSet('users', users);
    loadStudyBuddies(users[currentUser]);
    alert(`${name} added as study buddy!`);
}

function removeBuddy(buddy) {
    if (confirm(`Remove ${buddy} as a study buddy?`)) {
        const currentUser = safeLocalStorageGet('currentUser');
        const users = safeLocalStorageGet('users', {});
        
        users[currentUser].studyBuddies = users[currentUser].studyBuddies.filter(b => b !== buddy);
        safeLocalStorageSet('users', users);
        loadStudyBuddies(users[currentUser]);
    }
}

function addNewColleague() {
    const name = prompt('Enter colleague\'s username:');
    if (!name) return;
    
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!users[name]) {
        alert('User not found.');
        return;
    }
    
    if (users[currentUser].colleagues.includes(name)) {
        alert('Already a colleague!');
        return;
    }
    
    users[currentUser].colleagues.push(name);
    safeLocalStorageSet('users', users);
    loadColleagues(users[currentUser]);
    alert(`${name} added as colleague!`);
}

function removeColleague(colleague) {
    if (confirm(`Remove ${colleague} as a colleague?`)) {
        const currentUser = safeLocalStorageGet('currentUser');
        const users = safeLocalStorageGet('users', {});
        
        users[currentUser].colleagues = users[currentUser].colleagues.filter(c => c !== colleague);
        safeLocalStorageSet('users', users);
        loadColleagues(users[currentUser]);
    }
}

function resetProgress() {
    if (confirm('Are you sure? This will reset all your progress, sessions, and XP!')) {
        const currentUser = safeLocalStorageGet('currentUser');
        const users = safeLocalStorageGet('users', {});
        
        users[currentUser].sessionsCompleted = 0;
        users[currentUser].totalFocusHours = 0;
        users[currentUser].currentStreak = 0;
        users[currentUser].rewards = { xp: 0, badges: [], totalReward: 0 };
        users[currentUser].achievements = [];
        
        safeLocalStorageSet('users', users);
        alert('Progress has been reset!');
        loadProfileData();
    }
}

function deleteAccount() {
    if (confirm('WARNING: This will permanently delete your account and all data. This cannot be undone!')) {
        if (confirm('Are you absolutely sure?')) {
            const currentUser = safeLocalStorageGet('currentUser');
            const users = safeLocalStorageGet('users', {});
            
            delete users[currentUser];
            safeLocalStorageSet('users', users);
            safeLocalStorageSet('currentUser', null);
            
            alert('Account deleted. Redirecting to signin...');
            window.location.href = 'signin.html';
        }
    }
}

// Initialize sidebar and profile on page load
document.addEventListener('DOMContentLoaded', () => {
    initSidebar();
    loadProfileData();
});
