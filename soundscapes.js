// soundscapes.js - Ambient audio system for focus enhancement

class SoundscapeManager {
    constructor() {
        this.currentSound = null;
        this.audioContext = null;
        this.gainNode = null;
        this.isInitialized = false;
        this.volumes = {
            library: 50,
            rain: 50,
            forest: 50,
            cafe: 50,
            ocean: 50,
            fireplace: 50
        };

        this.initAudio();
        this.loadSavedVolumes();
    }

    async initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.gainNode = this.audioContext.createGain();
            this.gainNode.connect(this.audioContext.destination);
            this.isInitialized = true;
        } catch (error) {
            console.warn('Web Audio API not supported:', error);
            this.showFallbackMessage();
        }
    }

    showFallbackMessage() {
        const cards = document.querySelectorAll('.soundscape-card');
        cards.forEach(card => {
            const controls = card.querySelector('.sound-controls');
            controls.innerHTML = '<p style="color: var(--text-muted); font-size: 0.8rem;">Audio not supported in this browser</p>';
        });
    }

    // Simulate playing different soundscapes (in a real implementation, these would load actual audio files)
    async playSound(soundType) {
        if (!this.isInitialized) return;

        // Stop current sound
        if (this.currentSound) {
            this.stopCurrentSound();
        }

        this.currentSound = soundType;

        // Update UI
        this.updatePlayButtons();

        // In a real implementation, you would load and play actual audio files
        // For now, we'll create synthetic sounds using Web Audio API
        this.generateSyntheticSound(soundType);

        // Save preference
        localStorage.setItem('focuspact_last_soundscape', soundType);
    }

    generateSyntheticSound(type) {
        if (!this.audioContext) return;

        // Create different synthetic sounds based on type
        switch(type) {
            case 'rain':
                this.createRainSound();
                break;
            case 'forest':
                this.createForestSound();
                break;
            case 'cafe':
                this.createCafeSound();
                break;
            case 'library':
                this.createLibrarySound();
                break;
            case 'ocean':
                this.createOceanSound();
                break;
            case 'fireplace':
                this.createFireplaceSound();
                break;
        }
    }

    createRainSound() {
        // Create rain-like white noise with occasional thunder
        const bufferSize = this.audioContext.sampleRate * 2;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.1;
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(this.gainNode);
        source.start();

        this.currentSource = source;
    }

    createForestSound() {
        // Create gentle nature sounds with occasional bird calls
        const oscillator = this.audioContext.createOscillator();
        const filter = this.audioContext.createBiquadFilter();

        oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
        oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime + 0.5);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, this.audioContext.currentTime);

        oscillator.connect(filter);
        filter.connect(this.gainNode);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 2);

        this.currentSource = oscillator;
    }

    createCafeSound() {
        // Create coffee shop ambiance
        const noise = this.createWhiteNoise();
        const filter = this.audioContext.createBiquadFilter();

        filter.type = 'highpass';
        filter.frequency.setValueAtTime(500, this.audioContext.currentTime);

        noise.connect(filter);
        filter.connect(this.gainNode);

        this.currentSource = noise;
    }

    createLibrarySound() {
        // Create subtle library ambiance
        const noise = this.createWhiteNoise();
        const filter = this.audioContext.createBiquadFilter();

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, this.audioContext.currentTime);

        noise.connect(filter);
        filter.connect(this.gainNode);

        this.currentSource = noise;
    }

    createOceanSound() {
        // Create ocean wave sounds
        const oscillator = this.audioContext.createOscillator();
        oscillator.frequency.setValueAtTime(100, this.audioContext.currentTime);
        oscillator.frequency.setValueAtTime(50, this.audioContext.currentTime + 1);

        oscillator.connect(this.gainNode);
        oscillator.start();

        this.currentSource = oscillator;
    }

    createFireplaceSound() {
        // Create crackling fire sounds
        const noise = this.createWhiteNoise();
        const filter = this.audioContext.createBiquadFilter();

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1000, this.audioContext.currentTime);

        noise.connect(filter);
        filter.connect(this.gainNode);

        this.currentSource = noise;
    }

    createWhiteNoise() {
        const bufferSize = this.audioContext.sampleRate * 2;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        return source;
    }

    stopCurrentSound() {
        if (this.currentSource) {
            try {
                this.currentSource.stop();
            } catch (e) {
                // Source might already be stopped
            }
            this.currentSource = null;
        }
        this.currentSound = null;
        this.updatePlayButtons();
    }

    adjustVolume(soundType, volume) {
        this.volumes[soundType] = volume;
        if (this.gainNode && this.currentSound === soundType) {
            this.gainNode.gain.setValueAtTime(volume / 100, this.audioContext.currentTime);
        }
        this.saveVolumes();
    }

    updatePlayButtons() {
        const buttons = document.querySelectorAll('.play-btn');
        buttons.forEach(button => {
            const card = button.closest('.soundscape-card');
            const soundType = card.dataset.sound;

            if (this.currentSound === soundType) {
                button.textContent = '⏸️ Pause';
                button.classList.add('playing');
            } else {
                button.textContent = '▶️ Play';
                button.classList.remove('playing');
            }
        });
    }

    loadSavedVolumes() {
        const saved = localStorage.getItem('focuspact_sound_volumes');
        if (saved) {
            this.volumes = { ...this.volumes, ...JSON.parse(saved) };
            // Update slider values
            Object.keys(this.volumes).forEach(soundType => {
                const slider = document.querySelector(`[data-sound="${soundType}"] .volume-slider`);
                if (slider) {
                    slider.value = this.volumes[soundType];
                }
            });
        }
    }

    saveVolumes() {
        localStorage.setItem('focuspact_sound_volumes', JSON.stringify(this.volumes));
    }
}

// Initialize soundscape manager
const soundManager = new SoundscapeManager();

// Add click handlers for play buttons
document.addEventListener('DOMContentLoaded', () => {
    const playButtons = document.querySelectorAll('.play-btn');
    playButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const card = e.target.closest('.soundscape-card');
            const soundType = card.dataset.sound;

            if (soundManager.currentSound === soundType) {
                soundManager.stopCurrentSound();
            } else {
                soundManager.playSound(soundType);
            }
        });
    });

    // Load last played soundscape
    const lastSound = localStorage.getItem('focuspact_last_soundscape');
    if (lastSound) {
        // Auto-play would be too intrusive, so just highlight the last played
        const lastCard = document.querySelector(`[data-sound="${lastSound}"]`);
        if (lastCard) {
            lastCard.style.borderColor = 'var(--gold)';
        }
    }
});