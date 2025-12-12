let buddyData = {
    level: 1,
    xp: 0,
    xpNeeded: 100,
    mood: 'happy',
    lastFed: 0,
    lastPlayed: 0,
    achievements: []
};

function loadBuddyData() {
    try {
        let saved = localStorage.getItem('focuspact_buddy');
        if (saved) {
            buddyData = JSON.parse(saved);
        }
    } catch (e) {
        console.warn('Failed to load buddy data:', e);
    }
    updateBuddyDisplay();
    checkAchievements();
}

function saveBuddyData() {
    try {
        localStorage.setItem('focuspact_buddy', JSON.stringify(buddyData));
    } catch (e) {
        console.warn('Failed to save buddy data:', e);
    }
}

function updateBuddyDisplay() {
    document.getElementById('buddy-level').textContent = buddyData.level;
    document.getElementById('buddy-xp').textContent = buddyData.xp + '/' + buddyData.xpNeeded;
    document.getElementById('buddy-mood').textContent = buddyData.mood.charAt(0).toUpperCase() + buddyData.mood.slice(1);

    let progressPercent = (buddyData.xp / buddyData.xpNeeded) * 100;
    document.getElementById('xp-bar').style.width = progressPercent + '%';


    updateBuddyAppearance();
}

function updateBuddyAppearance() {
    let buddy = document.getElementById('buddy-character');
    let emoji = '🧠';
    
    if (buddyData.customBody) {
        emoji = buddyData.customBody;
    } else if (buddyData.level >= 5) {
        emoji = '🦾';
    } else if (buddyData.level >= 3) {
        emoji = '🧠';
    } else {
        emoji = '📚';
    }
    
    buddy.textContent = emoji;
}

function showBuddyMessage(message) {
    let messageDiv = document.getElementById('buddy-message');
    messageDiv.innerHTML = '<p>' + message + '</p>';

    messageDiv.classList.add('message-pop');
    setTimeout(() => {
        messageDiv.classList.remove('message-pop');
    }, 1000);
}

function petBuddy() {
    let messages = [
        'That tickles! 😄',
        'Thanks for the pets! 🐾',
        'I love attention! ❤️',
        'You\'re the best! 🌟',
        'Keep studying, friend! 📚'
    ];

    let randomMessage = messages[Math.floor(Math.random() * messages.length)];
    showBuddyMessage(randomMessage);

    addXP(5);
}

function feedBuddy() {
    let now = Date.now();
    if (now - buddyData.lastFed < 300000) { // 5 minutes cooldown
        showBuddyMessage('I\'m not hungry right now! Maybe later? 🍽️');
        return;
    }

    buddyData.lastFed = now;
    buddyData.mood = 'happy';
    showBuddyMessage('Yummy! Thanks for the food! 🍎');
    addXP(10);
    saveBuddyData();
}

function playWithBuddy() {
    let now = Date.now();
    if (now - buddyData.lastPlayed < 600000) { // 10 minutes cooldown
        showBuddyMessage('I\'m tired from playing! Let\'s rest first. 🎾');
        return;
    }

    buddyData.lastPlayed = now;
    buddyData.mood = 'excited';
    showBuddyMessage('Whee! That was fun! Let\'s play again soon! 🎉');
    addXP(15);
    saveBuddyData();
}

function encourageBuddy() {
    let messages = [
        'You got this! I believe in you! 💪',
        'Keep going! You\'re amazing! 🌟',
        'One step at a time! 📈',
        'You\'re my hero! 🦸',
        'Study power activate! ⚡'
    ];

    let randomMessage = messages[Math.floor(Math.random() * messages.length)];
    showBuddyMessage(randomMessage);
    buddyData.mood = 'motivated';
    saveBuddyData();
}

function restBuddy() {
    buddyData.mood = 'relaxed';
    showBuddyMessage('Ahh, that feels good! Ready for more studying! 😴');
    saveBuddyData();
}

function addXP(amount) {
    buddyData.xp += amount;

    if (buddyData.xp >= buddyData.xpNeeded) {
        buddyData.level += 1;
        buddyData.xp = buddyData.xp - buddyData.xpNeeded;
        buddyData.xpNeeded = buddyData.level * 100; // Increase XP needed each level

        showBuddyMessage('LEVEL UP! I\'m now level ' + buddyData.level + '! 🎉');
    }

    updateBuddyDisplay();
    checkAchievements();
    saveBuddyData();
}

function checkAchievements() {
    
    if (buddyData.level >= 1 && !buddyData.achievements.includes('first_session')) {
        buddyData.achievements.push('first_session');
        unlockAchievement(1);
    }

    if (buddyData.level >= 5 && !buddyData.achievements.includes('level_5')) {
        buddyData.achievements.push('level_5');
        unlockAchievement(2);
    }

    let userData = JSON.parse(localStorage.getItem('focuspact_user_data') || '{}');
    if (userData.stats) {
     
        if (userData.stats.currentStreak >= 5 && !buddyData.achievements.includes('streak_5')) {
            buddyData.achievements.push('streak_5');
            unlockAchievement(3);
        }

    
        if (userData.stats.totalSessions >= 50 && !buddyData.achievements.includes('study_master')) {
            buddyData.achievements.push('study_master');
            unlockAchievement(4);
        }
    }

    saveBuddyData();
}

function unlockAchievement(id) {
    let achievement = document.getElementById('achievement-' + id);
    achievement.classList.remove('locked');
    achievement.classList.add('unlocked');

    showBuddyMessage('Achievement Unlocked! 🏆');
}

window.onload = function() {
    loadBuddyData();

    let urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('session_complete') === 'true') {
        addXP(25); // Bonus XP for completing a session
        showBuddyMessage('Great job on your study session! You earned 25 XP! 📚');
    }
};

window.petBuddy = petBuddy;
window.feedBuddy = feedBuddy;
window.playWithBuddy = playWithBuddy;
window.encourageBuddy = encourageBuddy;
window.restBuddy = restBuddy;

// Customization logic
function customizeBuddy() {
    // Arrays of possible buddy features
    const emojiOptions = ['🧠', '🦾', '⭐', '🎨', '🎭', '🏆', '💎', '🚀', '🌟', '⚡', '🔥', '🎯'];

    // Randomly pick one
    const newEmoji = emojiOptions[Math.floor(Math.random() * emojiOptions.length)];

    // Save to buddyData
    buddyData.customBody = newEmoji;
    saveBuddyData();
    updateBuddyAppearance();
    showBuddyMessage('Your buddy has a new look! 🎨');
}
window.customizeBuddy = customizeBuddy;