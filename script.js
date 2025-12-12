function safeLocalStorageGet(key, defaultValue = null) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
        console.warn('localStorage access failed:', e);
        return defaultValue;
    }
}

function safeLocalStorageSet(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.warn('localStorage save failed:', e);
    }
}

const LOCKOUT_KEY = 'focuspact_lockout_time';
const SESSION_ACTIVE_KEY = 'focuspact_session_active';

function checkLockout() {
    const lockoutTime = safeLocalStorageGet(LOCKOUT_KEY);
    if (!lockoutTime) {
        // Also check for ban/lockout from being reported
        checkUserBanStatus();
        return false;
    }

    const now = Date.now();
    if (now < parseInt(lockoutTime)) {
        const remaining = Math.ceil((parseInt(lockoutTime) - now) / 1000 / 60);
        showLockoutScreen(remaining);
        return true;
    } else {
        safeLocalStorageSet(LOCKOUT_KEY, null);
        checkUserBanStatus();
        return false;
    }
}

function checkUserBanStatus() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!users[currentUser]) return;
    
    const userRecord = users[currentUser];
    const now = Date.now();
    
    // Check if permanently banned
    if (userRecord.banned && userRecord.bannedUntil) {
        const bannedUntil = new Date(userRecord.bannedUntil).getTime();
        if (now < bannedUntil) {
            showBanScreen(userRecord.bannedUntil);
            return true;
        } else {
            // Ban expired
            userRecord.banned = false;
            userRecord.bannedUntil = null;
            safeLocalStorageSet('users', users);
        }
    }
    
    // Check if temporarily locked out
    if (userRecord.lockedOut && userRecord.lockoutUntil) {
        const lockoutUntil = new Date(userRecord.lockoutUntil).getTime();
        if (now < lockoutUntil) {
            const remaining = Math.ceil((lockoutUntil - now) / 1000 / 60);
            showLockoutScreen(remaining);
            return true;
        } else {
            // Lockout expired
            userRecord.lockedOut = false;
            userRecord.lockoutUntil = null;
            safeLocalStorageSet('users', users);
        }
    }
    
    return false;
}

function showBanScreen(bannedUntil) {
    const setupPhase = document.getElementById('setup-phase');
    const date = new Date(bannedUntil);
    const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    
    if (setupPhase) {
        setupPhase.innerHTML = `
            <div style="text-align: center; padding: 40px;">
                <h2 style="color: var(--danger); font-family: var(--font-head); margin-bottom: 20px;">🚫 Account Suspended</h2>
                <p style="font-size: 1.1rem; margin-bottom: 30px;">Your account has been suspended due to multiple reports.</p>
                <div style="background: rgba(255, 75, 75, 0.1); border: 1px solid var(--danger); padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p style="color: var(--text-main); margin: 10px 0;"><strong>Suspension Until:</strong> ${dateStr}</p>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 10px;">You can appeal this decision by contacting support.</p>
                </div>
                <a href="index.html" class="btn-primary" style="margin-top: 20px;">Back to Library</a>
            </div>
        `;
    }
}

function applyLockout() {
    const thirtyMinutesMs = 30 * 60 * 1000;
    safeLocalStorageSet(LOCKOUT_KEY, Date.now() + thirtyMinutesMs);
}

function showLockoutScreen(minutesRemaining) {
    const setupPhase = document.getElementById('setup-phase');
    if (setupPhase) {
        setupPhase.innerHTML = `
            <div style="text-align: center; padding: 40px;">
                <h2 style="color: var(--danger); font-family: var(--font-head); margin-bottom: 20px;">⏸️ Time-Out in Effect</h2>
                <p style="font-size: 1.1rem; margin-bottom: 30px;">You broke the pact. Account locked for:</p>
                <div style="font-size: 3rem; font-family: 'Courier New'; color: var(--gold); margin: 20px 0;">${minutesRemaining}:00</div>
                <p style="color: var(--text-muted); font-size: 0.9rem;">Return to the library when your time is served.</p>
                <a href="index.html" class="btn-primary" style="margin-top: 20px;">Back to Library</a>
            </div>
        `;
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        checkLockout();
        checkUserAuthentication();
    });
} else {
    checkLockout();
    checkUserAuthentication();
}

function checkUserAuthentication() {
    // Check if on session page
    if (window.location.pathname.includes('session.html') || document.querySelector('.session-mode')) {
        const currentUser = safeLocalStorageGet('currentUser');
        if (!currentUser) {
            alert('You must sign in to start a session.');
            window.location.href = 'signin.html';
        }
    }
}

const bgLayer = document.getElementById('bg-layer');
const themeBtn = document.getElementById('theme-btn');
const themeModal = document.getElementById('theme-modal');
const closeTheme = document.getElementById('close-theme');

if (themeBtn) {
    themeBtn.addEventListener('click', () => themeModal.classList.remove('hidden'));
    closeTheme.addEventListener('click', () => themeModal.classList.add('hidden'));
}

function changeBg(type) {
    bgLayer.className = ''; 
    bgLayer.classList.add(`bg-${type}`);
    if(themeModal) themeModal.classList.add('hidden');
}

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.scroll-reveal').forEach((el) => observer.observe(el));

let timerInterval;
let sessionActive = false;
let sessionStartTime = 0;
let sessionDuration = 0;
let inactivityTimeout;
let inactivityWarningShown = false;
let sessionCooldown = 0;
let peerConnection;
let localStream;
let remoteStream;
let isInitiator = false;
let partnerVideoConsent = false;
let myVideoConsent = false;
let currentPartnerId = null;
let isRemoteVideoBlurred = true;
let canvasContext = null;
let animationFrameId = null;

function setupTabLeaveDetection() {

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && sessionActive) {
            console.warn('User left tab during session');
        }
    });
    
    
    window.addEventListener('beforeunload', (e) => {
        if (sessionActive) {
            e.preventDefault();
            e.returnValue = 'You will be penalized for breaking the pact.';
            flagSessionBroken();
            return 'You will be penalized for breaking the pact.';
        }
    });
}

function setupInactivityDetection() {
    const resetInactivity = () => {
        clearTimeout(inactivityTimeout);
        inactivityWarningShown = false;
        inactivityTimeout = setTimeout(() => {
            if (sessionActive && !inactivityWarningShown) {
                inactivityWarningShown = true;
                const warning = document.createElement('div');
                warning.className = 'inactivity-warning';
                warning.innerHTML = `
                    <div style="text-align: center;">
                        <p style="color: var(--danger); font-weight: bold; margin-bottom: 10px;">⚠️ Inactivity Detected</p>
                        <p style="font-size: 0.9rem; color: var(--text-muted);">Keep working or your session will be flagged.</p>
                    </div>
                `;
                document.body.appendChild(warning);
                setTimeout(() => warning.remove(), 3000);
                setTimeout(() => {
                    if (sessionActive && inactivityWarningShown) {
                        flagSessionBroken('inactivity');
                    }
                }, 5000);
            }
        }, 5 * 60 * 1000); // 5 minute warning
    };
    
    ['keydown', 'mousemove', 'click', 'scroll'].forEach(event => {
        document.addEventListener(event, resetInactivity);
    });
    
    resetInactivity();
}

function flagSessionBroken(reason = 'abandoned') {
    if (!sessionActive) return;

    sessionActive = false;
    clearInterval(timerInterval);
    clearTimeout(inactivityTimeout);
    safeLocalStorageSet(SESSION_ACTIVE_KEY, null);
    stopMotivationalQuotes();

    // Apply penalties: XP loss, reputation loss, streak reset
    applyPenalty(reason);
    
    applyLockout();

    alert(`Pact Broken (${reason}). Account flagged for 30 minutes.\n\nPenalties Applied:\n-50 XP\n-10 Reputation\nStreak Reset`);
    location.href = 'index.html';
}

function startTimer(seconds) {
    let timeLeft = seconds;
    let totalTime = seconds;
    const timerDisplay = document.getElementById('timer');
    const progressCircle = document.getElementById('progress-circle');

    // Initialize progress ring
    if (progressCircle) {
        const circumference = 2 * Math.PI * 54; // radius = 54
        progressCircle.style.strokeDasharray = circumference;
        progressCircle.style.strokeDashoffset = circumference;
    }

    // Start motivational quotes rotation
    startMotivationalQuotes();

    timerInterval = setInterval(() => {
        if(timeLeft <= 0) {
            clearInterval(timerInterval);
            timerDisplay.textContent = "00:00";
            sessionActive = false;
            safeLocalStorageSet(SESSION_ACTIVE_KEY, null);
            showCompletionScreen();
        } else {
            timeLeft--;
            let mins = Math.floor(timeLeft / 60);
            let secs = timeLeft % 60;
            mins = mins < 10 ? "0" + mins : mins;
            secs = secs < 10 ? "0" + secs : secs;
            timerDisplay.textContent = `${mins}:${secs}`;

            // Update progress ring
            if (progressCircle) {
                const progress = (totalTime - timeLeft) / totalTime;
                const circumference = 2 * Math.PI * 54;
                const offset = circumference - (progress * circumference);
                progressCircle.style.strokeDashoffset = offset;
            }
        }
    }, 1000);
}

function showCompletionScreen() {
    const activePhase = document.getElementById('active-phase');

    // Stop motivational quotes
    stopMotivationalQuotes();

    // Record session completion
    recordSessionCompletion();
    
    // Award XP and check for achievements
    const sessionMinutes = Math.floor(sessionDuration / 60);
    const totalXPEarned = awardSessionXP(sessionMinutes);

    // Get session stats from current user
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    const userProfile = users[currentUser] || {};
    const totalSessions = userProfile.stats ? userProfile.stats.sessions : 1;

    activePhase.innerHTML = `
        <div style="text-align: center;">
            <h2 style="font-family: var(--font-head); margin-bottom: 20px; color: var(--gold);">✓ Pact Fulfilled</h2>
            <p style="font-size: 2rem; font-family: 'Courier New'; margin: 20px 0; color: var(--gold);">Session Complete</p>
            <p style="color: var(--text-muted); margin-bottom: 10px;">You honored the pact</p>

            <div style="background: rgba(255,255,255,0.05); padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid var(--glass-border);">
                <div style="display: flex; justify-content: space-around; margin-bottom: 15px;">
                    <div style="text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: bold; color: var(--gold);">${sessionMinutes}</div>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">Minutes Focused</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: bold; color: var(--gold);">${totalSessions}</div>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">Total Sessions</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: bold; color: #4bffb5;">+${totalXPEarned}</div>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">XP Earned</div>
                    </div>
                </div>
                <p style="font-size: 0.9rem; color: var(--text-muted);">Your partner also completed the session.</p>
                <p style="color: var(--gold); font-weight: bold; margin-top: 10px;">Mutual commitment achieved</p>
            </div>

            <button onclick="location.href='index.html'" class="btn-primary" style="margin-top: 20px;">Back to Library</button>
            <button onclick="location.href='dashboard.html'" class="btn-text" style="margin-top: 10px;">View Dashboard</button>
            <button onclick="location.href='study-buddy.html?session_complete=true'" class="btn-text" style="margin-top: 10px;">Check on Buddy</button>
            <button onclick="resetSessionUI()" class="btn-text" style="margin-top: 10px;">Start Another</button>
        </div>
    `;
}

function resetSessionUI() {
    document.getElementById('active-phase').classList.add('hidden');
    document.getElementById('setup-phase').classList.remove('hidden');
    document.getElementById('setup-phase').innerHTML = `
        <h2 style="font-family: var(--font-head);">Define Objective</h2>
        <div class="input-group">
            <label>I will focus on:</label>
            <input type="text" id="task-input" placeholder="e.g. Calculus Chapter 4 Problem Set">
        </div>
        <div class="input-group">
            <label>Duration:</label>
            <select id="duration-select">
                <option value="25">25 Minutes (Pomodoro)</option>
                <option value="50" selected>50 Minutes (Deep Work)</option>
            </select>
        </div>
        <button id="start-btn" onclick="startSession()">Commit to Pact</button>
        <p class="disclaimer">By clicking, you agree to the <a href="rules.html" target="_blank">Code of Conduct</a>.</p>
    `;
}

function recordSessionCompletion() {
    const data = safeLocalStorageGet('focuspact_user_data', {});

    // Initialize data structure
    if (!data.sessions) data.sessions = [];
    if (!data.stats) data.stats = { totalSessions: 0, totalHours: 0, currentStreak: 0, bestStreak: 0 };

    // Add new session
    const sessionData = {
        date: new Date().toISOString(),
        duration: sessionDuration,
        task: document.getElementById('task-display').textContent,
        completed: true
    };

    data.sessions.push(sessionData);

    data.stats.totalSessions += 1;
    data.stats.totalHours += sessionDuration;

    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    const recentSessions = data.sessions.slice(-2);
    if (recentSessions.length >= 2) {
        const lastSessionDate = new Date(recentSessions[recentSessions.length - 2].date).toDateString();
        if (lastSessionDate === yesterday || lastSessionDate === today) {
            data.stats.currentStreak += 1;
        } else {
            data.stats.currentStreak = 1;
        }
    } else {
        data.stats.currentStreak = 1;
    }

    if (data.stats.currentStreak > data.stats.bestStreak) {
        data.stats.bestStreak = data.stats.currentStreak;
    }

    safeLocalStorageSet('focuspact_user_data', data);

    if (window.focusEnergyNetwork) {
        window.focusEnergyNetwork.updatePersonalContribution(sessionDuration);
        window.focusEnergyNetwork.updateStreak(data.stats.currentStreak);
    }
}

function sendEmoji(emoji) {

    showEmojiNotification(emoji, 'sent', 'You sent encouragement!');

   
    const delay = 2000 + Math.random() * 3000;
    setTimeout(() => {
        simulatePartnerResponse(emoji);
    }, delay);
}

function simulatePartnerResponse(sentEmoji) {

    const responses = {
        '💪': ['🔥', '💪', '🎯'],
        '🔥': ['⚡', '🔥', '💪'],
        '🎯': ['💪', '🎯', '🌟'],
        '⚡': ['🔥', '⚡', '💪'],
        '🌟': ['🌟', '💪', '🙌'],
        '🙌': ['🙌', '💪', '🌟']
    };

    const possibleResponses = responses[sentEmoji] || ['💪', '🔥', '🎯'];
    const partnerEmoji = possibleResponses[Math.floor(Math.random() * possibleResponses.length)];

    const messages = [
        'Thanks for the boost!',
        'Feeling motivated!',
        'Let\'s crush this!',
        'Great energy!',
        'You got this!',
        'Mutual focus power!'
    ];

    const message = messages[Math.floor(Math.random() * messages.length)];
    showEmojiNotification(partnerEmoji, 'received', `Partner: ${message}`);
}

function showEmojiNotification(emoji, type, message) {
    const container = document.getElementById('emoji-notifications');
    if (!container) return;

    const notification = document.createElement('div');
    notification.className = `emoji-notification ${type}`;
    notification.innerHTML = `${emoji} ${message}`;

    container.appendChild(notification);

    setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 500);
    }, 4000);

    const notifications = container.children;
    if (notifications.length > 3) {
        notifications[0].classList.add('fade-out');
        setTimeout(() => {
            if (notifications[0].parentNode) {
                notifications[0].parentNode.removeChild(notifications[0]);
            }
        }, 500);
    }
}

function addButtonLoadingState(button) {
    button.classList.add('btn-loading');
    button.disabled = true;
}

function removeButtonLoadingState(button) {
    button.classList.remove('btn-loading');
    button.disabled = false;
}

function startSession() {
    const startBtn = document.getElementById('start-btn');
    const taskInput = document.getElementById('task-input');

    if (!taskInput.value.trim()) {
        alert('Please enter what you will focus on.');
        return;
    }

    addButtonLoadingState(startBtn);

    setTimeout(() => {
        removeButtonLoadingState(startBtn);
        startSessionActual();
    }, 800);
}

function proceedToSetup() {
    const checkbox = document.getElementById('code-conduct-checkbox');
    if (!checkbox.checked) {
        alert('You must accept the Code of Conduct to proceed.');
        return;
    }
    document.getElementById('code-conduct-phase').classList.add('hidden');
    document.getElementById('setup-phase').classList.remove('hidden');
}

window.addEventListener('DOMContentLoaded', () => {
    const checkbox = document.getElementById('code-conduct-checkbox');
    const proceedBtn = document.getElementById('proceed-btn');
    if (checkbox && proceedBtn) {
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                proceedBtn.disabled = false;
                proceedBtn.style.opacity = '1';
                proceedBtn.style.cursor = 'pointer';
            } else {
                proceedBtn.disabled = true;
                proceedBtn.style.opacity = '0.5';
                proceedBtn.style.cursor = 'not-allowed';
            }
        });
    }
});

function startSessionActual() {
    const taskInput = document.getElementById('task-input').value;
    const duration = document.getElementById('duration-select').value;
    const partnerName = document.getElementById('partner-name');
    const currentUser = safeLocalStorageGet('currentUser');

    if(taskInput.trim() === "") {
        alert("Please define your objective first.");
        return;
    }

    sessionActive = true;
    sessionDuration = duration * 60;
    sessionStartTime = Date.now();
    safeLocalStorageSet(SESSION_ACTIVE_KEY, {start: sessionStartTime, duration: sessionDuration, task: taskInput});

    document.getElementById('setup-phase').classList.add('hidden');
    document.getElementById('active-phase').classList.remove('hidden');
    document.getElementById('task-display').textContent = taskInput;
    
    // Display logged in user
    const userInfoElement = document.getElementById('logged-user-info');
    if (userInfoElement && currentUser) {
        userInfoElement.textContent = `👤 ${currentUser}`;
    }
    
    // Display user's name in video label
    const yourNameLabel = document.getElementById('your-name-label');
    if (yourNameLabel && currentUser) {
        yourNameLabel.textContent = currentUser;
    }

    const statusText = document.querySelector('.status-text');
    statusText.textContent = "Scanning University Network...";

    const matchDelay = 5000 + Math.random() * 10000; // 5-15 seconds
    setTimeout(() => {
        if (!sessionActive) return; // User left during matching

        statusText.style.display = 'none';
        document.getElementById('partner-info').classList.remove('hidden');

        const universities = ['Harvard', 'MIT', 'Stanford', 'Oxford', 'Cambridge', 'Tokyo U', 'Berkeley', 'Yale'];
        const randomUniv = universities[Math.floor(Math.random() * universities.length)];
        const randomId = Math.floor(Math.random() * 10000);

        currentPartnerId = `User_${randomId}_${randomUniv}`;
        partnerName.textContent = `Live (${currentPartnerId})`;
        partnerName.style.color = "#4bffb5";
        
        // Display partner name in video label
        const partnerNameLabel = document.getElementById('partner-name-label');
        if (partnerNameLabel) {
            partnerNameLabel.textContent = currentPartnerId;
        }

        document.getElementById('consent-phase').classList.remove('hidden');
    }, matchDelay);
}

const motivationalQuotes = [
    "\"The only way to do great work is to love what you do.\" - Steve Jobs",
    "\"Focus is the art of knowing what to ignore.\" - James Clear",
    "\"Productivity is never an accident. It is always the result of a commitment.\" - Paul J. Meyer",
    "\"The future depends on what you do today.\" - Mahatma Gandhi",
    "\"Success is the sum of small efforts, repeated day in and day out.\" - Robert Collier",
    "\"You miss 100% of the shots you don't take.\" - Wayne Gretzky",
    "\"The best time to plant a tree was 20 years ago. The second best time is now.\" - Chinese Proverb",
    "\"Don't watch the clock; do what it does. Keep going.\" - Sam Levenson",
    "\"The secret of your future is hidden in your daily routine.\" - Mike Murdock",
    "\"Small daily improvements are the key to staggering results.\" - James Clear",
    "\"The mind is everything. What you think you become.\" - Buddha",
    "\"Believe you can and you're halfway there.\" - Theodore Roosevelt",
    "\"The way to get started is to quit talking and begin doing.\" - Walt Disney",
    "\"Your time is limited, so don't waste it living someone else's life.\" - Steve Jobs",
    "\"The only limit to our realization of tomorrow will be our doubts of today.\" - Franklin D. Roosevelt"
];

let quoteInterval;

function startMotivationalQuotes() {
    const quoteElement = document.getElementById('motivation-quote');
    if (!quoteElement) return;

    let currentQuoteIndex = 0;

    quoteElement.textContent = motivationalQuotes[currentQuoteIndex];

    quoteInterval = setInterval(() => {
        currentQuoteIndex = (currentQuoteIndex + 1) % motivationalQuotes.length;
        quoteElement.textContent = motivationalQuotes[currentQuoteIndex];
    }, 120000); // 2 minutes
}

function stopMotivationalQuotes() {
    if (quoteInterval) {
        clearInterval(quoteInterval);
    }
}

function abortSession() {
    if (confirm('Are you sure you want to break the pact? This will apply a 30-minute penalty.')) {
        flagSessionBroken('abandoned');
    }
}

function resetSessionUI() {
    location.reload();
}

function allowPartnerCamera() {
    myVideoConsent = true;
    document.getElementById('consent-phase').classList.add('hidden');
    document.getElementById('camera-active').classList.remove('hidden');
    document.getElementById('partner-info').classList.add('hidden');
    
    // Request local camera
    navigator.mediaDevices.getUserMedia({video: {width: 1280, height: 720}, audio: false})
        .then(stream => {
            localStream = stream;
            const localVideo = document.getElementById('local-video');
            localVideo.srcObject = stream;
            
            // Initialize peer connection
            initializePeerConnection();
            
            // Simulate partner accepting camera after delay
            setTimeout(() => {
                partnerVideoConsent = true;
                simulateRemoteStream();
            }, 2000 + Math.random() * 2000);
            
            startTimer(sessionDuration);
            setupInactivityDetection();
            setupTabLeaveDetection();
        })
        .catch(err => {
            console.error('Camera access failed:', err);
            alert('Camera access required for session. Please allow camera permissions.');
            denyPartnerCamera();
        });
}

function denyPartnerCamera() {
    alert('Camera access required to continue with the session.');
    sessionActive = false;
    clearInterval(timerInterval);
    clearTimeout(inactivityTimeout);
    safeLocalStorageSet(SESSION_ACTIVE_KEY, null);
    stopMotivationalQuotes();
    location.href = 'session.html';
}

function allowCamera() {
    // Legacy function - call new function
    allowPartnerCamera();
}

function denyCamera() {
    // Legacy function - call new function
    denyPartnerCamera();
}

function initializePeerConnection() {
    peerConnection = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    
    // Add local stream tracks
    if (localStream) {
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
    }
    
    // Handle incoming remote streams
    peerConnection.ontrack = (event) => {
        console.log('Remote track received:', event.track.kind);
        if (event.streams && event.streams[0]) {
            remoteStream = event.streams[0];
            attachRemoteStream(remoteStream);
        }
    };
    
    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            // In a real app, send this to signaling server
            console.log('ICE Candidate:', event.candidate);
        }
    };
    
    // Handle connection state changes
    peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
    };
}

function attachRemoteStream(stream) {
    const remoteVideo = document.getElementById('remote-video');
    if (remoteVideo && stream) {
        remoteVideo.srcObject = stream;
        // Show partner consent dialog
        document.getElementById('partner-consent-dialog').classList.remove('hidden');
    }
}

function applyBlurToRemoteVideo() {
    const canvas = document.getElementById('blur-canvas');
    const remoteVideo = document.getElementById('remote-video');
    
    if (!canvas || !remoteVideo) return;
    
    canvas.width = remoteVideo.videoWidth || 1280;
    canvas.height = remoteVideo.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    
    const applyBlur = () => {
        if (remoteVideo.readyState === remoteVideo.HAVE_ENOUGH_DATA) {
            ctx.drawImage(remoteVideo, 0, 0, canvas.width, canvas.height);
            
            // Apply reduced blur filter (8px for partial visibility, user still recognizable)
            ctx.filter = 'blur(8px)';
            ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height);
            ctx.filter = 'none';
        }
        
        if (isRemoteVideoBlurred) {
            animationFrameId = requestAnimationFrame(applyBlur);
        }
    };
    
    canvas.classList.remove('hidden');
    applyBlur();
}

function stopBlurEffect() {
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    const canvas = document.getElementById('blur-canvas');
    if (canvas) {
        canvas.classList.add('hidden');
    }
}

function confirmPartnerVideo() {
    isRemoteVideoBlurred = false;
    const blurOverlay = document.getElementById('partner-blur-overlay');
    const consentDialog = document.getElementById('partner-consent-dialog');
    const remoteVideo = document.getElementById('remote-video');
    const toggleBtn = document.getElementById('toggle-blur-btn');
    
    if (blurOverlay) {
        blurOverlay.classList.remove('active');
        blurOverlay.classList.add('inactive');
    }
    
    if (consentDialog) {
        consentDialog.classList.add('hidden');
    }
    
    // Show remote video normally
    if (remoteVideo) {
        remoteVideo.style.opacity = '1';
    }
    
    // Show toggle button so user can re-blur if they want
    if (toggleBtn) {
        toggleBtn.classList.remove('hidden');
        toggleBtn.textContent = '🔒 Blur';
        toggleBtn.onclick = toggleVideoBlur;
    }
    
    stopBlurEffect();
    
    // Log consent for safety purposes
    logVideoConsent(true);
}

function toggleVideoBlur() {
    const toggleBtn = document.getElementById('toggle-blur-btn');
    
    if (isRemoteVideoBlurred) {
        // Currently blurred - asking to unblur
        if (confirm('Are you sure you want to unblur your study partner\'s camera?')) {
            isRemoteVideoBlurred = false;
            const blurOverlay = document.getElementById('partner-blur-overlay');
            if (blurOverlay) {
                blurOverlay.classList.remove('active');
                blurOverlay.classList.add('inactive');
            }
            if (toggleBtn) {
                toggleBtn.innerHTML = '🔒 Blur';
            }
            stopBlurEffect();
        }
    } else {
        // Currently unblurred - asking to blur
        if (confirm('Are you sure you want to blur your study partner\'s camera again?')) {
            isRemoteVideoBlurred = true;
            const blurOverlay = document.getElementById('partner-blur-overlay');
            if (blurOverlay) {
                blurOverlay.classList.add('active');
                blurOverlay.classList.remove('inactive');
            }
            if (toggleBtn) {
                toggleBtn.innerHTML = '🔓 Unblur';
            }
            applyBlurToRemoteVideo();
        }
    }
}

function rejectPartnerVideo() {
    isRemoteVideoBlurred = true;
    const consentDialog = document.getElementById('partner-consent-dialog');
    const blurOverlay = document.getElementById('partner-blur-overlay');
    const toggleBtn = document.getElementById('toggle-blur-btn');
    
    if (consentDialog) {
        consentDialog.classList.add('hidden');
    }
    
    if (blurOverlay) {
        blurOverlay.classList.add('active');
    }
    
    // Show toggle button so user can unblur later if they want
    if (toggleBtn) {
        toggleBtn.classList.remove('hidden');
        toggleBtn.textContent = '🔓 Unblur';
        toggleBtn.onclick = toggleVideoBlur;
    }
    
    applyBlurToRemoteVideo();
    logVideoConsent(false);
}

function simulateRemoteStream() {
    // This simulates receiving a remote stream from partner
    // In a real implementation, this would come from WebRTC signaling
    const remoteVideo = document.getElementById('remote-video');
    
    if (!remoteVideo) return;
    
    // Try to access a test stream or use canvas
    try {
        navigator.mediaDevices.getUserMedia({video: {width: 1280, height: 720}, audio: false})
            .then(stream => {
                remoteStream = stream;
                remoteVideo.srcObject = stream;
                
                // Show consent dialog with initial blur
                document.getElementById('partner-consent-dialog').classList.remove('hidden');
                const blurOverlay = document.getElementById('partner-blur-overlay');
                if (blurOverlay) {
                    blurOverlay.classList.add('active');
                }
                applyBlurToRemoteVideo();
            })
            .catch(err => {
                console.error('Could not get second camera:', err);
                // Fallback: Show placeholder
                showRemoteStreamPlaceholder();
            });
    } catch (err) {
        console.error('Error simulating remote stream:', err);
        showRemoteStreamPlaceholder();
    }
}

function showRemoteStreamPlaceholder() {
    const remoteVideo = document.getElementById('remote-video');
    const canvas = document.getElementById('blur-canvas');
    
    if (canvas) {
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext('2d');
        
        // Draw blurred placeholder
        ctx.fillStyle = 'rgba(100, 100, 100, 0.5)';
        ctx.fillRect(0, 0, 1280, 720);
        ctx.fillStyle = 'rgba(200, 200, 200, 0.7)';
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Partner Camera Feed (Blurred)', 640, 350);
        
        canvas.classList.remove('hidden');
    }
    
    if (remoteVideo) {
        remoteVideo.style.display = 'none';
    }
    
    document.getElementById('partner-consent-dialog').classList.remove('hidden');
}

function logVideoConsent(consented) {
    const userData = safeLocalStorageGet('focuspact_user_data', {});
    if (!userData.videoConsentLog) {
        userData.videoConsentLog = [];
    }
    
    userData.videoConsentLog.push({
        timestamp: new Date().toISOString(),
        partnerId: currentPartnerId,
        consented: consented
    });
    
    safeLocalStorageSet('focuspact_user_data', userData);
}

function addStudyBuddy() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) {
        alert('You must be logged in to add a study buddy.');
        return;
    }
    
    // Get partner from session
    const partnerNameLabel = document.getElementById('partner-name-label');
    const partnerName = partnerNameLabel ? partnerNameLabel.textContent : null;
    
    if (!partnerName || partnerName === 'Partner') {
        alert('No active study partner to add. Start a session first!');
        return;
    }
    
    // Verify partner exists
    if (!users[partnerName]) {
        alert('Study partner not found in system.');
        return;
    }
    
    // Check if already buddies
    if (users[currentUser].studyBuddies && users[currentUser].studyBuddies.includes(partnerName)) {
        alert('Already study buddies with ' + partnerName + '!');
        return;
    }
    
    // Add to current user's buddy list
    if (!users[currentUser].studyBuddies) users[currentUser].studyBuddies = [];
    users[currentUser].studyBuddies.push(partnerName);
    
    // Add current user to partner's buddy list
    if (!users[partnerName].studyBuddies) users[partnerName].studyBuddies = [];
    if (!users[partnerName].studyBuddies.includes(currentUser)) {
        users[partnerName].studyBuddies.push(currentUser);
    }
    
    safeLocalStorageSet('users', users);
    alert('🎉 ' + partnerName + ' added as study buddy!');
}

function reportUser() {
    const dialog = document.createElement('div');
    dialog.className = 'report-dialog-overlay';
    dialog.innerHTML = `
        <div class="report-dialog-content">
            <h3>Report User</h3>
            <form id="report-form">
                <div class="form-group">
                    <label>Reason for Report:</label>
                    <select id="report-reason" required>
                        <option value="">-- Select a reason --</option>
                        <option value="explicit_content">Explicit Content</option>
                        <option value="harassment">Harassment</option>
                        <option value="abandonment">Session Abandonment</option>
                        <option value="inappropriate_behavior">Inappropriate Behavior</option>
                        <option value="other">Other</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Additional Details:</label>
                    <textarea id="report-details" placeholder="Describe what happened..." rows="4"></textarea>
                </div>
                <div class="form-group">
                    <label>
                        <input type="checkbox" id="report-confirm" required>
                        I confirm this report is accurate and not malicious
                    </label>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn-danger">Submit Report</button>
                    <button type="button" class="btn-secondary" onclick="closeReportDialog()">Cancel</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(dialog);
    
    document.getElementById('report-form').addEventListener('submit', (e) => {
        e.preventDefault();
        submitReport();
    });
}

function submitReport() {
    const reason = document.getElementById('report-reason').value;
    const details = document.getElementById('report-details').value;
    const confirm = document.getElementById('report-confirm').checked;
    
    if (!reason || !confirm) {
        alert('Please complete all required fields.');
        return;
    }
    
    // Get user data
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!users[currentPartnerId]) {
        users[currentPartnerId] = { offenses: 0, blocked: [], blockedBy: [] };
    }
    
    // Create report record
    const report = {
        id: Math.random().toString(36).substr(2, 9),
        reportedUser: currentPartnerId,
        reportingUser: currentUser,
        reason: reason,
        details: details,
        timestamp: new Date().toISOString(),
        sessionId: sessionStartTime
    };
    
    // Store report
    let reports = safeLocalStorageGet('focuspact_reports', []);
    reports.push(report);
    safeLocalStorageSet('focuspact_reports', reports);
    
    // Increment offenses for reported user
    users[currentPartnerId].offenses = (users[currentPartnerId].offenses || 0) + 1;
    
    // Apply penalties based on offense count
    const offenseCount = users[currentPartnerId].offenses;
    if (offenseCount >= 3) {
        users[currentPartnerId].banned = true;
        users[currentPartnerId].bannedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 day ban
    } else if (offenseCount >= 2) {
        users[currentPartnerId].lockedOut = true;
        users[currentPartnerId].lockoutUntil = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour lockout
    }
    
    safeLocalStorageSet('users', users);
    
    // End session without penalty for reporter
    endSessionWithoutPenalty('reported_user');
}

function blockUser() {
    if (!confirm('Are you sure you want to block this user? This will end the session immediately with no penalty.')) {
        return;
    }
    
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    const partnerName = document.getElementById('partner-name-label')?.textContent;
    
    if (!currentUser || !users[currentUser]) {
        alert('User not found.');
        return;
    }
    
    // Add to blocked list
    if (!users[currentUser].blockedUsers) {
        users[currentUser].blockedUsers = [];
    }
    if (!users[currentUser].blockedUsers.includes(partnerName)) {
        users[currentUser].blockedUsers.push(partnerName);
    }
    
    safeLocalStorageSet('users', users);
    
    // End session without penalty
    endSessionWithoutPenalty();
}

function endSessionWithoutPenalty() {
    if (!sessionActive) return;

    sessionActive = false;
    clearInterval(timerInterval);
    clearTimeout(inactivityTimeout);
    safeLocalStorageSet(SESSION_ACTIVE_KEY, null);
    stopMotivationalQuotes();

    // NO PENALTY APPLIED - User blocked improper content
    alert('User blocked. Session ended. No penalty applied.');
    location.href = 'index.html';
}

function endSessionWithoutPenalty(reason) {
    sessionActive = false;
    clearInterval(timerInterval);
    clearTimeout(inactivityTimeout);
    safeLocalStorageSet(SESSION_ACTIVE_KEY, null);
    stopMotivationalQuotes();
    
    // Stop all media streams
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
    }
    if (remoteStream) {
        remoteStream.getTracks().forEach(track => track.stop());
    }
    if (peerConnection) {
        peerConnection.close();
    }
    
    // Stop blur animation
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }
    
    // Show completion message
    const message = reason === 'reported_user' 
        ? 'User reported successfully. Session ended without penalty.' 
        : 'User blocked. Session ended without penalty.';
    
    alert(message);
    location.href = 'session.html';
}

function closeReportDialog() {
    const overlay = document.querySelector('.report-dialog-overlay');
    if (overlay) {
        overlay.remove();
    }
}

function reportExplicit() {
    // Legacy function
    reportUser();
}

function checkCooldown() {
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        if (Date.now() < sessionCooldown) {
            startBtn.disabled = true;
            const remaining = Math.ceil((sessionCooldown - Date.now()) / 1000);
            startBtn.textContent = `Cooldown: ${remaining}s`;
            setTimeout(checkCooldown, 1000);
        } else {
            startBtn.disabled = false;
            startBtn.textContent = 'Commit to Pact';
        }
    }
}

document.addEventListener('DOMContentLoaded', checkCooldown);

function showTab(tab) {
    document.getElementById('signin-tab').classList.remove('active');
    document.getElementById('signup-tab').classList.remove('active');
    document.getElementById(tab + '-tab').classList.add('active');
}

document.addEventListener('DOMContentLoaded', function() {
    const signinForm = document.getElementById('signin-form');
    if (signinForm) {
        signinForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const username = document.getElementById('signin-username').value;
            const password = document.getElementById('signin-password').value;
            signIn(username, password);
        });
    }

    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const username = document.getElementById('signup-username').value;
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            signUp(username, email, password);
        });
    }
});

function signIn(username, password) {
    const users = safeLocalStorageGet('users', {});
    if (users[username] && users[username].password === password) {
        safeLocalStorageSet('currentUser', username);
        alert('Signed in successfully!');
        location.href = 'index.html';
    } else {
        alert('Invalid username or password.');
    }
}

function signUp(username, email, password) {
    const users = safeLocalStorageGet('users', {});
    
    // Validate username against explicit content
    if (!isUsernameAppropriate(username)) {
        alert('Username contains inappropriate content. Please choose a different username.');
        return;
    }
    
    if (users[username]) {
        alert('Username already exists.');
    } else {
        users[username] = { 
            password, 
            email, 
            offenses: 0, 
            banned: false,
            bio: 'New to FocusPact!',
            studyBuddies: [],
            colleagues: [],
            reputationScore: 100,
            sessionsCompleted: 0,
            totalFocusHours: 0,
            currentStreak: 0,
            achievements: [],
            rewards: { xp: 0, badges: [], totalReward: 0 }
        };
        safeLocalStorageSet('users', users);
        safeLocalStorageSet('currentUser', username);
        safeLocalStorageSet('focuspact_reward_system', {
            dailyBonus: 0,
            lastSessionDate: null,
            totalXPEarned: 0,
            streakBonus: 0
        });
        alert('Signed up successfully!');
        location.href = 'index.html';
    }
}

function isUsernameAppropriate(username) {
    const lowerUsername = username.toLowerCase();
    
    // List of inappropriate words/patterns to block
    const blockedWords = [
        'hell', 'damn', 'crap', 'fuck', 'shit', 'ass', 'bitch', 'dick', 'cock', 
        'pussy', 'whore', 'slut', 'nigga', 'nigger', 'fag', 'faggot', 'piss',
        'sex', 'porn', 'xxx', 'nazi', 'hitler', 'rape', 'kill', 'death', 'suicide',
        'drugs', 'cocaine', 'heroin', 'weed', 'marijuana'
    ];
    
    // Check for blocked words
    for (let word of blockedWords) {
        if (lowerUsername.includes(word)) {
            return false;
        }
    }
    
    // Check for minimum length
    if (username.length < 3) {
        return false;
    }
    
    // Check for only alphanumeric and underscore
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        return false;
    }
    
    return true;
}

function createRoom() {
    const roomId = Math.random().toString(36).substr(2, 9);
    document.getElementById('room-id-display').textContent = roomId;
    document.getElementById('room-info').classList.remove('hidden');
    isInitiator = true;
    
    // Store room info locally (in a real app, this would be sent to a server)
    localStorage.setItem('focuspact_room_' + roomId, 'waiting');
    
    // Create offer
    peerConnection.createOffer().then(offer => {
        return peerConnection.setLocalDescription(offer);
    }).then(() => {
        localStorage.setItem('focuspact_room_' + roomId + '_offer', JSON.stringify(peerConnection.localDescription));
        checkForAnswer(roomId);
    });
}

function joinRoom() {
    const roomId = document.getElementById('join-room-id').value;
    if (!roomId) return;
    
    const offer = localStorage.getItem('focuspact_room_' + roomId + '_offer');
    if (!offer) {
        alert('Room not found or not ready.');
        return;
    }
    
    const sdp = JSON.parse(offer);
    peerConnection.setRemoteDescription(sdp).then(() => {
        return peerConnection.createAnswer();
    }).then(answer => {
        return peerConnection.setLocalDescription(answer);
    }).then(() => {
        localStorage.setItem('focuspact_room_' + roomId + '_answer', JSON.stringify(peerConnection.localDescription));
    });
}

function checkForAnswer(roomId) {
    const checkInterval = setInterval(() => {
        const answer = localStorage.getItem('focuspact_room_' + roomId + '_answer');
        if (answer) {
            clearInterval(checkInterval);
            peerConnection.setRemoteDescription(JSON.parse(answer));
        }
    }, 1000);
}

// ==================== PROFILE MANAGEMENT ====================

function updateProfileCircle() {
    const currentUser = safeLocalStorageGet('currentUser');
    const profileCircle = document.getElementById('profile-circle');
    const profileMenu = document.getElementById('profile-menu');
    const profileUsername = document.getElementById('profile-username');
    const profileInitial = document.getElementById('profile-initial');
    
    if (currentUser) {
        if (profileCircle) profileCircle.classList.remove('hidden');
        if (profileInitial) profileInitial.textContent = currentUser.charAt(0).toUpperCase();
        if (profileUsername) profileUsername.textContent = currentUser;
        
        // Setup profile menu toggle
        if (profileCircle) {
            profileCircle.onclick = (e) => {
                e.stopPropagation();
                if (profileMenu) {
                    profileMenu.classList.toggle('hidden');
                }
            };
        }
        
        // Close menu when clicking outside
        document.addEventListener('click', () => {
            if (profileMenu && !profileMenu.classList.contains('hidden')) {
                profileMenu.classList.add('hidden');
            }
        });
    }
}

function goToProfile() {
    alert('Profile page coming soon!');
}

function editProfile() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    const user = users[currentUser];
    const newBio = prompt('Edit your bio:', user.bio || '');
    
    if (newBio !== null) {
        user.bio = newBio;
        safeLocalStorageSet('users', users);
        alert('Profile updated!');
    }
}

function viewBuddies() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    const buddies = users[currentUser].studyBuddies || [];
    if (buddies.length === 0) {
        alert('You don\'t have any study buddies yet. Add them during a study session!');
    } else {
        alert('Your Study Buddies:\\n' + buddies.join('\\n'));
    }
}

function viewStats() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    const user = users[currentUser];
    alert(`📊 Your Stats:\\n\\nUsername: ${currentUser}\\nSessions: ${user.sessionsCompleted}\\nFocus Hours: ${user.totalFocusHours}\\nStreak: ${user.currentStreak} days\\nReputation: ${user.reputationScore}\\nXP: ${user.rewards?.xp || 0}`);
}

function logout() {
    if (confirm('Are you sure you want to sign out?')) {
        safeLocalStorageSet('currentUser', null);
        alert('Signed out successfully!');
        location.href = 'index.html';
    }
}

function addColleague() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    const colleagueName = prompt('Enter colleague\'s username:');
    if (!colleagueName || !users[colleagueName]) {
        alert('User not found.');
        return;
    }
    
    if (users[currentUser].colleagues.includes(colleagueName)) {
        alert('Already a colleague!');
        return;
    }
    
    users[currentUser].colleagues.push(colleagueName);
    safeLocalStorageSet('users', users);
    alert(`${colleagueName} added to your colleagues!`);
}

// ==================== STUDY BUDDY SYSTEM ====================

function addStudyBuddy() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    // In a real app, this would prompt to add the current session partner
    const partnerName = document.getElementById('partner-name-label')?.textContent;
    
    if (!partnerName || partnerName === 'Partner') {
        alert('No active study partner to add.');
        return;
    }
    
    if (users[currentUser].studyBuddies.includes(partnerName)) {
        alert('Already study buddies!');
        return;
    }
    
    users[currentUser].studyBuddies.push(partnerName);
    safeLocalStorageSet('users', users);
    
    // Also add current user to partner's buddy list if partner exists
    if (users[partnerName]) {
        if (!users[partnerName].studyBuddies) users[partnerName].studyBuddies = [];
        if (!users[partnerName].studyBuddies.includes(currentUser)) {
            users[partnerName].studyBuddies.push(currentUser);
        }
    }
    
    safeLocalStorageSet('users', users);
    alert(`${partnerName} added as a study buddy!`);
}

function reportUser() {
    const partnerName = document.getElementById('partner-name-label')?.textContent;
    if (!partnerName) {
        alert('No partner to report.');
        return;
    }
    
    const reason = prompt('Report reason (inappropriate content, spam, harassment, etc.):');
    if (!reason) return;
    
    const users = safeLocalStorageGet('users', {});
    if (users[partnerName]) {
        users[partnerName].offenses = (users[partnerName].offenses || 0) + 1;
        
        if (users[partnerName].offenses >= 3) {
            users[partnerName].banned = true;
            users[partnerName].bannedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
            alert('User has been banned.');
        } else {
            alert(`Report submitted. (${users[partnerName].offenses}/3 strikes)`);
        }
        safeLocalStorageSet('users', users);
    }
}

function blockUser() {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    const partnerName = document.getElementById('partner-name-label')?.textContent;
    
    if (!currentUser || !partnerName) return;
    
    if (!users[currentUser].blockedUsers) users[currentUser].blockedUsers = [];
    users[currentUser].blockedUsers.push(partnerName);
    safeLocalStorageSet('users', users);
    
    alert(`${partnerName} has been blocked.`);
}

// ==================== REWARD SYSTEM ====================

function awardSessionXP(sessionMinutes) {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    let baseXP = Math.floor(sessionMinutes / 10) * 10; // 10 XP per 10 minutes
    let bonusXP = 0;
    
    // Streak bonus: +50% XP for maintaining streak
    if (users[currentUser].currentStreak > 0) {
        bonusXP = Math.floor(baseXP * 0.5);
    }
    
    // Session completion bonus: +25 XP
    const completionBonus = 25;
    
    const totalXP = baseXP + bonusXP + completionBonus;
    
    if (!users[currentUser].rewards) users[currentUser].rewards = { xp: 0, badges: [], totalReward: 0 };
    users[currentUser].rewards.xp += totalXP;
    users[currentUser].sessionsCompleted = (users[currentUser].sessionsCompleted || 0) + 1;
    
    // Check for new badges
    unlockBadges(currentUser, users);
    
    safeLocalStorageSet('users', users);
    
    return totalXP;
}

function unlockBadges(username, users) {
    const user = users[username];
    if (!user.achievements) user.achievements = [];
    
    // Badge: First Session
    if (user.sessionsCompleted === 1 && !user.achievements.includes('first_session')) {
        user.achievements.push('first_session');
        alert('🏅 Achievement Unlocked: First Session!');
    }
    
    // Badge: Study Marathon (5 sessions)
    if (user.sessionsCompleted >= 5 && !user.achievements.includes('study_marathon')) {
        user.achievements.push('study_marathon');
        alert('🏅 Achievement Unlocked: Study Marathon (5 sessions)!');
    }
    
    // Badge: Unstoppable (10 sessions)
    if (user.sessionsCompleted >= 10 && !user.achievements.includes('unstoppable')) {
        user.achievements.push('unstoppable');
        alert('🏅 Achievement Unlocked: Unstoppable (10 sessions)!');
    }
    
    // Badge: Social Butterfly (3 study buddies)
    if ((user.studyBuddies?.length || 0) >= 3 && !user.achievements.includes('social_butterfly')) {
        user.achievements.push('social_butterfly');
        alert('🏅 Achievement Unlocked: Social Butterfly (3+ study buddies)!');
    }
    
    // Badge: High XP Earner (1000+ XP)
    if ((user.rewards?.xp || 0) >= 1000 && !user.achievements.includes('high_earner')) {
        user.achievements.push('high_earner');
        alert('🏅 Achievement Unlocked: High XP Earner (1000+ XP)!');
    }
}

function applyPenalty(reason = 'broken_pact') {
    const currentUser = safeLocalStorageGet('currentUser');
    const users = safeLocalStorageGet('users', {});
    
    if (!currentUser || !users[currentUser]) return;
    
    // Penalty: Loss of 50 XP
    if (!users[currentUser].rewards) users[currentUser].rewards = { xp: 0, badges: [], totalReward: 0 };
    users[currentUser].rewards.xp = Math.max(0, users[currentUser].rewards.xp - 50);
    
    // Penalty: Reputation loss
    users[currentUser].reputationScore = Math.max(0, users[currentUser].reputationScore - 10);
    
    // Penalty: Streak reset
    users[currentUser].currentStreak = 0;
    
    safeLocalStorageSet('users', users);
}

// Initialize profile UI on page load
document.addEventListener('DOMContentLoaded', () => {
    initSidebar();
    updateProfileCircle();
    updateGreetingSection();
});

function updateGreetingSection() {
    const currentUser = safeLocalStorageGet('currentUser');
    const joinSection = document.getElementById('join-community-section');
    const greetingSection = document.getElementById('user-greeting-section');
    const greetingUsername = document.getElementById('greeting-username');
    const greetingQuote = document.getElementById('greeting-quote');
    
    const quotes = [
        '"The secret of your future is hidden in your daily routine." - Mike Murdock',
        '"Success is the sum of small efforts, repeated day in and day out." - Robert Collier',
        '"Focus is the art of knowing what to ignore." - James Clear',
        '"The only way to do great work is to love what you do." - Steve Jobs',
        '"Believe you can and you\'re halfway there." - Theodore Roosevelt',
        '"Don\'t watch the clock; do what it does. Keep going." - Sam Levenson',
        '"The way to get started is to quit talking and begin doing." - Walt Disney'
    ];
    
    if (currentUser) {
        // User is logged in - show greeting
        if (joinSection) joinSection.classList.add('hidden');
        if (greetingSection) greetingSection.classList.remove('hidden');
        if (greetingUsername) greetingUsername.textContent = currentUser;
        
        // Show random quote
        const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
        if (greetingQuote) greetingQuote.textContent = randomQuote;
    } else {
        // User is not logged in - show join community
        if (joinSection) joinSection.classList.remove('hidden');
        if (greetingSection) greetingSection.classList.add('hidden');
    }
}

// ==================== SIDEBAR MANAGEMENT ====================

function initSidebar() {
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebar = document.getElementById('sidebar');
    const closeSidebar = document.getElementById('close-sidebar');
    
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            if (sidebar) {
                sidebar.classList.toggle('open');
            }
        });
    }
    
    if (closeSidebar) {
        closeSidebar.addEventListener('click', () => {
            if (sidebar) {
                sidebar.classList.remove('open');
            }
        });
    }
    
    // Close sidebar when clicking outside
    document.addEventListener('click', (e) => {
        if (sidebar && !sidebar.contains(e.target) && sidebarToggle && !sidebarToggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });
    
    // Update profile link visibility
    updateSidebarProfile();
}

function updateSidebarProfile() {
    const currentUser = safeLocalStorageGet('currentUser');
    const profileLink = document.querySelector('.sidebar-link[href="profile.html"]');
    const sidebarLogout = document.querySelector('.sidebar-logout');
    
    if (currentUser) {
        if (profileLink) profileLink.style.display = 'block';
        if (sidebarLogout) sidebarLogout.style.display = 'block';
    } else {
        if (profileLink) profileLink.style.display = 'none';
        if (sidebarLogout) sidebarLogout.style.display = 'none';
    }
}