// T.A.R.T.U.S. - Core Application Script
// Designed for local offline execution.

// ================= GLOBAL STATE =================
let systemUnlocked = false;
let currentScore = 0;
const targetScore = 1000;
let loginPassword = "HORNE";
let unlockedPin = "2015";
let morajaiCompleted = false;

// Cheat Codes
let activeCheats = {
    DOUBLE: false,
    XRAY: false,
    SLOW: false,
    MAGNET: false
};

// Image Assets for Chocobo Game
const chocoboSpriteImg = new Image();
chocoboSpriteImg.src = 'chocobo_run_strip.png';

const cactuarImg = new Image();
cactuarImg.src = 'cactuar.png';

const chocoboBgImg = new Image();
chocoboBgImg.src = 'chocobo_bg.png';

// Audio
let audioCtx = null;
let melodyTimeout = null;
let currentMelodyOscillators = [];
let isPlayingMelody = false;

let chocoboMusic = null;
function playChocoboMusic() {
    if (!chocoboMusic) {
        chocoboMusic = new Audio('1-12 - Retro de Chocobo - Odekake Chocobo Original Arrange.mp3');
        chocoboMusic.loop = true;
    }
    let isMuted = localStorage.getItem('chocobo_music_muted') === 'true';
    chocoboMusic.muted = isMuted;
    if (chocoboMusic.paused) {
        chocoboMusic.currentTime = 0;
        chocoboMusic.play().catch(err => console.log("Music play blocked:", err));
    }
}
function stopChocoboMusic() {
    if (chocoboMusic) {
        chocoboMusic.pause();
        chocoboMusic.currentTime = 0;
    }
}

let chocoboJumpSound = null;
function playChocoboJumpSound() {
    if (!chocoboJumpSound) {
        chocoboJumpSound = new Audio('kweh.mp3?v=3');
    }
    chocoboJumpSound.currentTime = 0;
    chocoboJumpSound.play().catch(err => console.log("Jump sound play blocked:", err));
}

let junimoMusic = null;
function playJunimoMusic() {
    if (!junimoMusic) {
        junimoMusic = new Audio('14. JunimoKart (Glowshroom Grotto).mp3');
        junimoMusic.loop = true;
    }
    let isMuted = localStorage.getItem('junimo_music_muted') === 'true';
    junimoMusic.muted = isMuted;
    if (junimoMusic.paused) {
        junimoMusic.currentTime = 0;
        junimoMusic.play().catch(err => console.log("Junimo music play blocked:", err));
    }
}
function stopJunimoMusic() {
    if (junimoMusic) {
        junimoMusic.pause();
        junimoMusic.currentTime = 0;
    }
}

let fishingMusic = null;
function playFishingMusic() {
    if (!fishingMusic) {
        fishingMusic = new Audio('01 Stardew Valley Overture.mp3');
        fishingMusic.loop = true;
    }
    if (fishingMusic.paused) {
        fishingMusic.currentTime = 0;
        fishingMusic.volume = 0.5;
        fishingMusic.play().catch(err => console.log("Fishing music play blocked:", err));
    }
}
function stopFishingMusic() {
    if (fishingMusic) {
        fishingMusic.pause();
        fishingMusic.currentTime = 0;
    }
}

let bluePrinceMusic = null;
let bluePrinceFadeId = null;    // rAF handle
let bluePrinceMuted = false;
const BLUE_PRINCE_TARGET_VOL = 0.45;
const BLUE_PRINCE_FADE_MS = 100000;

function playBluePrinceMusic() {
    if (!bluePrinceMusic) {
        bluePrinceMusic = new Audio('06. Westwardly Winds.mp3');
        bluePrinceMusic.loop = true;
    }

    // Cancel any in-flight fade
    if (bluePrinceFadeId) {
        cancelAnimationFrame(bluePrinceFadeId);
        bluePrinceFadeId = null;
    }

    bluePrinceMusic.muted = bluePrinceMuted;
    bluePrinceMusic.volume = 0;
    if (!bluePrinceMusic.paused) {
        // already playing from a previous call - just fade up
        startBluePrinceFade();
        return;
    }
    bluePrinceMusic.currentTime = 0;
    bluePrinceMusic.play()
        .then(() => startBluePrinceFade())
        .catch(err => console.log("Blue Prince music play blocked:", err));
}

function startBluePrinceFade() {
    const start = performance.now();
    function step(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / BLUE_PRINCE_FADE_MS, 1);
        // Only adjust volume when not muted
        if (!bluePrinceMuted) {
            bluePrinceMusic.volume = BLUE_PRINCE_TARGET_VOL * progress;
        }
        if (progress < 1) {
            bluePrinceFadeId = requestAnimationFrame(step);
        } else {
            bluePrinceFadeId = null;
        }
    }
    bluePrinceFadeId = requestAnimationFrame(step);
}

function stopBluePrinceMusic() {
    if (bluePrinceFadeId) {
        cancelAnimationFrame(bluePrinceFadeId);
        bluePrinceFadeId = null;
    }
    if (bluePrinceMusic) {
        bluePrinceMusic.pause();
        bluePrinceMusic.currentTime = 0;
        bluePrinceMusic.volume = 0;
    }
}

function toggleBluePrinceMute() {
    bluePrinceMuted = !bluePrinceMuted;
    if (bluePrinceMusic) {
        bluePrinceMusic.muted = bluePrinceMuted;
    }
    // Update all mute buttons currently in the DOM
    document.querySelectorAll('.bp-mute-btn').forEach(btn => {
        btn.textContent = bluePrinceMuted ? '🔇 UNMUTE MUSIC' : '🔊 MUTE MUSIC';
        btn.classList.toggle('muted', bluePrinceMuted);
    });
}

// Active Game Runner Info
let activeGame = null;
let gameLoopId = null;

// System Clock
function updateClock() {
    const timeElement = document.getElementById('system-time');
    if (timeElement) {
        const now = new Date();
        let hours = now.getHours();
        let minutes = now.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12; // the hour '0' should be '12'
        minutes = minutes < 10 ? '0' + minutes : minutes;
        timeElement.textContent = `${hours}:${minutes} ${ampm}`;
    }
}
setInterval(updateClock, 1000);
updateClock();

// ================= AUDIO SYNTH ENGINE =================
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Play a mechanical click sound (double-tick tooth-and-gear sweep)
function playClickSound() {
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;

    // First tick (the snap/impact)
    // Low frequency thud/housing resonance
    const bodyOsc = audioCtx.createOscillator();
    const bodyGain = audioCtx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(600, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(150, now + 0.02);
    bodyGain.gain.setValueAtTime(0.08, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(audioCtx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.025);

    // High frequency metal snap
    const snapOsc = audioCtx.createOscillator();
    const snapGain = audioCtx.createGain();
    snapOsc.type = 'sine';
    snapOsc.frequency.setValueAtTime(3500, now);
    snapOsc.frequency.exponentialRampToValueAtTime(1000, now + 0.01);
    snapGain.gain.setValueAtTime(0.12, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.01);
    snapOsc.connect(snapGain);
    snapGain.connect(audioCtx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.015);

    // Noise burst (friction/scrape)
    try {
        const bufferSize = Math.floor(audioCtx.sampleRate * 0.012); // 12ms of noise
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noiseNode = audioCtx.createBufferSource();
        noiseNode.buffer = buffer;

        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(2500, now);
        noiseFilter.Q.setValueAtTime(3, now);

        const noiseGain = audioCtx.createGain();
        noiseGain.gain.setValueAtTime(0.05, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

        noiseNode.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(audioCtx.destination);

        noiseNode.start(now);
        noiseNode.stop(now + 0.015);
    } catch (e) {
        console.warn("Noise buffer failed to play", e);
    }

    // Secondary bounce (tick/release) 15ms later
    const bounceTime = now + 0.015;
    const bounceOsc = audioCtx.createOscillator();
    const bounceGain = audioCtx.createGain();
    bounceOsc.type = 'sine';
    bounceOsc.frequency.setValueAtTime(4500, bounceTime);
    bounceOsc.frequency.exponentialRampToValueAtTime(2000, bounceTime + 0.006);
    bounceGain.gain.setValueAtTime(0.04, bounceTime);
    bounceGain.gain.exponentialRampToValueAtTime(0.001, bounceTime + 0.006);
    bounceOsc.connect(bounceGain);
    bounceGain.connect(audioCtx.destination);
    bounceOsc.start(bounceTime);
    bounceOsc.stop(bounceTime + 0.01);
}


// Play a satisfying lock click sound (heavier mechanical thud)
function playLockSatisfyingClickSound() {
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;

    // --- micro-impact 1: pre-click brush/contact (t = 0) ---
    try {
        const buf1Size = Math.floor(audioCtx.sampleRate * 0.005); // 5ms
        const buf1 = audioCtx.createBuffer(1, buf1Size, audioCtx.sampleRate);
        const d1 = buf1.getChannelData(0);
        for (let i = 0; i < buf1Size; i++) d1[i] = Math.random() * 2 - 1;
        const src1 = audioCtx.createBufferSource();
        src1.buffer = buf1;

        const filter1 = audioCtx.createBiquadFilter();
        filter1.type = 'highpass';
        filter1.frequency.setValueAtTime(3000, now);

        const gain1 = audioCtx.createGain();
        gain1.gain.setValueAtTime(0.04, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.005);

        src1.connect(filter1);
        filter1.connect(gain1);
        gain1.connect(audioCtx.destination);
        src1.start(now);
        src1.stop(now + 0.01);
    } catch (e) { }

    // --- micro-impact 2 & main body thud (t = 0.012s) ---
    const t2 = now + 0.012;

    // // 2. Low-frequency textured rumble (simulates physical weight and box vibration)
    try {
        const rumbleSize = Math.floor(audioCtx.sampleRate * 0.08); // 80ms
        const rumbleBuf = audioCtx.createBuffer(1, rumbleSize, audioCtx.sampleRate);
        const rd = rumbleBuf.getChannelData(0);
        for (let i = 0; i < rumbleSize; i++) rd[i] = Math.random() * 2 - 1;
        const rumbleSrc = audioCtx.createBufferSource();
        rumbleSrc.buffer = rumbleBuf;

        const rumbleFilter = audioCtx.createBiquadFilter();
        rumbleFilter.type = 'bandpass';
        rumbleFilter.frequency.setValueAtTime(180, t2);
        rumbleFilter.Q.setValueAtTime(1.5, t2);

        const rumbleGain = audioCtx.createGain();
        rumbleGain.gain.setValueAtTime(0.12, t2);
        rumbleGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.07);

        rumbleSrc.connect(rumbleFilter);
        rumbleFilter.connect(rumbleGain);
        rumbleGain.connect(audioCtx.destination);
        rumbleSrc.start(t2);
        rumbleSrc.stop(t2 + 0.1);
    } catch (e) { }

    // // 3. Metallic latch snap (high freq filtered noise + unharmonic modes)
    try {
        const snapSize = Math.floor(audioCtx.sampleRate * 0.025); // 25ms
        const snapBuf = audioCtx.createBuffer(1, snapSize, audioCtx.sampleRate);
        const sd = snapBuf.getChannelData(0);
        for (let i = 0; i < snapSize; i++) sd[i] = Math.random() * 2 - 1;
        const snapSrc = audioCtx.createBufferSource();
        snapSrc.buffer = snapBuf;

        const snapFilter = audioCtx.createBiquadFilter();
        snapFilter.type = 'bandpass';
        snapFilter.frequency.setValueAtTime(2000, t2);
        snapFilter.Q.setValueAtTime(2.0, t2);

        const snapGain = audioCtx.createGain();
        snapGain.gain.setValueAtTime(0.25, t2);
        snapGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.022);

        snapSrc.connect(snapFilter);
        snapFilter.connect(snapGain);
        snapGain.connect(audioCtx.destination);
        snapSrc.start(t2);
        snapSrc.stop(t2 + 0.03);
    } catch (e) { }
}

function playStoneSlideSound() {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.linearRampToValueAtTime(60, now + 0.3);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.linearRampToValueAtTime(100, now + 0.3);

    try {
        const bufSize = Math.floor(audioCtx.sampleRate * 0.3);
        const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buf;

        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(130, now);
        noiseFilter.Q.setValueAtTime(1.2, now);

        const noiseGain = audioCtx.createGain();
        noiseGain.gain.setValueAtTime(0.08, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(audioCtx.destination);

        noise.start(now);
        noise.stop(now + 0.3);
    } catch (e) { }

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
}

function playColorCycleSound() {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.2);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.2);
}


// Play success sound (cheer / chime)
function playSuccessSound() {
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const chords = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5

    chords.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + index * 0.08);

        gain.gain.setValueAtTime(0, now + index * 0.08);
        gain.gain.linearRampToValueAtTime(0.1, now + index * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.4);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now + index * 0.08);
        osc.stop(now + index * 0.08 + 0.45);
    });
}

// Array of victory sounds from the victory_audio folder
const victorySounds = [
    'victory_audio/ff7_item.mp3',
    'victory_audio/ffi_fanfare.mp3',
    'victory_audio/final_fantasy.mp3',
    'victory_audio/stardew_valley.mp3',
    'victory_audio/sv_achievement_get.mp3',
    'victory_audio/sv_gem2.mp3',
    'victory_audio/sv_level_up.mp3'
];
let victorySoundPool = [];

// Play a random victory sound from the pool (pseudo-random, playing each once before repeats)
function playVictorySound() {
    try {
        if (victorySoundPool.length === 0) {
            victorySoundPool = [...victorySounds];
            // Fisher-Yates Shuffle
            for (let i = victorySoundPool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [victorySoundPool[i], victorySoundPool[j]] = [victorySoundPool[j], victorySoundPool[i]];
            }
        }
        const audioPath = victorySoundPool.pop();
        console.log(`[Victory Audio] Playing: ${audioPath}`);
        const audio = new Audio(audioPath);
        audio.volume = 0.55;
        audio.play().catch(e => console.log("Failed to play victory sound:", e));
    } catch (e) {
        console.error("Error playing victory sound:", e);
    }
}


// Play failure buzzer (disqualification)
function playBuzzerSound() {
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;

    // Low buzzing oscillator
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(90, now + 0.6);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(now + 0.65);
}

// Play a retro organ sound for the notes melody
function playOrganNote(freq, time, duration) {
    if (!audioCtx) return;

    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator(); // Subharmonic/Harmonic
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time); // 2nd harmonic

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, time);

    // Volume Envelope
    const attack = 0.05;
    const decay = 0.1;
    const sustain = 0.6;
    const release = 0.15;

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.12, time + attack);
    gain.gain.linearRampToValueAtTime(0.12 * sustain, time + attack + decay);
    gain.gain.setValueAtTime(0.12 * sustain, time + duration - release);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start(time);
    osc1.stop(time + duration);
    osc2.start(time);
    osc2.stop(time + duration);

    // Keep reference so we can stop prematurely
    currentMelodyOscillators.push(osc1, osc2);
}

// Stop the melody playback
function stopMelody() {
    isPlayingMelody = false;
    currentMelodyOscillators.forEach(osc => {
        try { osc.stop(); } catch (e) { }
    });
    currentMelodyOscillators = [];
    clearTimeout(melodyTimeout);

    const btnPlay = document.getElementById('btn-tape-play');
    const btnStop = document.getElementById('btn-tape-stop');
    const tapeFilm = document.getElementById('tape-film');
    const spindles = document.querySelectorAll('.spindle');

    if (btnPlay) btnPlay.disabled = false;
    if (btnStop) btnStop.disabled = true;
    if (tapeFilm) tapeFilm.classList.remove('moving');
    spindles.forEach(s => s.classList.remove('spinning'));

    document.querySelector('.tape-status-text').textContent = "Status: Stopped";
    drawStaticWaveform();
}

// Start melody playback
function playMelody() {
    initAudio();
    if (!audioCtx) return;

    isPlayingMelody = true;
    currentMelodyOscillators = [];

    const btnPlay = document.getElementById('btn-tape-play');
    const btnStop = document.getElementById('btn-tape-stop');
    const tapeFilm = document.getElementById('tape-film');
    const spindles = document.querySelectorAll('.spindle');

    if (btnPlay) btnPlay.disabled = true;
    if (btnStop) btnStop.disabled = false;
    if (tapeFilm) {
        tapeFilm.classList.add('moving');
        tapeFilm.style.width = "10%";
    }
    spindles.forEach(s => s.classList.add('spinning'));

    document.querySelector('.tape-status-text').textContent = "Status: Playing tape...";

    // Notes sequence: A4, C5, F5, C5, B4 (A - C - F - C - B)
    const notes = [
        { freq: 440.00, duration: 1.6 }, // A4
        { freq: 523.25, duration: 1.6 }, // C5
        { freq: 698.46, duration: 1.6 }, // F5
        { freq: 523.25, duration: 1.6 }, // C5
        { freq: 493.88, duration: 1.6 }, // B4
    ];

    let playTime = audioCtx.currentTime;

    notes.forEach((note, index) => {
        const triggerTime = playTime;
        playOrganNote(note.freq, triggerTime, note.duration);

        // Schedule visual updates corresponding to note triggers
        melodyTimeout = setTimeout(() => {
            if (!isPlayingMelody) return;
            drawPulseWaveform();
        }, (triggerTime - audioCtx.currentTime) * 1000);

        playTime += note.duration + 0.6; // note duration plus gap
    });

    // Schedule stop after complete song
    const totalDuration = playTime - audioCtx.currentTime;
    melodyTimeout = setTimeout(() => {
        stopMelody();
    }, totalDuration * 1000);
}

// Play a single note from the melody manually
function playIndividualNote(noteIndex) {
    initAudio();
    if (!audioCtx) return;

    // Stop any existing melody playing if it's currently running
    if (isPlayingMelody) {
        stopMelody();
    }

    const notes = [
        { freq: 440.00, duration: 1.6 }, // A4
        { freq: 523.25, duration: 1.6 }, // C5
        { freq: 698.46, duration: 1.6 }, // F5
        { freq: 523.25, duration: 1.6 }, // C5
        { freq: 493.88, duration: 1.6 }, // B4
    ];

    const note = notes[noteIndex];
    if (!note) return;

    // Play the note organ sound
    const now = audioCtx.currentTime;
    playOrganNote(note.freq, now, note.duration);

    // Draw active pulse wave
    drawPulseWaveform();

    // Revert back to static waveform after note completes
    setTimeout(() => {
        if (!isPlayingMelody) {
            drawStaticWaveform();
        }
    }, note.duration * 1000);
}

// Waveform visualizer drawing logic
const wfCanvas = document.getElementById('waveform-canvas');
const wfCtx = wfCanvas.getContext('2d');

function drawStaticWaveform() {
    wfCtx.fillStyle = '#0c0c0c';
    wfCtx.fillRect(0, 0, wfCanvas.width, wfCanvas.height);
    wfCtx.strokeStyle = '#442b2d';
    wfCtx.lineWidth = 2;
    wfCtx.beginPath();
    wfCtx.moveTo(0, wfCanvas.height / 2);
    wfCtx.lineTo(wfCanvas.width, wfCanvas.height / 2);
    wfCtx.stroke();
}
drawStaticWaveform();

function drawPulseWaveform() {
    if (!isPlayingMelody) return;

    const width = wfCanvas.width;
    const height = wfCanvas.height;
    const midY = height / 2;

    // Clear canvas
    wfCtx.fillStyle = '#0c0c0c';
    wfCtx.fillRect(0, 0, width, height);

    // Draw grid lines
    wfCtx.strokeStyle = '#221517';
    wfCtx.lineWidth = 1;
    for (let x = 0; x < width; x += 20) {
        wfCtx.beginPath();
        wfCtx.moveTo(x, 0);
        wfCtx.lineTo(x, height);
        wfCtx.stroke();
    }

    // Draw animated sine-wave pulse
    wfCtx.strokeStyle = '#a21824';
    wfCtx.lineWidth = 3;
    wfCtx.shadowColor = '#a21824';
    wfCtx.shadowBlur = 8;
    wfCtx.beginPath();

    for (let x = 0; x < width; x++) {
        const angle = (x / width) * Math.PI * 8;
        const amplitude = Math.sin(x / 30) * (midY - 10) * Math.random();
        const y = midY + Math.sin(angle) * amplitude;
        if (x === 0) wfCtx.moveTo(x, y);
        else wfCtx.lineTo(x, y);
    }

    wfCtx.stroke();
    wfCtx.shadowBlur = 0; // reset

    // Render loop while note plays
    setTimeout(() => {
        if (isPlayingMelody) {
            drawPulseWaveform();
        }
    }, 100);
}

// ================= APP LAYOUT CONTROL =================
// Login Action
document.getElementById('btn-login').addEventListener('click', attemptLogin);
document.getElementById('login-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') attemptLogin();
});

// Password visibility toggle
const passwordInput = document.getElementById('login-password');
const togglePasswordBtn = document.getElementById('btn-toggle-password');
if (togglePasswordBtn && passwordInput) {
    togglePasswordBtn.addEventListener('click', () => {
        playClickSound();
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            togglePasswordBtn.textContent = '🙈';
        } else {
            passwordInput.type = 'password';
            togglePasswordBtn.textContent = '👁';
        }
    });
}

function attemptLogin() {
    const pw = document.getElementById('login-password').value.trim();
    const errorEl = document.getElementById('login-error');

    if (pw.toUpperCase() === loginPassword) {
        errorEl.textContent = "";

        // Disable and hide elements in input-group
        const inputGroup = document.querySelector('#screen-lock .input-group');
        const elementsToHide = inputGroup.querySelectorAll('label, .password-wrapper, #btn-login, .error-msg');
        elementsToHide.forEach(el => el.style.display = 'none');

        // Show boot log
        let bootLog = document.getElementById('login-boot-log');
        if (!bootLog) {
            bootLog = document.createElement('div');
            bootLog.id = 'login-boot-log';
            bootLog.className = 'boot-log-container';
            inputGroup.appendChild(bootLog);
        }
        bootLog.style.display = 'block';
        bootLog.innerHTML = "";

        const lines = [
            "CONNECTING TO HOST...",
            "VERIFYING CREDENTIALS...",
            "ACCESS GRANTED.",
            "DECRYPTING ARCHIVE_8.DAT...",
            "LAUNCHING USER INTERFACE...",
            "READY."
        ];

        let currentLine = 0;

        function printNextLine() {
            if (currentLine < lines.length) {
                if (lines[currentLine] === "ACCESS GRANTED.") {
                    playSuccessSound();
                } else if (currentLine > 0) {
                    playClickSound();
                }

                bootLog.innerHTML += (currentLine > 0 ? "\n" : "") + "> " + lines[currentLine];
                currentLine++;

                let delay = 350;
                if (lines[currentLine - 1].includes("DECRYPTING")) delay = 600;
                if (lines[currentLine - 1].includes("READY")) delay = 300;

                setTimeout(printNextLine, delay);
            } else {
                setTimeout(() => {
                    document.getElementById('screen-lock').classList.remove('active');
                    document.getElementById('screen-dashboard').classList.add('active');
                    initAudio();
                }, 400);
            }
        }

        printNextLine();
    } else {
        playBuzzerSound();
        errorEl.textContent = "Incorrect password. Try again.";
        document.getElementById('login-password').value = "";
    }
}

function triggerBypassLogin() {
    // Disable and hide elements in input-group
    const inputGroup = document.querySelector('#screen-lock .input-group');
    const elementsToHide = inputGroup.querySelectorAll('label, .password-wrapper, #btn-login, .error-msg');
    elementsToHide.forEach(el => el.style.display = 'none');

    // Show boot log
    let bootLog = document.getElementById('login-boot-log');
    if (!bootLog) {
        bootLog = document.createElement('div');
        bootLog.id = 'login-boot-log';
        bootLog.className = 'boot-log-container';
        inputGroup.appendChild(bootLog);
    }
    bootLog.style.display = 'block';
    bootLog.innerHTML = "";

    const lines = [
        "CONNECTING TO HOST...",
        "VERIFYING CREDENTIALS...",
        "BYPASS KEY DETECTED.",
        "ACCESS GRANTED.",
        "DECRYPTING ARCHIVE_8.DAT...",
        "LAUNCHING USER INTERFACE...",
        "READY."
    ];

    let currentLine = 0;

    function printNextLine() {
        if (currentLine < lines.length) {
            if (lines[currentLine] === "ACCESS GRANTED.") {
                playSuccessSound();
            } else if (currentLine > 0) {
                playClickSound();
            }

            bootLog.innerHTML += (currentLine > 0 ? "\n" : "") + "> " + lines[currentLine];
            currentLine++;

            let delay = 350;
            if (lines[currentLine - 1].includes("DECRYPTING")) delay = 600;
            if (lines[currentLine - 1].includes("READY")) delay = 300;

            setTimeout(printNextLine, delay);
        } else {
            setTimeout(() => {
                document.getElementById('screen-lock').classList.remove('active');
                document.getElementById('screen-dashboard').classList.add('active');
                initAudio();
            }, 400);
        }
    }

    printNextLine();
}

// Track acronym click sequence for password bypass
let acronymClickSequence = "";

document.querySelectorAll('.acronym-char').forEach(span => {
    span.addEventListener('click', () => {
        playClickSound();
        const char = span.getAttribute('data-char');
        if (char === 'U') {
            acronymClickSequence = "U";
        } else if (char === 'S' && acronymClickSequence === "U") {
            acronymClickSequence = "";
            triggerBypassLogin();
        } else {
            acronymClickSequence = "";
        }
    });
});

// Bind click listener for decoy fake links in login screen
document.querySelectorAll('.fake-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        playClickSound();
    });
});


// App icons double clicks/clicks
document.querySelectorAll('.app-icon').forEach(icon => {
    icon.addEventListener('click', () => {
        const appType = icon.getAttribute('data-app');
        openAppWindow(appType);
    });
});

function openAppWindow(appType) {
    playClickSound();

    // Close other windows
    document.querySelectorAll('.app-window').forEach(w => w.classList.remove('active'));

    // Open target window
    const targetWin = document.getElementById(`win-${appType}`);
    if (targetWin) {
        targetWin.classList.add('active');
        if (appType === 'decoder' && typeof window.startCalibrator === 'function') {
            window.startCalibrator();
        }
    }
}

// Close Window handlers
document.querySelectorAll('.win-close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        playClickSound();
        const win = btn.closest('.app-window');
        win.classList.remove('active');

        // Stop tape if tape closes
        if (win.id === 'win-tape') {
            stopMelody();
        }

        // End active game loop if game window closes
        if (win.id === 'win-game-runner') {
            exitGameRunner();
        }

        // Stop calibrator audio if decoder closes
        if (win.id === 'win-decoder' && typeof window.stopCalibrator === 'function') {
            window.stopCalibrator();
        }
    });
});

// Sound to bind to general buttons
document.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
        if (!btn.classList.contains('win-close-btn') &&
            btn.id !== 'btn-login' &&
            btn.id !== 'btn-tape-play' &&
            btn.id !== 'btn-tape-stop') {
            playClickSound();
        }
    });
});

// ================= SCORE & STATE MANAGEMENT =================
function addPoints(amount) {
    let finalAmount = amount;
    if (activeCheats.DOUBLE) {
        finalAmount *= 2;
    }

    currentScore = Math.min(currentScore + finalAmount, targetScore);
    updateScoreUI();

    if (currentScore >= targetScore && !systemUnlocked) {
        unlockSystem();
    }
}

function updateScoreUI() {
    const scoreCurrentEl = document.getElementById('score-current');
    const scoreProgressBar = document.getElementById('score-progress-bar');

    scoreCurrentEl.textContent = currentScore;
    const percentage = (currentScore / targetScore) * 100;
    scoreProgressBar.style.height = `${percentage}%`;
}

function unlockSystem() {
    systemUnlocked = true;

    // Update PIN widget styles
    const pinWidget = document.getElementById('unlock-pin-widget');
    pinWidget.classList.remove('locked');
    pinWidget.classList.add('unlocked');

    document.getElementById('pin-lock-text').textContent = "Unlocked";
    document.getElementById('pin-value').textContent = unlockedPin;

    // Success audio fanfares
    playVictorySound();

    // Show overlay popup
    setTimeout(() => {
        document.getElementById('screen-success').classList.add('active');
    }, 1200);
}

document.getElementById('btn-close-success').addEventListener('click', () => {
    document.getElementById('screen-success').classList.remove('active');
});

// ================= TERMINAL CHEAT ENGINE =================
document.getElementById('btn-settings-cog').addEventListener('click', () => {
    openAppWindow('settings');
});

document.getElementById('btn-settings-submit-code').addEventListener('click', processCheatCode);
document.getElementById('settings-terminal-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') processCheatCode();
});

function processCheatCode() {
    const inputEl = document.getElementById('settings-terminal-input');
    const code = inputEl.value.trim().toUpperCase();
    const msgEl = document.getElementById('settings-terminal-msg');

    inputEl.value = "";

    if (!code) return;

    if (code === "MORONS") {
        msgEl.style.color = "#ff3333";
        msgEl.textContent = "This code is for the physical cryptex.";
        playBuzzerSound();
        return;
    }

    if (activeCheats.hasOwnProperty(code)) {
        if (activeCheats[code]) {
            msgEl.style.color = "#ffff00";
            msgEl.textContent = `'${code}' is already active.`;
            playClickSound();
        } else {
            activeCheats[code] = true;
            msgEl.style.color = "#00ff00";
            msgEl.textContent = `'${code}' cheat code activated!`;
            playSuccessSound();
            renderActiveCheatTags();
        }
    } else {
        msgEl.style.color = "#ff3333";
        msgEl.textContent = "Invalid cheat code.";
        playBuzzerSound();
    }
}

function renderActiveCheatTags() {
    const listEls = document.querySelectorAll('.cheats-list');
    listEls.forEach(listEl => {
        listEl.innerHTML = "";

        let count = 0;
        for (const [key, value] of Object.entries(activeCheats)) {
            if (value) {
                const tag = document.createElement('span');
                tag.className = 'cheat-tag';
                tag.textContent = key;
                listEl.appendChild(tag);
                count++;
            }
        }

        if (count === 0) {
            listEl.innerHTML = '<span class="no-cheats">None</span>';
        }
    });
}

document.getElementById('btn-tape-play').addEventListener('click', playMelody);
document.getElementById('btn-tape-stop').addEventListener('click', stopMelody);

// Toggle individual notes mode on clicking the cassette label
document.getElementById('tape-cassette-label').addEventListener('click', (e) => {
    // If clicking a note button itself, don't toggle back, just play the note
    if (e.target.classList.contains('note-play-btn')) {
        return;
    }
    const labelText = document.getElementById('tape-label-text');
    const noteButtons = document.getElementById('tape-note-buttons');
    if (labelText && noteButtons) {
        if (noteButtons.style.display === 'none') {
            noteButtons.style.display = 'flex';
            labelText.style.display = 'none';
        } else {
            noteButtons.style.display = 'none';
            labelText.style.display = 'block';
        }
    }
});

// Play notes individually
document.querySelectorAll('#tape-note-buttons .note-play-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const noteIndex = parseInt(btn.getAttribute('data-note'), 10);
        playIndividualNote(noteIndex);
    });
});


// ================= ARCADE AND GAME CONTROLLER =================
// Minigame list triggers
document.querySelectorAll('.btn-play-game').forEach(btn => {
    btn.addEventListener('click', () => {
        const card = btn.closest('.arcade-card');
        const gameType = card.getAttribute('data-game');
        launchGame(gameType);
    });
});

function launchGame(gameType) {
    if (gameType === 'morajai' && morajaiCompleted) {
        return; // Already completed, block launch
    }
    // Hide Arcade Select
    document.getElementById('win-arcade').classList.remove('active');

    // Open Game Runner
    const runnerWin = document.getElementById('win-game-runner');
    runnerWin.classList.add('active');

    activeGame = gameType;
    setupGameRunnerUI(gameType);

    if (gameType === 'parlor' || gameType === 'morajai') {
        playBluePrinceMusic();
    }
}

document.getElementById('runner-back-btn').addEventListener('click', () => {
    exitGameRunner();
    // Reopen selector
    document.getElementById('win-arcade').classList.add('active');
});

function exitGameRunner() {
    cancelAnimationFrame(gameLoopId);
    document.removeEventListener('keydown', activeGameKeyHandler);
    document.removeEventListener('keyup', activeGameKeyHandler);
    activeGame = null;
    document.getElementById('win-game-runner').classList.remove('active');
    stopChocoboMusic();
    stopJunimoMusic();
    stopBluePrinceMusic();
    stopFishingMusic();
}

let activeGameKeyHandler = null; // store current input handler so we can detach

function setupGameRunnerUI(gameType) {
    const runnerTitle = document.getElementById('runner-title');
    const runnerContent = document.getElementById('runner-content');

    runnerContent.innerHTML = "";

    if (gameType === 'parlor') {
        runnerTitle.textContent = "PARLOR GAME - BLUE PRINCE";
        initParlorGame(runnerContent);
    } else if (gameType === 'morajai') {
        runnerTitle.textContent = "MORA JAI BOX - BLUE PRINCE";
        initMoraJaiGame(runnerContent);
    } else if (gameType === 'junimo') {
        runnerTitle.textContent = "JUNIMO KART - STARDEW VALLEY";
        initJunimoKart(runnerContent);
    } else if (gameType === 'fishing') {
        runnerTitle.textContent = "FISHING SIMULATION - STARDEW VALLEY";
        initFishingGame(runnerContent);
    } else if (gameType === 'chocobo') {
        runnerTitle.textContent = "CHOCOBO RUN - FINAL FANTASY";
        initChocoboRun(runnerContent);
    }
}

// ================= GAME A: PARLOR GAME (LOGIC) =================
let parlorCurrentLevel = 1;

const parlorLevels = [
    {
        level: 1,
        boxes: {
            A: { statement: "The prize is in Box A.", correct: false },
            B: { statement: "The prize is not in Box C.", correct: true },
            C: { statement: "The prize is in Box A or Box B.", correct: false }
        }
    },
    {
        level: 2,
        boxes: {
            A: { statement: "The prize is in Box B.", correct: false },
            B: { statement: "The prize is not in Box A.", correct: false },
            C: { statement: "The prize is in Box B or Box C.", correct: true }
        }
    },
    {
        level: 3,
        boxes: {
            A: { statement: "The prize is in Box C.", correct: true },
            B: { statement: "The prize is not in Box B.", correct: false },
            C: { statement: "The prize is in Box A or Box C.", correct: false }
        }
    }
];

function initParlorGame(container) {
    parlorCurrentLevel = 1;
    loadParlorLevel(container);
}

function loadParlorLevel(container) {
    container.innerHTML = "";

    if (parlorCurrentLevel > 3) {
        container.innerHTML = `
            <div style="text-align:center; padding: 40px 0;">
                <h3 style="color:var(--tm-gold); font-size:1.8rem; margin-bottom:15px;">Game Complete</h3>
                <p style="margin-bottom:25px;">You have solved all logic levels!</p>
                <button class="tm-btn" onclick="exitGameRunner(); document.getElementById('win-arcade').classList.add('active');">BACK TO ARCADE</button>
            </div>
        `;
        return;
    }

    const lvlData = parlorLevels[parlorCurrentLevel - 1];

    const rootEl = document.createElement('div');
    rootEl.className = 'parlor-container';

    const layoutEl = document.createElement('div');
    layoutEl.className = 'parlor-layout';

    const gameSection = document.createElement('div');
    gameSection.className = 'parlor-game-section';

    const lvlInd = document.createElement('p');
    lvlInd.className = 'parlor-level-indicator';
    lvlInd.textContent = `Level ${lvlData.level} / 3`;
    gameSection.appendChild(lvlInd);

    const boxesContainer = document.createElement('div');
    boxesContainer.className = 'parlor-boxes';

    // If XRAY cheat is active, determine one incorrect box to cross out
    let boxToCheat = null;
    if (activeCheats.XRAY) {
        const incorrectKeys = Object.keys(lvlData.boxes).filter(k => !lvlData.boxes[k].correct);
        boxToCheat = incorrectKeys[Math.floor(Math.random() * incorrectKeys.length)];
    }

    Object.keys(lvlData.boxes).forEach(letter => {
        const boxData = lvlData.boxes[letter];
        const card = document.createElement('div');
        card.className = 'parlor-box-card';

        if (letter === boxToCheat) {
            card.classList.add('cheat-marked');
        }

        card.innerHTML = `
            <div class="parlor-drawer-container">
                <div class="parlor-drawer-wrapper">
                    <div class="parlor-drawer-interior">
                        <div class="parlor-drawer-prize" style="display: ${boxData.correct ? 'block' : 'none'};"></div>
                    </div>
                    <div class="parlor-drawer-face">
                        <div class="parlor-drawer-handle"></div>
                        <div class="parlor-drawer-keyhole"></div>
                        <div class="parlor-letter">${letter}</div>
                    </div>
                </div>
            </div>
            <div class="parlor-statement">"${boxData.statement}"</div>
        `;

        if (letter !== boxToCheat) {
            card.addEventListener('click', () => {
                handleParlorResult(card, boxData.correct, container);
            });
        }

        boxesContainer.appendChild(card);
    });

    gameSection.appendChild(boxesContainer);

    const statusText = document.createElement('p');
    statusText.className = 'parlor-status';
    statusText.id = 'parlor-status-el';
    statusText.textContent = "Click on the box you think contains the prize.";
    gameSection.appendChild(statusText);

    // Mute button for background music
    const muteBtn = document.createElement('button');
    muteBtn.className = 'bp-mute-btn tm-btn-sm';
    muteBtn.textContent = bluePrinceMuted ? '🔇 UNMUTE MUSIC' : '🔊 MUTE MUSIC';
    muteBtn.classList.toggle('muted', bluePrinceMuted);
    muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleBluePrinceMute();
    });
    gameSection.appendChild(muteBtn);

    layoutEl.appendChild(gameSection);

    // Consistent rules panel on the right
    const rulesPanel = document.createElement('div');
    rulesPanel.className = 'parlor-rules-panel';
    rulesPanel.innerHTML = `
        <h4>Game Rules</h4>
        <ol class="parlor-rules-list">
            <li>Only one box contains the prize.</li>
            <li>At least one statement is True.</li>
            <li>At least one statement is False.</li>
        </ol>
    `;
    layoutEl.appendChild(rulesPanel);

    rootEl.appendChild(layoutEl);
    container.appendChild(rootEl);
}

function spawnParlorParticles(card, isCorrect) {
    const container = card.querySelector('.parlor-drawer-container');
    const color = isCorrect ? '#ffd700' : '#a0a0a0';
    for (let i = 0; i < 20; i++) {
        const particle = document.createElement('div');
        particle.className = 'parlor-particle';
        particle.style.background = color;

        const size = isCorrect ? (3 + Math.random() * 4) : (4 + Math.random() * 5);
        particle.style.width = size + 'px';
        particle.style.height = size + 'px';

        // Center of the drawer opening
        particle.style.left = '60px';
        particle.style.top = '50px';

        if (isCorrect) {
            particle.style.boxShadow = `0 0 6px ${color}`;
        } else {
            particle.style.borderRadius = '50%';
        }

        container.appendChild(particle);

        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
        const speed = isCorrect ? (1.0 + Math.random() * 2.5) : (0.5 + Math.random() * 1.5);
        let vx = Math.cos(angle) * speed;
        let vy = Math.sin(angle) * speed;
        let px = 60;
        let py = 50;
        let opacity = 1.0;

        function updateParticle() {
            px += vx;
            py += vy;
            if (isCorrect) {
                vy += 0.04; // gravity pulls gold down
            } else {
                vy -= 0.01; // dust floats slightly up
                vx *= 0.98;
            }
            opacity -= isCorrect ? 0.018 : 0.015;

            particle.style.transform = `translate3d(${px - 60}px, ${py - 50}px, 0)`;
            particle.style.opacity = opacity;

            if (opacity > 0) {
                requestAnimationFrame(updateParticle);
            } else {
                particle.remove();
            }
        }
        requestAnimationFrame(updateParticle);
    }
}

function handleParlorResult(card, isCorrect, container) {
    const statusEl = document.getElementById('parlor-status-el');

    document.querySelectorAll('.parlor-box-card').forEach(c => {
        c.style.pointerEvents = 'none';
    });

    if (isCorrect) {
        if (parlorCurrentLevel === 3) {
            playVictorySound();
        } else {
            playSuccessSound();
        }
        card.classList.add('open-correct');
        spawnParlorParticles(card, true);
        statusEl.style.color = '#00ff00';
        statusEl.textContent = "Correct! +100 points.";
        addPoints(100);

        setTimeout(() => {
            parlorCurrentLevel++;
            loadParlorLevel(container);
        }, 2000);
    } else {
        playBuzzerSound();
        card.classList.add('open-incorrect');
        spawnParlorParticles(card, false);
        statusEl.style.color = '#ff3333';
        statusEl.textContent = "Wrong! Restarting this level.";

        setTimeout(() => {
            loadParlorLevel(container);
        }, 2000);
    }
}


// ================= GAME B: MORA JAI BOX (GRID TOGGLE) =================
// 3x3 array values: 0 = grey, 1 = white, 2 = black, 3 = red
let morajaiState = [0, 1, 0, 2, 3, 0, 1, 0, 1];
let morajaiLitCorners = {
    0: false, // top-left
    2: false, // top-right
    6: false, // bottom-left
    8: false  // bottom-right
};

function initMoraJaiGame(container) {
    morajaiState = [0, 1, 0, 2, 3, 0, 1, 0, 1];
    morajaiLitCorners = {
        0: false,
        2: false,
        6: false,
        8: false
    };
    renderMoraJai(container);
}

function renderMoraJai(container) {
    container.innerHTML = "";

    const rootEl = document.createElement('div');
    rootEl.className = 'morajai-container';

    // Create layout wrapper for two-column structure
    const layout = document.createElement('div');
    layout.className = 'morajai-layout';

    // Left column: Interactive Game Section
    const gameSection = document.createElement('div');
    gameSection.className = 'morajai-game-section';

    const desc = document.createElement('p');
    desc.className = 'morajai-desc';
    desc.textContent = "Manipulate colors to get Red in all four corners of the grid. Click the pentagons to light them up.";
    gameSection.appendChild(desc);

    const outerWrapper = document.createElement('div');
    outerWrapper.className = 'grid-outer-wrapper';

    // Corners
    const corners = [
        { index: 0, class: 'target-tl' },
        { index: 2, class: 'target-tr' },
        { index: 6, class: 'target-bl' },
        { index: 8, class: 'target-br' }
    ];

    corners.forEach(c => {
        const pent = document.createElement('div');
        pent.className = `corner-pentagon ${c.class}`;
        if (morajaiLitCorners[c.index]) {
            pent.classList.add('lit');
        }

        const inner = document.createElement('div');
        inner.className = 'pentagon-inner';
        inner.textContent = '';
        pent.appendChild(inner);

        pent.addEventListener('click', () => handleCornerClick(c.index, container));
        outerWrapper.appendChild(pent);
    });

    // Grid
    const grid = document.createElement('div');
    grid.className = 'morajai-grid-3x3';

    for (let i = 0; i < 9; i++) {
        const tile = document.createElement('div');
        const val = morajaiState[i];
        tile.className = `grid-tile ${getTileColorClass(val)}`;

        tile.addEventListener('click', () => handleTileClick(i, container));
        grid.appendChild(tile);
    }

    outerWrapper.appendChild(grid);
    gameSection.appendChild(outerWrapper);

    const statusText = document.createElement('p');
    statusText.className = 'morajai-status';
    statusText.id = 'morajai-status-el';
    statusText.textContent = "Click tiles to shift colors.";
    gameSection.appendChild(statusText);

    layout.appendChild(gameSection);

    // Right column: Rules Reference Panel
    const rulesPanel = document.createElement('div');
    rulesPanel.className = 'morajai-rules-panel';

    const rulesTitle = document.createElement('h4');
    rulesTitle.textContent = "Mora Jai Rules";
    rulesPanel.appendChild(rulesTitle);

    const rulesList = document.createElement('ul');
    rulesList.className = 'morajai-rules-list';

    const rules = [
        "• <b>Grey</b>: Inactive; does nothing.",
        "• <b>White</b>: Swaps self and adjacent tiles between White and Grey.",
        "• <b>Black</b>: Shifts all three tiles in its row to the right.",
        "• <b>Red</b>: Cycles colors globally: White → Black, Black → Red, Red → White.",
        "• <b>Goal</b>: Make all 4 corners Red, then click corner pentagons to light them up.",
        "• <b>Warning</b>: Clicking a pentagon when its grid tile is not Red resets the box!"
    ];

    rules.forEach(r => {
        const li = document.createElement('li');
        li.innerHTML = r;
        rulesList.appendChild(li);
    });

    rulesPanel.appendChild(rulesList);
    layout.appendChild(rulesPanel);

    rootEl.appendChild(layout);
    container.appendChild(rootEl);
}

function getTileColorClass(val) {
    if (val === 0) return 'tile-grey';
    if (val === 1) return 'tile-white';
    if (val === 2) return 'tile-black';
    return 'tile-red';
}

function handleTileClick(index, container) {
    const color = morajaiState[index];
    const row = Math.floor(index / 3);
    const col = index % 3;

    if (color === 0) {
        // Grey: does nothing
        return;
    } else if (color === 1) {
        // White: swap chime
        playClickSound();
        const targets = [
            index, // self
            row > 0 ? index - 3 : null, // up
            row < 2 ? index + 3 : null, // down
            col > 0 ? index - 1 : null, // left
            col < 2 ? index + 1 : null  // right
        ].filter(x => x !== null);

        targets.forEach(t => {
            if (morajaiState[t] === 1) {
                morajaiState[t] = 0;
            } else if (morajaiState[t] === 0) {
                morajaiState[t] = 1;
            }
        });
    } else if (color === 2) {
        // Black: moves all three tiles in its row to the right (wrap around)
        playStoneSlideSound();
        const rStart = row * 3;
        const tempVal = morajaiState[rStart + 2];
        morajaiState[rStart + 2] = morajaiState[rStart + 1];
        morajaiState[rStart + 1] = morajaiState[rStart];
        morajaiState[rStart] = tempVal;
    } else if (color === 3) {
        // Red: globally transforms white -> black, black -> red, red -> white
        playColorCycleSound();
        for (let i = 0; i < 9; i++) {
            if (morajaiState[i] === 1) {
                morajaiState[i] = 2;
            } else if (morajaiState[i] === 2) {
                morajaiState[i] = 3;
            } else if (morajaiState[i] === 3) {
                morajaiState[i] = 1;
            }
        }
    }

    renderMoraJai(container);
}

function handleCornerClick(cornerIndex, container) {
    const gridColor = morajaiState[cornerIndex];

    if (gridColor === 3) {
        // Correct corner turns red!
        morajaiLitCorners[cornerIndex] = true;
        playLockSatisfyingClickSound();

        // Re-render so the lit corner is drawn as red immediately
        renderMoraJai(container);

        // Check if all 4 corners are lit
        const allLit = morajaiLitCorners[0] && morajaiLitCorners[2] && morajaiLitCorners[6] && morajaiLitCorners[8];
        const statusEl = document.getElementById('morajai-status-el');

        if (allLit) {
            morajaiCompleted = true;
            playVictorySound();
            statusEl.style.color = '#00ff00';
            statusEl.textContent = "Box Opened! +150 points.";
            addPoints(150);

            // disable further grid clicks in this session
            document.querySelectorAll('.grid-tile, .corner-pentagon').forEach(el => {
                el.style.pointerEvents = 'none';
            });

            // Disable and mark the play button in the arcade selector card
            const morajaiBtn = document.querySelector('.arcade-card[data-game="morajai"] .btn-play-game');
            if (morajaiBtn) {
                morajaiBtn.disabled = true;
                morajaiBtn.textContent = "COMPLETED";
                morajaiBtn.style.opacity = "0.5";
                morajaiBtn.style.pointerEvents = "none";
            }

            setTimeout(() => {
                exitGameRunner();
                document.getElementById('win-arcade').classList.add('active');
            }, 2000);
        } else {
            statusEl.style.color = '#ffff00';
            statusEl.textContent = "Corner activated! Light up the rest.";
        }
    } else {
        // Wrong corner clicked: resets grid and pentagons
        playBuzzerSound();
        const statusEl = document.getElementById('morajai-status-el');
        statusEl.style.color = '#ff3333';
        statusEl.textContent = "Wrong corner color! Resetting box...";

        morajaiState = [0, 1, 0, 2, 3, 0, 1, 0, 1];
        morajaiLitCorners = {
            0: false,
            2: false,
            6: false,
            8: false
        };

        // Disable temporarily during reset transition
        document.querySelectorAll('.grid-tile, .corner-pentagon').forEach(el => {
            el.style.pointerEvents = 'none';
        });

        setTimeout(() => {
            renderMoraJai(container);
        }, 1500);
    }
}



// ================= GAME C: JUNIMO KART (PLATFORMER) =================
const junimoBgImg = new Image();
junimoBgImg.src = 'junimo_bg.png';
const junimoSpritesImg = new Image();
junimoSpritesImg.src = 'junimo_sprites.png';

function initJunimoKart(container) {
    container.innerHTML = "";
    playJunimoMusic();

    let highScore = parseFloat(localStorage.getItem('junimo_high_score') || 0);

    const titleEl = document.createElement('div');
    titleEl.className = 'chocobo-title-screen junimo-title-screen';
    titleEl.style.height = '450px';

    const titleH2 = document.createElement('h2');
    titleH2.className = 'chocobo-title';
    titleH2.textContent = "JUNIMO KART";
    titleEl.appendChild(titleH2);

    const subtitle = document.createElement('div');
    subtitle.style.fontFamily = 'var(--font-mono)';
    subtitle.style.fontSize = '0.8rem';
    subtitle.style.color = 'var(--text-gray)';
    subtitle.style.letterSpacing = '2px';
    subtitle.style.zIndex = '1';
    subtitle.textContent = 'GLOWSHROOM GROTTO';
    titleEl.appendChild(subtitle);

    const hsDiv = document.createElement('div');
    hsDiv.className = 'chocobo-high-score';
    hsDiv.innerHTML = `HIGH SCORE: <span style="color: var(--tm-gold-bright); font-weight: bold;">${Math.floor(highScore)}</span>m`;
    titleEl.appendChild(hsDiv);

    const btnGroup = document.createElement('div');
    btnGroup.className = 'chocobo-menu-buttons';

    const btnStart = document.createElement('button');
    btnStart.className = 'tm-btn';
    btnStart.textContent = "START GAME";
    btnStart.style.padding = "6px 20px";
    btnGroup.appendChild(btnStart);

    const btnMute = document.createElement('button');
    btnMute.className = 'tm-btn-sm';
    let isMuted = localStorage.getItem('junimo_music_muted') === 'true';
    if (junimoMusic) {
        junimoMusic.muted = isMuted;
    }
    btnMute.textContent = isMuted ? "🔇 Music: Off" : "🔊 Music: On";
    btnGroup.appendChild(btnMute);

    titleEl.appendChild(btnGroup);
    container.appendChild(titleEl);

    btnMute.addEventListener('click', (e) => {
        e.stopPropagation();
        let currentMute = localStorage.getItem('junimo_music_muted') === 'true';
        currentMute = !currentMute;
        localStorage.setItem('junimo_music_muted', currentMute ? 'true' : 'false');
        if (junimoMusic) {
            junimoMusic.muted = currentMute;
        }
        btnMute.textContent = currentMute ? "🔇 Music: Off" : "🔊 Music: On";
        playClickSound();
    });

    btnStart.addEventListener('click', () => {
        playClickSound();
        runJunimoGame();
    });

    function runJunimoGame() {
        playJunimoMusic();
        container.innerHTML = "";

        const rootEl = document.createElement('div');
        rootEl.className = 'canvas-game-container';

        const canvas = document.createElement('canvas');
        canvas.width = 825;
        canvas.height = 450;
        canvas.className = 'game-canvas';
        rootEl.appendChild(canvas);

        const desc = document.createElement('p');
        desc.className = 'canvas-controls-desc';
        desc.textContent = "CONTROLS: Click or hold Spacebar to jump. Hold longer to jump higher.";
        rootEl.appendChild(desc);

        container.appendChild(rootEl);

        const ctx = canvas.getContext('2d');

        // Physics parameters
        let scoreMultiplier = activeCheats.DOUBLE ? 2 : 1;
        let speedMod = activeCheats.SLOW ? 0.5 : 1.0;

        const virtualWidth = 550;
        const virtualHeight = 300;

        let cart = {
            x: 80,
            y: 200,
            vy: 0,
            width: 20,
            height: 20,
            gravity: 0.35 * speedMod,
            jumpForce: -5.8 * speedMod,
            isOnGround: false
        };

        let obstacles = [];
        let gems = [];
        let platforms = [
            { x: 0, w: 300, y: 240 },
            { x: 380, w: 220, y: 220 },
            { x: 680, w: 200, y: 240 },
            { x: 950, w: 250, y: 200 },
            { x: 1280, w: 300, y: 230 }
        ];

        // Generate tracks out to 4000px
        let lastX = 1580;
        while (lastX < 4000) {
            let gap = 90 + Math.random() * 60;
            let w = 150 + Math.random() * 150;
            let y = 180 + Math.random() * 70;
            platforms.push({ x: lastX + gap, w: w, y: y });

            // Maybe spawn a gem
            if (Math.random() > 0.4) {
                gems.push({
                    x: lastX + gap + w / 2,
                    y: y - 40,
                    radius: 6,
                    collected: false
                });
            }

            // Maybe spawn an obstacle
            if (Math.random() > 0.5 && w > 180) {
                obstacles.push({
                    x: lastX + gap + w / 3,
                    y: y - 15,
                    w: 12,
                    h: 15
                });
            }

            lastX = lastX + gap + w;
        }

        // Add finish flag at the end
        const finishLineX = 3500;
        platforms.push({ x: finishLineX, w: 500, y: 220 });

        let cameraX = 0;
        let runDistance = 0;
        let localScore = 0;
        let gameEnded = false;
        let hasWon = false;
        let spaceHeld = false;
        let mouseHeld = false;

        // Controls
        function handleKeyDown(e) {
            if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                if (spaceHeld) return;
                spaceHeld = true;
                if (cart.isOnGround) {
                    cart.vy = cart.jumpForce;
                    cart.isOnGround = false;
                    playClickSound();
                }
            }
        }

        function handleKeyUp(e) {
            if (e.key === ' ' || e.key === 'Spacebar') {
                spaceHeld = false;
            }
        }

        function handleCanvasMouseDown(e) {
            e.preventDefault();
            mouseHeld = true;
            if (cart.isOnGround) {
                cart.vy = cart.jumpForce;
                cart.isOnGround = false;
                playClickSound();
            }
        }

        function handleCanvasMouseUp(e) {
            e.preventDefault();
            mouseHeld = false;
        }

        function handleCanvasMouseLeave() {
            mouseHeld = false;
        }

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('keyup', handleKeyUp);
        canvas.addEventListener('mousedown', handleCanvasMouseDown);
        canvas.addEventListener('mouseup', handleCanvasMouseUp);
        canvas.addEventListener('mouseleave', handleCanvasMouseLeave);

        // Store handlers for cleanup on window close
        activeGameKeyHandler = handleKeyDown;

        function loop() {
            update();
            if (!gameEnded) {
                draw();
                gameLoopId = requestAnimationFrame(loop);
            }
        }

        function update() {
            if (gameEnded) return;

            // Move cart forward
            let scrollSpeed = 2.5 * speedMod;
            cart.x += scrollSpeed;
            cameraX = cart.x - 80;
            runDistance = Math.floor(cart.x);

            // Physics (jump height control by holding space or mouse)
            let currentGravity = cart.gravity;
            if ((spaceHeld || mouseHeld) && cart.vy < 0) {
                currentGravity = cart.gravity * 0.45;
            }
            cart.vy += currentGravity;
            cart.y += cart.vy;

            // Ground collision
            cart.isOnGround = false;
            for (let plat of platforms) {
                if (cart.x + cart.width > plat.x && cart.x < plat.x + plat.w) {
                    if (cart.y + cart.height >= plat.y && cart.y + cart.height - cart.vy <= plat.y + 10) {
                        cart.y = plat.y - cart.height;
                        cart.vy = 0;
                        cart.isOnGround = true;
                        break;
                    }
                }
            }

            // Check gem collision
            for (let gem of gems) {
                if (!gem.collected && Math.abs(cart.x + cart.width / 2 - gem.x) < 20 && Math.abs(cart.y + cart.height / 2 - gem.y) < 20) {
                    gem.collected = true;
                    localScore += 10 * scoreMultiplier;
                    playClickSound();
                }
            }

            // Check obstacle collision
            for (let obs of obstacles) {
                if (cart.x + cart.width > obs.x && cart.x < obs.x + obs.w &&
                    cart.y + cart.height > obs.y && cart.y < obs.y + obs.h) {
                    endGame(false);
                }
            }

            // Fall off screen
            if (cart.y > virtualHeight) {
                endGame(false);
            }

            // Finish line reach
            if (cart.x >= finishLineX + 50) {
                endGame(true);
            }
        }

        function endGame(won) {
            gameEnded = true;
            hasWon = won;
            stopJunimoMusic();

            let existingHighScore = parseFloat(localStorage.getItem('junimo_high_score') || 0);
            let isNewHighScore = runDistance > existingHighScore;
            if (isNewHighScore) {
                localStorage.setItem('junimo_high_score', runDistance);
            }

            let finalPoints = 0;
            if (won || isNewHighScore) {
                playVictorySound();
                if (won) {
                    finalPoints = 200 * scoreMultiplier + localScore;
                } else {
                    finalPoints = Math.floor(runDistance / 20) * scoreMultiplier + localScore;
                }
            } else {
                playBuzzerSound();
                finalPoints = Math.floor(runDistance / 20) * scoreMultiplier + localScore;
            }

            // Cap single run points contribution at max 250
            finalPoints = Math.min(finalPoints, 250);
            addPoints(finalPoints);

            // Clean listeners
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('keyup', handleKeyUp);
            canvas.removeEventListener('mousedown', handleCanvasMouseDown);
            canvas.removeEventListener('mouseup', handleCanvasMouseUp);
            canvas.removeEventListener('mouseleave', handleCanvasMouseLeave);

            // Draw End card overlay (scaled 1.5x)
            ctx.save();
            ctx.scale(1.5, 1.5);

            ctx.fillStyle = 'rgba(0,0,0,0.85)';
            ctx.fillRect(0, 0, virtualWidth, virtualHeight);

            if (isNewHighScore) {
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 24px Cinzel';
                ctx.textAlign = 'center';
                ctx.fillText('NEW HIGH SCORE!', virtualWidth / 2, virtualHeight / 2 - 45);
            } else {
                ctx.fillStyle = won ? '#00ff00' : '#ff3333';
                ctx.font = 'bold 24px Cinzel';
                ctx.textAlign = 'center';
                ctx.fillText(won ? 'Track Completed!' : 'Cart Crashed!', virtualWidth / 2, virtualHeight / 2 - 45);
            }

            ctx.fillStyle = '#fff';
            ctx.font = '14px Courier Prime';
            ctx.fillText(`Run Distance: ${runDistance}m`, virtualWidth / 2, virtualHeight / 2 - 10);
            ctx.fillText(`Gems Collected: ${localScore} pts`, virtualWidth / 2, virtualHeight / 2 + 10);
            ctx.fillText(`Total Run Score: ${finalPoints} pts`, virtualWidth / 2, virtualHeight / 2 + 30);

            ctx.fillStyle = '#ffd700';
            ctx.font = '14px Courier Prime';
            ctx.fillText(`Best Distance: ${Math.max(runDistance, existingHighScore)}m`, virtualWidth / 2, virtualHeight / 2 + 55);

            ctx.fillStyle = varColor('tm-gold-bright') || '#e8c85c';
            ctx.font = 'bold 12px Courier Prime';
            ctx.fillText('PRESS SPACEBAR OR CLICK TO RUN AGAIN', virtualWidth / 2, virtualHeight / 2 + 85);
            ctx.fillText('CLICK "BACK TO ARCADE" TO EXIT', virtualWidth / 2, virtualHeight / 2 + 105);

            ctx.restore();

            // Set up restart listeners
            function handleRestartKeyDown(e) {
                if (e.key === ' ' || e.key === 'Spacebar') {
                    e.preventDefault();
                    cleanupAndRestart();
                }
            }
            function restartOnClick(e) {
                e.preventDefault();
                cleanupAndRestart();
            }
            function cleanupAndRestart() {
                canvas.removeEventListener('click', restartOnClick);
                document.removeEventListener('keydown', handleRestartKeyDown);
                runJunimoGame();
            }
            document.addEventListener('keydown', handleRestartKeyDown);
            canvas.addEventListener('click', restartOnClick);
            activeGameKeyHandler = handleRestartKeyDown;
        }

        function draw() {
            ctx.save();
            ctx.scale(1.5, 1.5);
            ctx.clearRect(0, 0, virtualWidth, virtualHeight);

            // Draw scrolling background image
            if (junimoBgImg.complete && junimoBgImg.naturalWidth !== 0) {
                // Parallax scroll at half the camera speed
                let bgOffset = -(cameraX * 0.3) % virtualWidth;
                ctx.drawImage(junimoBgImg, bgOffset, 0, virtualWidth, virtualHeight);
                ctx.drawImage(junimoBgImg, bgOffset + virtualWidth, 0, virtualWidth, virtualHeight);
            } else {
                ctx.fillStyle = '#100608';
                ctx.fillRect(0, 0, virtualWidth, virtualHeight);

                // Draw starry space sky
                ctx.fillStyle = '#fff';
                for (let i = 0; i < 20; i++) {
                    let sx = (i * 97) % virtualWidth;
                    let sy = (i * 43) % 150;
                    ctx.fillRect(sx, sy, 1, 1);
                }
            }

            // Draw platforms
            ctx.fillStyle = '#1e1112';

            platforms.forEach(plat => {
                if (plat.x + plat.w > cameraX && plat.x < cameraX + virtualWidth) {
                    let drawX = plat.x - cameraX;
                    if (junimoSpritesImg.complete && junimoSpritesImg.naturalWidth > 0) {
                        // Fill platform support below rails
                        ctx.fillRect(drawX, plat.y + 8, plat.w, virtualHeight - (plat.y + 8));

                        let railW = 32;
                        let railH = 10;
                        for (let rx = 0; rx < plat.w; rx += railW) {
                            let partW = Math.min(railW, plat.w - rx);
                            ctx.drawImage(
                                junimoSpritesImg,
                                18, 50, partW, railH,
                                drawX + rx, plat.y, partW, railH
                            );
                        }
                    } else {
                        // Fallback to vector rails
                        ctx.strokeStyle = '#c5a059';
                        ctx.lineWidth = 4;
                        ctx.fillRect(drawX, plat.y, plat.w, virtualHeight - plat.y);
                        ctx.strokeRect(drawX, plat.y, plat.w, virtualHeight - plat.y);

                        // Draw ties
                        ctx.strokeStyle = '#554433';
                        ctx.lineWidth = 2;
                        for (let tx = 10; tx < plat.w; tx += 20) {
                            ctx.beginPath();
                            ctx.moveTo(drawX + tx, plat.y);
                            ctx.lineTo(drawX + tx, plat.y + 10);
                            ctx.stroke();
                        }
                    }
                }
            });

            // Draw gems
            gems.forEach(gem => {
                if (!gem.collected && gem.x > cameraX && gem.x < cameraX + virtualWidth) {
                    if (junimoSpritesImg.complete && junimoSpritesImg.naturalWidth > 0) {
                        ctx.drawImage(
                            junimoSpritesImg,
                            52, 19, 8, 10,
                            gem.x - cameraX - gem.radius, gem.y - gem.radius,
                            gem.radius * 2, gem.radius * 2
                        );
                    } else {
                        ctx.fillStyle = '#00ffff';
                        ctx.shadowColor = '#00ffff';
                        ctx.shadowBlur = 6;
                        ctx.beginPath();
                        ctx.arc(gem.x - cameraX, gem.y, gem.radius, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.shadowBlur = 0;
                    }
                }
            });

            // Draw obstacles (rocks)
            obstacles.forEach(obs => {
                if (obs.x > cameraX && obs.x < cameraX + virtualWidth) {
                    if (junimoSpritesImg.complete && junimoSpritesImg.naturalWidth > 0) {
                        ctx.drawImage(
                            junimoSpritesImg,
                            16, 0, 12, 15,
                            obs.x - cameraX, obs.y, obs.w, obs.h
                        );
                    } else {
                        ctx.fillStyle = '#888';
                        ctx.fillRect(obs.x - cameraX, obs.y, obs.w, obs.h);
                        // details
                        ctx.fillStyle = '#555';
                        ctx.fillRect(obs.x - cameraX + 2, obs.y + 2, 4, 4);
                    }
                }
            });

            // Draw Checkered Finish Flag
            if (finishLineX > cameraX && finishLineX < cameraX + virtualWidth) {
                let flagX = finishLineX - cameraX;

                // Draw wooden pole
                ctx.fillStyle = '#5c3a21'; // wooden brown
                ctx.fillRect(flagX, 150, 4, 70);

                // Draw black border around flag
                ctx.fillStyle = '#000000';
                ctx.fillRect(flagX + 4, 150, 26, 18);

                // Draw checkered pattern inside (6x4 grid of 4x4 blocks)
                for (let row = 0; row < 4; row++) {
                    for (let col = 0; col < 6; col++) {
                        ctx.fillStyle = ((row + col) % 2 === 0) ? '#ffffff' : '#111111';
                        ctx.fillRect(flagX + 5 + col * 4, 151 + row * 4, 4, 4);
                    }
                }
            }

            // Draw Cart
            if (junimoSpritesImg.complete && junimoSpritesImg.naturalWidth > 0) {
                let srcY = 17; // Flat frame by default when on ground
                let srcH = 16;

                if (!cart.isOnGround) {
                    if (cart.vy < 0) {
                        srcY = 33; // Slanted up (jumping)
                        srcH = 16;
                    } else {
                        srcY = 50; // Slanted down (falling)
                        srcH = 19;
                    }
                }

                let drawH = Math.round(srcH * (26 / 16));
                let drawY = cart.y + 20 - drawH; // align bottom with rails
                ctx.drawImage(
                    junimoSpritesImg,
                    0, srcY, 14, srcH,
                    cart.x - cameraX - 2, drawY, 24, drawH
                );
            } else {
                ctx.fillStyle = '#ffff00';
                ctx.fillRect(cart.x - cameraX, cart.y, cart.width, cart.height);

                // Wheels fallback
                ctx.fillStyle = '#555';
                ctx.beginPath();
                ctx.arc(cart.x - cameraX + 4, cart.y + cart.height, 4, 0, Math.PI * 2);
                ctx.arc(cart.x - cameraX + cart.width - 4, cart.y + cart.height, 4, 0, Math.PI * 2);
                ctx.fill();
            }

            // UI overlay (distance, gems)
            ctx.fillStyle = '#fff';
            ctx.font = '12px Courier Prime';
            ctx.textAlign = 'left';
            ctx.fillText(`DISTANCE: ${runDistance}m / 3500m`, 20, 30);
            ctx.fillText(`SCORE: ${localScore}`, 20, 50);

            if (activeCheats.SLOW) {
                ctx.fillStyle = '#00ff00';
                ctx.fillText('SLOW DIAGNOSTIC ACTIVE (0.5X SPEED)', 20, 70);
            }

            ctx.restore();
        }

        loop();
    }
}
// ================= GAME D: FISHING GAME (BOBBER PHYSICS) =================
function initFishingGame(container) {
    playFishingMusic();
    container.innerHTML = "";
    const rootEl = document.createElement('div');
    rootEl.className = 'fishing-container';

    // Shaft/Track UI
    const shaft = document.createElement('div');
    shaft.className = 'fishing-shaft';

    const canvas = document.createElement('canvas');
    canvas.id = 'fishing-canvas';
    canvas.width = 60;
    canvas.height = 350;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    shaft.appendChild(canvas);

    rootEl.appendChild(shaft);

    // Sidebar info UI
    const sidebar = document.createElement('div');
    sidebar.className = 'fishing-sidebar';

    const scoreMultiplier = activeCheats.DOUBLE ? 2 : 1;
    const isMagnet = activeCheats.MAGNET;

    // Bobber sizing config
    const bobberHeight = isMagnet ? 240 : 80;

    sidebar.innerHTML = `
        <div class="catch-meter-wrapper">
            <span class="catch-meter-label">CATCH PROGRESS</span>
            <div class="catch-meter-track">
                <div id="catch-bar" class="catch-meter-bar"></div>
            </div>
        </div>
        <p class="fishing-status" id="fish-status-el">Keep the fish inside the green bar.</p>
        <p class="fishing-instructions"><strong>CONTROLS:</strong> Hold Spacebar or click-and-hold to move the bar up. Release to let it fall.</p>
    `;

    if (isMagnet) {
        const cheatLabel = document.createElement('span');
        cheatLabel.className = 'cheat-tag';
        cheatLabel.textContent = 'MAGNET ACTIVE (3X FILTER)';
        sidebar.appendChild(cheatLabel);
    }

    rootEl.appendChild(sidebar);
    container.appendChild(rootEl);

    // Physics variables
    let gameEnded = false;
    let spacePressed = false;

    let bobberY = 150; // top is 0, bottom is 350 - bobberHeight
    let bobberVy = 0;
    const gravity = 0.15;
    const thrust = -0.38;

    let fishY = 180;
    let fishTargetY = 180;
    let fishTargetTimer = 0;
    let fishVy = 0;

    let catchProgress = 15; // start with a small buffer

    // Procedural elements arrays
    const bubbles = [];
    const particles = [];

    // Event listeners
    function handleKeyDown(e) {
        if (e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            spacePressed = true;
        }
    }

    function handleKeyUp(e) {
        if (e.key === ' ' || e.key === 'Spacebar') {
            spacePressed = false;
        }
    }

    // Mouse inputs
    function handleMouseDown() {
        spacePressed = true;
    }

    function handleMouseUp() {
        spacePressed = false;
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    container.addEventListener('mousedown', handleMouseDown);
    container.addEventListener('mouseup', handleMouseUp);

    function spawnRipples(x, y) {
        for (let i = 0; i < 6; i++) {
            particles.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                radius: 1.5 + Math.random() * 2.5,
                alpha: 0.8,
                decay: 0.02 + Math.random() * 0.03
            });
        }
    }

    // Animation loop
    const ctx = canvas.getContext('2d');

    function loop() {
        update();
        draw();
        if (!gameEnded) {
            gameLoopId = requestAnimationFrame(loop);
        }
    }

    function update() {
        if (gameEnded) return;

        // 1. Bobber Physics (Limits: 0 to 350 - bobberHeight)
        if (spacePressed) {
            bobberVy += thrust;
        } else {
            bobberVy += gravity;
        }

        bobberY += bobberVy;

        // Boundary collision/damping
        const maxBobberY = 350 - bobberHeight;
        if (bobberY < 0) {
            bobberY = 0;
            bobberVy = 0;
        } else if (bobberY > maxBobberY) {
            bobberY = maxBobberY;
            bobberVy = 0;
        }

        // 2. Fish AI movement
        fishTargetTimer -= 16; // rough ms per frame
        if (fishTargetTimer <= 0) {
            const oldTargetY = fishTargetY;
            fishTargetY = Math.random() * 320; // limits of fish center
            fishTargetTimer = 800 + Math.random() * 1200; // time to next target

            // Spawn splash ripple when fish jerks direction/starts moving to a new target
            if (Math.abs(fishTargetY - oldTargetY) > 80) {
                spawnRipples(35, fishY + 14);
            }
        }

        // Move towards target smoothly
        const prevFishY = fishY;
        fishY += (fishTargetY - fishY) * 0.05;
        fishVy = fishY - prevFishY;

        // Update air bubbles
        if (Math.random() < 0.04 && bubbles.length < 15) {
            bubbles.push({
                x: 10 + Math.random() * 40,
                y: 360,
                radius: 1 + Math.random() * 2.5,
                speed: 0.5 + Math.random() * 1.0,
                swaySpeed: 0.002 + Math.random() * 0.003,
                swayWidth: 2 + Math.random() * 4,
                swayOffset: Math.random() * Math.PI * 2
            });
        }
        for (let i = bubbles.length - 1; i >= 0; i--) {
            const b = bubbles[i];
            b.y -= b.speed;
            b.x += Math.sin(Date.now() * b.swaySpeed + b.swayOffset) * 0.2;
            if (b.y < -10) {
                bubbles.splice(i, 1);
            }
        }

        // Update ripple particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            if (p.alpha <= 0) {
                particles.splice(i, 1);
            }
        }

        // 3. Collision and Catch meter
        // Check if fish center is inside green bobber range
        const fishCenter = fishY + 14;
        const fishInside = (fishCenter >= bobberY && fishCenter <= bobberY + bobberHeight);

        const catchBar = document.getElementById('catch-bar');
        const statusEl = document.getElementById('fish-status-el');

        if (fishInside) {
            catchProgress = Math.min(catchProgress + 0.35, 100);
            statusEl.style.color = '#00ff00';
            statusEl.textContent = "Catching...";
        } else {
            catchProgress = Math.max(catchProgress - 0.22, 0);
            statusEl.style.color = '#ff3333';
            statusEl.textContent = "The fish is escaping!";
        }

        if (catchBar) {
            catchBar.style.width = `${catchProgress}%`;
        }

        // Win/Loss conditions
        if (catchProgress >= 100) {
            endGame(true);
        } else if (catchProgress <= 0) {
            endGame(false);
        }
    }

    function draw() {
        if (gameEnded) return;

        // Clear canvas
        ctx.clearRect(0, 0, 60, 350);

        // 1. Draw Deep-sea Aquarium background gradient
        const grad = ctx.createLinearGradient(0, 0, 0, 350);
        grad.addColorStop(0, '#004f7a'); // light-ish deep blue
        grad.addColorStop(1, '#001a2e'); // dark deep blue
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 60, 350);

        // 2. Draw Volumetric Light Caustics (faint dancing light rays)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        const rayTime = Date.now() / 2000;
        // Ray 1
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(15 + Math.sin(rayTime) * 10, 350);
        ctx.lineTo(35 + Math.sin(rayTime + 1.0) * 10, 350);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        // Ray 2
        ctx.beginPath();
        ctx.moveTo(30 + Math.cos(rayTime * 0.8) * 8, 0);
        ctx.lineTo(10 + Math.sin(rayTime * 1.2) * 12, 350);
        ctx.lineTo(40 + Math.cos(rayTime * 1.5) * 8, 350);
        ctx.lineTo(50 + Math.sin(rayTime) * 5, 0);
        ctx.closePath();
        ctx.fill();

        // 3. Draw Swaying Seaweed/Kelp at the bottom
        ctx.fillStyle = '#17b978'; // Green seaweed
        // Strand 1
        const sway1 = Math.sin(Date.now() / 800) * 4;
        ctx.beginPath();
        ctx.moveTo(10, 350);
        ctx.quadraticCurveTo(10 + sway1, 310, 15 + sway1 * 1.5, 280);
        ctx.quadraticCurveTo(20 + sway1, 315, 22, 350);
        ctx.closePath();
        ctx.fill();
        // Strand 2
        const sway2 = Math.sin(Date.now() / 900 + 1.5) * 5;
        ctx.beginPath();
        ctx.moveTo(42, 350);
        ctx.quadraticCurveTo(38 + sway2, 315, 32 + sway2 * 1.2, 275);
        ctx.quadraticCurveTo(46 + sway2, 320, 48, 350);
        ctx.closePath();
        ctx.fill();

        // 4. Draw air bubbles
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1;
        bubbles.forEach(b => {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.stroke();
            // Tiny bubble highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.beginPath();
            ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.3, 0, Math.PI * 2);
            ctx.fill();
        });

        // 5. Draw splash/ripple particles
        particles.forEach(p => {
            ctx.fillStyle = `rgba(135, 206, 250, ${p.alpha})`; // Light sky blue
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
        });

        // 6. Draw the green catch zone (Bobber bar range)
        ctx.fillStyle = 'rgba(23, 185, 120, 0.25)';
        ctx.strokeStyle = '#17b978';
        ctx.lineWidth = 1.5;
        drawRoundRect(ctx, 6, bobberY, 48, bobberHeight, 8, true, true);

        // 7. Draw the red-and-white striped bobber float on the left edge of the catch zone
        const floatX = 12;
        const floatY = bobberY + bobberHeight / 2;
        // Antenna
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(floatX, floatY - 18);
        ctx.lineTo(floatX, floatY + 18);
        ctx.stroke();
        // Red tip
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc(floatX, floatY - 18, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Body: top half red, bottom half white
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc(floatX, floatY, 6.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(floatX, floatY, 6.5, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        // Center black band
        ctx.fillStyle = '#000000';
        ctx.fillRect(floatX - 6.5, floatY - 0.75, 13, 1.5);

        // 8. Draw the animated pixel-art fish
        const fX = 38;
        const fY = fishY + 14;
        const tailWag = Math.sin(Date.now() / 100) * (4 + Math.abs(fishVy) * 2); // tail wags faster/wider if moving fast

        ctx.save();
        ctx.translate(fX, fY);

        // Fish body (main oval)
        ctx.fillStyle = '#ff7a00'; // primary orange
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fish head/snout (pointing left)
        ctx.fillStyle = '#d45d00'; // darker orange shadow
        ctx.beginPath();
        ctx.moveTo(-9, -3.5);
        ctx.quadraticCurveTo(-14, 0, -9, 3.5);
        ctx.closePath();
        ctx.fill();

        // Fish eye
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-7, -1.8, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-7.6, -1.8, 0.7, 0, Math.PI * 2);
        ctx.fill();

        // Dorsal fin (top)
        ctx.fillStyle = '#ffb800'; // yellow highlight
        ctx.beginPath();
        ctx.moveTo(-1, -5.5);
        ctx.quadraticCurveTo(3, -11, 7, -4.5);
        ctx.closePath();
        ctx.fill();

        // Pectoral fin (side)
        ctx.beginPath();
        ctx.moveTo(-1, 1.8);
        ctx.quadraticCurveTo(3, 5.5, 5, 0.8);
        ctx.closePath();
        ctx.fill();

        // Tail fin (swaying vertically at x=9)
        ctx.fillStyle = '#ff5500';
        ctx.beginPath();
        ctx.moveTo(8, -1.5);
        ctx.quadraticCurveTo(12, tailWag - 6.5, 16, tailWag - 8.5);
        ctx.quadraticCurveTo(14, tailWag, 16, tailWag + 8.5);
        ctx.quadraticCurveTo(12, tailWag + 6.5, 8, 1.5);
        ctx.closePath();
        ctx.fill();

        // Fin lines
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(14, tailWag - 3.5);
        ctx.moveTo(9, 0);
        ctx.lineTo(14, tailWag + 3.5);
        ctx.stroke();

        ctx.restore();
    }

    // Helper for rounded rectangles on canvas
    function drawRoundRect(c, x, y, width, height, radius, fill, stroke) {
        c.beginPath();
        c.moveTo(x + radius, y);
        c.lineTo(x + width - radius, y);
        c.quadraticCurveTo(x + width, y, x + width, y + radius);
        c.lineTo(x + width, y + height - radius);
        c.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        c.lineTo(x + radius, y + height);
        c.quadraticCurveTo(x, y + height, x, y + height - radius);
        c.lineTo(x, y + radius);
        c.quadraticCurveTo(x, y, x + radius, y);
        c.closePath();
        if (fill) c.fill();
        if (stroke) c.stroke();
    }

    function endGame(won) {
        gameEnded = true;
        stopFishingMusic();

        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('keyup', handleKeyUp);
        container.removeEventListener('mousedown', handleMouseDown);
        container.removeEventListener('mouseup', handleMouseUp);

        const statusEl = document.getElementById('fish-status-el');

        if (won) {
            playVictorySound();
            statusEl.style.color = '#00ff00';
            statusEl.textContent = "Success! +100 points.";
            addPoints(100);

            setTimeout(() => {
                exitGameRunner();
                document.getElementById('win-arcade').classList.add('active');
            }, 2000);
        } else {
            playBuzzerSound();
            statusEl.style.color = '#ff3333';
            statusEl.textContent = "Oh no! The fish got away.";

            const btnRestart = document.createElement('button');
            btnRestart.className = 'tm-btn-sm';
            btnRestart.textContent = "Try Again";
            btnRestart.style.marginTop = "10px";
            btnRestart.addEventListener('click', () => {
                initFishingGame(container);
            });
            statusEl.parentNode.appendChild(btnRestart);
        }
    }

    loop();
}


// ================= GAME E: CHOCOBO RUN (FF DINO CLONE) =================
function initChocoboRun(container) {
    container.innerHTML = "";
    playChocoboMusic();

    let highScore = parseFloat(localStorage.getItem('chocobo_high_score') || 0);

    const titleEl = document.createElement('div');
    titleEl.className = 'chocobo-title-screen';
    titleEl.style.height = '300px';

    const titleH2 = document.createElement('h2');
    titleH2.className = 'chocobo-title';
    titleH2.textContent = "CHOCOBO RUN";
    titleEl.appendChild(titleH2);

    const hsDiv = document.createElement('div');
    hsDiv.className = 'chocobo-high-score';
    hsDiv.innerHTML = `HIGH SCORE: <span style="color: var(--tm-gold-bright); font-weight: bold;">${Math.floor(highScore)}</span>m`;
    titleEl.appendChild(hsDiv);

    const btnGroup = document.createElement('div');
    btnGroup.className = 'chocobo-menu-buttons';

    const btnStart = document.createElement('button');
    btnStart.className = 'tm-btn';
    btnStart.textContent = "START GAME";
    btnStart.style.padding = "6px 20px";
    btnGroup.appendChild(btnStart);

    const btnMute = document.createElement('button');
    btnMute.className = 'tm-btn-sm';
    let isMuted = localStorage.getItem('chocobo_music_muted') === 'true';
    if (chocoboMusic) {
        chocoboMusic.muted = isMuted;
    }
    btnMute.textContent = isMuted ? "🔇 Music: Off" : "🔊 Music: On";
    btnGroup.appendChild(btnMute);

    titleEl.appendChild(btnGroup);
    container.appendChild(titleEl);

    btnMute.addEventListener('click', (e) => {
        e.stopPropagation();
        let currentMute = localStorage.getItem('chocobo_music_muted') === 'true';
        currentMute = !currentMute;
        localStorage.setItem('chocobo_music_muted', currentMute ? 'true' : 'false');
        if (chocoboMusic) {
            chocoboMusic.muted = currentMute;
        }
        btnMute.textContent = currentMute ? "🔇 Music: Off" : "🔊 Music: On";
        playClickSound();
    });

    btnStart.addEventListener('click', () => {
        playClickSound();
        runChocoboGame();
    });

    function runChocoboGame() {
        playChocoboMusic();
        container.innerHTML = "";

        const rootEl = document.createElement('div');
        rootEl.className = 'canvas-game-container';

        const canvas = document.createElement('canvas');
        canvas.width = 825;
        canvas.height = 300;
        canvas.className = 'game-canvas';
        rootEl.appendChild(canvas);

        const desc = document.createElement('p');
        desc.className = 'canvas-controls-desc';
        desc.textContent = "CONTROLS: CLICK canvas or press SPACEBAR to leap.";
        rootEl.appendChild(desc);

        container.appendChild(rootEl);

        const ctx = canvas.getContext('2d');

        const scoreMultiplier = activeCheats.DOUBLE ? 2 : 1;
        const speedMod = activeCheats.SLOW ? 0.5 : 1.0;
        const gameSpeed = 4.8 * speedMod;

        const virtualWidth = 550;
        const virtualHeight = 200;

        let chocobo = {
            x: 60,
            y: 135,
            vy: 0,
            width: 28,
            height: 30,
            gravity: 0.55 * speedMod * speedMod,
            jumpForce: -10 * speedMod,
            isOnGround: true
        };

        let cactuars = [];
        let gameEnded = false;
        let localScore = 0;
        let spawnTimer = 0;
        let nextSpawnTime = 1500; // ms
        let bgScrollX = 0;

        function jump() {
            if (chocobo.isOnGround) {
                chocobo.vy = chocobo.jumpForce;
                chocobo.isOnGround = false;
                playChocoboJumpSound();
            }
        }

        function handleKeyDown(e) {
            if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                jump();
            }
        }

        function handleCanvasMouseDown(e) {
            e.preventDefault();
            jump();
        }

        document.addEventListener('keydown', handleKeyDown);
        activeGameKeyHandler = handleKeyDown; // Store for exitGameRunner cleanup
        canvas.addEventListener('mousedown', handleCanvasMouseDown);

        function loop() {
            update();
            if (!gameEnded) {
                draw();
                gameLoopId = requestAnimationFrame(loop);
            }
        }

        function update() {
            if (gameEnded) return;

            // Physics
            chocobo.vy += chocobo.gravity;
            chocobo.y += chocobo.vy;

            if (chocobo.y >= 135) {
                chocobo.y = 135;
                chocobo.vy = 0;
                chocobo.isOnGround = true;
            }

            // Scroll background (synced to game speed)
            bgScrollX -= gameSpeed;
            if (bgScrollX <= -virtualWidth) {
                bgScrollX += virtualWidth;
            }

            // Score based on survival distance
            localScore += 0.15 * speedMod;

            // Obstacles spawn
            spawnTimer += 16.6;
            if (spawnTimer >= nextSpawnTime) {
                spawnTimer = 0;
                const size = 30 + Math.floor(Math.random() * 18);
                cactuars.push({
                    x: virtualWidth,
                    y: 165 - size,
                    width: size,
                    height: size,
                    speed: gameSpeed
                });
                nextSpawnTime = (900 + Math.random() * 1400) / speedMod;
            }

            // Move obstacles
            for (let i = cactuars.length - 1; i >= 0; i--) {
                let cac = cactuars[i];
                cac.x -= cac.speed;

                const chBox = {
                    x: chocobo.x + 8,
                    y: chocobo.y + 4,
                    width: chocobo.width - 16,
                    height: chocobo.height - 6
                };

                const cacBox = {
                    x: cac.x + cac.width * 0.25,
                    y: cac.y + 4,
                    width: cac.width * 0.5,
                    height: cac.height - 4
                };

                if (chBox.x < cacBox.x + cacBox.width &&
                    chBox.x + chBox.width > cacBox.x &&
                    chBox.y < cacBox.y + cacBox.height &&
                    chBox.y + chBox.height > cacBox.y) {
                    endGame();
                }

                if (cac.x < -cac.width - 10) {
                    cactuars.splice(i, 1);
                }
            }
        }

        function endGame() {
            gameEnded = true;
            stopChocoboMusic();

            let curScore = Math.floor(localScore);
            let existingHighScore = parseFloat(localStorage.getItem('chocobo_high_score') || 0);
            let isNewHighScore = curScore > existingHighScore;
            if (isNewHighScore) {
                localStorage.setItem('chocobo_high_score', curScore);
                playVictorySound();
            } else {
                playBuzzerSound();
            }

            let finalPoints = Math.min(curScore, 250);
            addPoints(finalPoints * scoreMultiplier);

            document.removeEventListener('keydown', handleKeyDown);
            canvas.removeEventListener('mousedown', handleCanvasMouseDown);

            // Draw End card overlay (scaled 1.5x)
            ctx.save();
            ctx.scale(1.5, 1.5);

            ctx.fillStyle = 'rgba(0,0,0,0.85)';
            ctx.fillRect(0, 0, virtualWidth, virtualHeight);

            if (isNewHighScore) {
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 22px Cinzel';
                ctx.textAlign = 'center';
                ctx.fillText('NEW HIGH SCORE!', virtualWidth / 2, virtualHeight / 2 - 35);
            } else {
                ctx.fillStyle = '#ff3333';
                ctx.font = 'bold 22px Cinzel';
                ctx.textAlign = 'center';
                ctx.fillText('Game Over!', virtualWidth / 2, virtualHeight / 2 - 35);
            }

            ctx.fillStyle = '#fff';
            ctx.font = '14px Courier Prime';
            ctx.fillText(`Distance Run: ${curScore}m`, virtualWidth / 2, virtualHeight / 2 - 5);
            ctx.fillText(`Points gained: +${finalPoints * scoreMultiplier}`, virtualWidth / 2, virtualHeight / 2 + 15);
            ctx.fillText(`Best Distance: ${Math.max(curScore, existingHighScore)}m`, virtualWidth / 2, virtualHeight / 2 + 35);

            ctx.fillStyle = varColor('tm-gold-bright') || '#e8c85c';
            ctx.font = 'bold 11px Courier Prime';
            ctx.fillText('PRESS SPACEBAR OR CLICK TO RUN AGAIN', virtualWidth / 2, virtualHeight / 2 + 65);
            ctx.fillText('CLICK "BACK TO ARCADE" TO EXIT', virtualWidth / 2, virtualHeight / 2 + 85);

            ctx.restore();

            // Set up restart listeners
            function handleRestartKeyDown(e) {
                if (e.key === ' ' || e.key === 'Spacebar') {
                    e.preventDefault();
                    cleanupAndRestart();
                }
            }
            function restartOnClick(e) {
                e.preventDefault();
                cleanupAndRestart();
            }
            function cleanupAndRestart() {
                canvas.removeEventListener('click', restartOnClick);
                document.removeEventListener('keydown', handleRestartKeyDown);
                runChocoboGame();
            }
            document.addEventListener('keydown', handleRestartKeyDown);
            canvas.addEventListener('click', restartOnClick);
            activeGameKeyHandler = handleRestartKeyDown;
        }

        function draw() {
            ctx.save();
            ctx.scale(1.5, 1.5);
            ctx.clearRect(0, 0, virtualWidth, virtualHeight);

            if (chocoboBgImg.complete && chocoboBgImg.naturalWidth !== 0) {
                const roundedX = Math.floor(bgScrollX);
                ctx.drawImage(chocoboBgImg, roundedX, 0, virtualWidth + 2, virtualHeight);
                ctx.drawImage(chocoboBgImg, roundedX + virtualWidth, 0, virtualWidth + 2, virtualHeight);
            } else {
                ctx.fillStyle = '#0a0a1a';
                ctx.fillRect(0, 0, virtualWidth, virtualHeight);
            }

            ctx.strokeStyle = '#c5a059';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 165);
            ctx.lineTo(virtualWidth, 165);
            ctx.stroke();

            cactuars.forEach(cac => {
                if (cactuarImg.complete && cactuarImg.naturalWidth > 4) {
                    ctx.drawImage(
                        cactuarImg,
                        2, 2, cactuarImg.naturalWidth - 4, cactuarImg.naturalHeight - 4,
                        cac.x, cac.y, cac.width, cac.height
                    );
                } else {
                    ctx.drawImage(cactuarImg, cac.x, cac.y, cac.width, cac.height);
                }
            });

            let frame = 0;
            if (chocobo.isOnGround) {
                frame = Math.floor(localScore * 1.5) % 4;
            } else {
                frame = 2;
            }

            const srcW = 31.5;
            const srcH = 27;
            const srcX = frame * srcW;
            const srcY = 0;

            ctx.drawImage(chocoboSpriteImg, srcX, srcY, srcW, srcH, chocobo.x, chocobo.y, chocobo.width, chocobo.height);

            ctx.font = '12px Courier Prime';
            ctx.textAlign = 'left';

            function drawTextWithShadow(text, x, y, color = '#fff') {
                ctx.fillStyle = '#000';
                ctx.fillText(text, x + 1.5, y + 1.5);
                ctx.fillStyle = color;
                ctx.fillText(text, x, y);
            }

            drawTextWithShadow(`DISTANCE: ${Math.floor(localScore)}m`, 20, 25);

            if (scoreMultiplier > 1) {
                drawTextWithShadow(`MULTIPLIER: ${scoreMultiplier}X`, 20, 42);
            }

            if (activeCheats.SLOW) {
                drawTextWithShadow('DIAGNOSTIC SPEED DAMPENER ACTIVE', 20, 60, '#00ff00');
            }

            ctx.restore();
        }

        loop();
    }
}
// Utility to read CSS root variable colors in JS
function varColor(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

// ================= SIGNAL CALIBRATOR LOGIC =================
function initDecoderApp() {
    const calibratorSlider = document.getElementById('calibrator-slider');
    const calibratorChannel = document.getElementById('calibrator-channel');
    const calibratorStatus = document.getElementById('calibrator-status');
    const cardDecoderStatus = document.getElementById('card-decoder-status');
    const canvas = document.getElementById('calibrator-canvas');
    if (!calibratorSlider || !canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId = null;
    let calibratorHumOsc = null;
    let calibratorNoiseSource = null;
    let calibratorHumGain = null;
    let calibratorNoiseGain = null;
    let calibratorLocked = false;
    let phaseOffset = 0;

    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    function updateCalibratorState() {
        const val = parseInt(calibratorSlider.value, 10);
        const letter = alphabet[val] || 'A';
        calibratorChannel.textContent = letter;

        const dist = Math.abs(val - 12);
        const isCurrently12 = (val === 12);

        if (isCurrently12) {
            if (!calibratorLocked) {
                playLockSatisfyingClickSound();
                calibratorLocked = true;
            }
            calibratorStatus.textContent = "LOCKED (OFFSET: 12)";
            calibratorStatus.className = "info-value status-locked";
            if (cardDecoderStatus) {
                cardDecoderStatus.textContent = "LOCKED (OFFSET: 12)";
                cardDecoderStatus.className = "quadrant-card-status status-locked";
            }
        } else {
            if (calibratorLocked) {
                playClickSound();
                calibratorLocked = false;
            }
            calibratorStatus.textContent = "UNALIGNED";
            calibratorStatus.className = "info-value status-searching";
            if (cardDecoderStatus) {
                cardDecoderStatus.textContent = "UNALIGNED";
                cardDecoderStatus.className = "quadrant-card-status status-decoder";
            }
        }

        // Audio updates
        if (audioCtx && calibratorHumOsc && calibratorNoiseGain && calibratorHumGain) {
            const now = audioCtx.currentTime;
            if (isCurrently12) {
                calibratorHumOsc.frequency.setValueAtTime(80, now);
                calibratorHumGain.gain.setTargetAtTime(0.04, now, 0.05);
                calibratorNoiseGain.gain.setTargetAtTime(0.0, now, 0.05);
            } else {
                const freq = 80 + dist * 6;
                calibratorHumOsc.frequency.setValueAtTime(freq, now);
                calibratorHumGain.gain.setTargetAtTime(0.08, now, 0.05);

                const maxNoise = 0.08;
                const noiseVol = (dist / 13) * maxNoise;
                calibratorNoiseGain.gain.setTargetAtTime(noiseVol, now, 0.05);
            }
        }
    }

    calibratorSlider.addEventListener('input', updateCalibratorState);

    // Fine tune buttons
    document.getElementById('btn-calibrator-prev').addEventListener('click', () => {
        let val = parseInt(calibratorSlider.value, 10);
        if (val > 0) {
            calibratorSlider.value = val - 1;
            playClickSound();
            updateCalibratorState();
        }
    });

    document.getElementById('btn-calibrator-next').addEventListener('click', () => {
        let val = parseInt(calibratorSlider.value, 10);
        if (val < 25) {
            calibratorSlider.value = val + 1;
            playClickSound();
            updateCalibratorState();
        }
    });

    // Oscilloscope render loop
    function drawOscilloscope() {
        if (!document.getElementById('win-decoder').classList.contains('active')) {
            animationFrameId = null;
            return;
        }

        ctx.fillStyle = '#051405';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        phaseOffset += 0.08;

        const val = parseInt(calibratorSlider.value, 10);
        const dist = Math.abs(val - 12);

        // 1. Draw static green reference wave
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0, 180, 0, 0.3)';
        ctx.lineWidth = 2;
        for (let x = 0; x < canvas.width; x++) {
            const y = canvas.height / 2 + Math.sin(x * 0.04 - phaseOffset) * 30;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // 2. Draw tuned target wave
        ctx.beginPath();
        if (dist === 0) {
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 4;
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#00ff00';
        } else {
            const hue = 120 - (dist / 13) * 120;
            ctx.strokeStyle = `hsl(${hue}, 100%, 55%)`;
            ctx.lineWidth = 2.5;
            ctx.shadowBlur = 6;
            ctx.shadowColor = `hsl(${hue}, 100%, 50%)`;
        }

        for (let x = 0; x < canvas.width; x++) {
            const targetPhase = phaseOffset + (val - 12) * 0.25;
            const noise = Math.sin(x * 0.45 + phaseOffset * 10) * (dist / 13) * 12;
            const jitter = (Math.random() - 0.5) * (dist / 13) * 4;
            const y = canvas.height / 2 + Math.sin(x * 0.04 - targetPhase) * 30 + noise + jitter;

            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Reset shadow
        ctx.shadowBlur = 0;

        animationFrameId = requestAnimationFrame(drawOscilloscope);
    }

    // Expose start/stop functions globally or connect them directly to windows
    window.startCalibrator = function () {
        initAudio();
        if (!audioCtx) return;

        // Start hum
        if (!calibratorHumOsc) {
            calibratorHumOsc = audioCtx.createOscillator();
            calibratorHumGain = audioCtx.createGain();
            calibratorHumOsc.type = 'triangle';
            calibratorHumOsc.frequency.setValueAtTime(100, audioCtx.currentTime);
            calibratorHumGain.gain.setValueAtTime(0, audioCtx.currentTime);
            calibratorHumOsc.connect(calibratorHumGain);
            calibratorHumGain.connect(audioCtx.destination);
            calibratorHumOsc.start();
        }

        // Start noise
        if (!calibratorNoiseSource) {
            const bufferSize = audioCtx.sampleRate * 2; // 2 seconds loop
            const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            calibratorNoiseSource = audioCtx.createBufferSource();
            calibratorNoiseSource.buffer = buffer;
            calibratorNoiseSource.loop = true;

            const noiseFilter = audioCtx.createBiquadFilter();
            noiseFilter.type = 'bandpass';
            noiseFilter.frequency.setValueAtTime(1800, audioCtx.currentTime);
            noiseFilter.Q.setValueAtTime(1.2, audioCtx.currentTime);

            calibratorNoiseGain = audioCtx.createGain();
            calibratorNoiseGain.gain.setValueAtTime(0, audioCtx.currentTime);

            calibratorNoiseSource.connect(noiseFilter);
            noiseFilter.connect(calibratorNoiseGain);
            calibratorNoiseGain.connect(audioCtx.destination);
            calibratorNoiseSource.start();
        }

        updateCalibratorState();

        if (!animationFrameId) {
            animationFrameId = requestAnimationFrame(drawOscilloscope);
        }
    };

    window.stopCalibrator = function () {
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }

        if (calibratorHumOsc) {
            try { calibratorHumOsc.stop(); } catch (e) { }
            calibratorHumOsc.disconnect();
            calibratorHumOsc = null;
        }
        if (calibratorNoiseSource) {
            try { calibratorNoiseSource.stop(); } catch (e) { }
            calibratorNoiseSource.disconnect();
            calibratorNoiseSource = null;
        }
        if (calibratorHumGain) {
            calibratorHumGain.disconnect();
            calibratorHumGain = null;
        }
        if (calibratorNoiseGain) {
            calibratorNoiseGain.disconnect();
            calibratorNoiseGain = null;
        }
    };
}

// Call decoder initialization immediately
initDecoderApp();

