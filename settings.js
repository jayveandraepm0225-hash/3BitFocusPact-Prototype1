// settings.js - User preferences and configuration

const SETTINGS_KEY = 'focuspact_settings';

const defaultSettings = {
    session: {
        defaultDuration: 50,
        inactivityWarning: 5,
        autoStartSoundscape: 'none'
    },
    appearance: {
        defaultTheme: 'default',
        fontSize: 'medium',
        reduceAnimations: true,
        soundEffects: true
    },
    notifications: {
        sessionReminders: true,
        streakNotifications: true,
        achievementUnlock: true
    },
    privacy: {
        analyticsTracking: true
    }
};

function loadSettings() {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
}

function saveSettings() {
    const settings = {
        session: {
            defaultDuration: parseInt(document.getElementById('default-duration').value),
            inactivityWarning: parseInt(document.getElementById('inactivity-warning').value),
            autoStartSoundscape: document.getElementById('auto-start-soundscape').value
        },
        appearance: {
            defaultTheme: document.getElementById('default-theme').value,
            fontSize: document.getElementById('font-size').value,
            reduceAnimations: document.getElementById('reduce-animations').checked,
            soundEffects: document.getElementById('sound-effects').checked
        },
        notifications: {
            sessionReminders: document.getElementById('session-reminders').checked,
            streakNotifications: document.getElementById('streak-notifications').checked,
            achievementUnlock: document.getElementById('achievement-unlock').checked
        },
        privacy: {
            analyticsTracking: document.getElementById('analytics-tracking').checked
        }
    };

    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

    // Apply settings immediately
    applySettings(settings);

    // Show success message
    showNotification('Settings saved successfully!', 'success');
}

function applySettings(settings) {
    // Apply font size
    document.documentElement.style.fontSize = {
        'small': '14px',
        'medium': '16px',
        'large': '18px'
    }[settings.appearance.fontSize] || '16px';

    // Apply theme
    const bgLayer = document.getElementById('bg-layer');
    if (bgLayer) {
        bgLayer.className = '';
        bgLayer.classList.add(`bg-${settings.appearance.defaultTheme}`);
    }

    // Apply animation preferences
    if (!settings.appearance.reduceAnimations) {
        document.documentElement.style.setProperty('--animation-duration', '0s');
    }

    // Store settings globally for other scripts to access
    window.focuspactSettings = settings;
}

function resetToDefaults() {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
        localStorage.removeItem(SETTINGS_KEY);
        populateSettingsForm(defaultSettings);
        applySettings(defaultSettings);
        showNotification('Settings reset to defaults!', 'info');
    }
}

function populateSettingsForm(settings) {
    // Session settings
    document.getElementById('default-duration').value = settings.session.defaultDuration;
    document.getElementById('inactivity-warning').value = settings.session.inactivityWarning;
    document.getElementById('auto-start-soundscape').value = settings.session.autoStartSoundscape;

    // Appearance settings
    document.getElementById('default-theme').value = settings.appearance.defaultTheme;
    document.getElementById('font-size').value = settings.appearance.fontSize;
    document.getElementById('reduce-animations').checked = settings.appearance.reduceAnimations;
    document.getElementById('sound-effects').checked = settings.appearance.soundEffects;

    // Notification settings
    document.getElementById('session-reminders').checked = settings.notifications.sessionReminders;
    document.getElementById('streak-notifications').checked = settings.notifications.streakNotifications;
    document.getElementById('achievement-unlock').checked = settings.notifications.achievementUnlock;

    // Privacy settings
    document.getElementById('analytics-tracking').checked = settings.privacy.analyticsTracking;
}

function exportData() {
    const data = {
        userData: JSON.parse(localStorage.getItem('focuspact_user_data') || '{}'),
        settings: loadSettings(),
        lockoutTime: localStorage.getItem('focuspact_lockout_time'),
        soundVolumes: JSON.parse(localStorage.getItem('focuspact_sound_volumes') || '{}'),
        lastSoundscape: localStorage.getItem('focuspact_last_soundscape')
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `focuspact-data-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showNotification('Data exported successfully!', 'success');
}

function clearAllData() {
    if (confirm('WARNING: This will permanently delete all your data including session history, achievements, and settings. This cannot be undone. Are you sure?')) {
        if (confirm('Are you absolutely sure? Type "DELETE" to confirm.')) {
            const confirmation = prompt('Type "DELETE" to confirm permanent data deletion:');
            if (confirmation === 'DELETE') {
                localStorage.clear();
                location.reload();
                showNotification('All data cleared!', 'warning');
            }
        }
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Initialize settings page
document.addEventListener('DOMContentLoaded', () => {
    const settings = loadSettings();
    populateSettingsForm(settings);
    applySettings(settings);
});