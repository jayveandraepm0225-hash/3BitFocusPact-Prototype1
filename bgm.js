let bgmAudio;
let sessionAudio;
let clickAudio;
let bgmPlaying = false;

function playBGM() {
    if (!bgmAudio) {
        
        bgmAudio = new Audio('https://freepd.com/music/Peaceful%20Piano.mp3');
        bgmAudio.loop = true;
        bgmAudio.volume = 0.08;
        bgmAudio.crossOrigin = 'anonymous';
    }
    if (!bgmPlaying) {
        const playPromise = bgmAudio.play();
        if (playPromise !== undefined) {
            playPromise.then(() => {
                bgmPlaying = true;
            }).catch(error => {
                console.log('BGM autoplay blocked, will play on first interaction');
            });
        }
    }
}

function stopBGM() {
    if (bgmAudio) {
        bgmAudio.pause();
        bgmPlaying = false;
    }
}

function playSessionSound() {
    if (!sessionAudio) {
        sessionAudio = new Audio('https://freepd.com/music/Short%20Success%20Fanfare.mp3');
        sessionAudio.volume = 0.15;
        sessionAudio.crossOrigin = 'anonymous';
    }
    const playPromise = sessionAudio.play();
    if (playPromise !== undefined) {
        playPromise.catch(error => {
            console.log('Session sound blocked by browser');
        });
    }
}

function playClickSound() {
    if (!clickAudio) {
        clickAudio = new Audio('https://freepd.com/music/Button%20Click.mp3');
        clickAudio.volume = 0.1;
        clickAudio.crossOrigin = 'anonymous';
    }
    clickAudio.currentTime = 0;
    const playPromise = clickAudio.play();
    if (playPromise !== undefined) {
        playPromise.catch(error => {
            console.log('Click sound blocked by browser');
        });
    }
}

function tryPlayBGM() {
    playBGM();
}

window.addEventListener('DOMContentLoaded', () => {
    // Attempt to play BGM
    tryPlayBGM();
    
    // Fallback: Play on first user gesture (click, key, touch)
    let audioUnlocked = false;
    function unlockAudio() {
        if (!audioUnlocked) {
            tryPlayBGM();
            audioUnlocked = true;
        }
    }
    document.body.addEventListener('click', unlockAudio, { once: true });
    document.body.addEventListener('keydown', unlockAudio, { once: true });
    document.body.addEventListener('touchstart', unlockAudio, { once: true });

    // Add click sound to all interactive elements
    setTimeout(() => {
        document.querySelectorAll('button, .btn-primary, .cta-btn, .buddy-btn, .emoji-btn, .play-btn').forEach(btn => {
            btn.addEventListener('click', playClickSound);
        });
        
        // Play session sound on session entry
        const sessionBtns = document.querySelectorAll('a[href*="session.html"], .cta-btn, #proceed-btn');
        sessionBtns.forEach(btn => {
            btn.addEventListener('click', playSessionSound);
        });
    }, 100);
});

window.playBGM = playBGM;
window.stopBGM = stopBGM;
window.playSessionSound = playSessionSound;
window.playClickSound = playClickSound;

function stopBGM() {
    if (bgmAudio) bgmAudio.pause();
}


function playSessionSound() {
    if (!sessionAudio) {
        sessionAudio = new Audio('https://cdn.pixabay.com/audio/2022/03/15/audio_115b9b273a.mp3');
        sessionAudio.volume = 0.18;
    }
    sessionAudio.currentTime = 0;
    sessionAudio.play();
}


function playClickSound() {
    if (!clickAudio) {
        clickAudio = new Audio('https://cdn.pixabay.com/audio/2022/03/15/audio_115b9b273a.mp3');
        clickAudio.volume = 0.13;
    }
    clickAudio.currentTime = 0;
    clickAudio.play();
}


function tryPlayBGM() {
    playBGM();
    if (bgmAudio) {
        bgmAudio.addEventListener('error', () => {
            console.warn('BGM failed to play.');
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {

    tryPlayBGM();
    let played = false;
    function unlockAudio() {
        if (!played) {
            tryPlayBGM();
            played = true;
        }
    }
    document.body.addEventListener('click', unlockAudio, { once: true });
    document.body.addEventListener('keydown', unlockAudio, { once: true });

    document.querySelectorAll('button, .btn-primary, .cta-btn, .buddy-btn').forEach(btn => {
        btn.addEventListener('click', playClickSound);
    });
    const sessionBtns = document.querySelectorAll('a[href*="session.html"], .cta-btn');
    sessionBtns.forEach(btn => {
        btn.addEventListener('click', playSessionSound);
    });
});

window.playBGM = playBGM;
window.stopBGM = stopBGM;
window.playSessionSound = playSessionSound;
window.playClickSound = playClickSound;
