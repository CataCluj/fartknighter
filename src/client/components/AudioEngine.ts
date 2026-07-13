import { FoodType } from "../types";

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicInterval: any = null;
  private isMusicPlaying: boolean = false;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;

  // Initialize the audio context on user interaction
  public init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.35, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  public setMute(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.35, this.ctx.currentTime);
    }
  }

  public getMute(): boolean {
    return this.isMuted;
  }

  // General utility to create an oscillator and handle its cleanup
  private playSynthSound(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainStart: number,
    gainEnd: number = 0.01,
    distortion: boolean = false
  ) {
    this.init();
    if (!this.ctx || this.isMuted) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);

    gain.gain.setValueAtTime(gainStart, t);
    gain.gain.exponentialRampToValueAtTime(gainEnd, t + duration);

    let lastNode: AudioNode = osc;

    // Optional crude wave-shaping distortion for "wetness" or "crunchiness"
    if (distortion) {
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.makeDistortionCurve(100);
      lastNode.connect(shaper);
      lastNode = shaper;
    }

    lastNode.connect(gain);
    if (this.masterGain) {
      gain.connect(this.masterGain);
    }

    osc.start(t);
    osc.stop(t + duration);
  }

  private makeDistortionCurve(amount: number) {
    const k = typeof amount === "number" ? amount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  // Custom synthesized fart sounds based on eaten food
  public playFart(type: FoodType | null) {
    this.init();
    if (!this.ctx || this.isMuted) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    const t = this.ctx.currentTime;

    switch (type) {
      case FoodType.CHILI: {
        // SPICY RED HOT BURST: High pitch cracking, then rumbling flame
        const dur = 0.35;
        const osc = this.ctx.createOscillator();
        const noise = this.ctx.createBufferSource();
        const noiseGain = this.ctx.createGain();
        const oscGain = this.ctx.createGain();

        // Low heavy growl
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(120, t);
        osc.frequency.linearRampToValueAtTime(45, t + dur);
        oscGain.gain.setValueAtTime(0.4, t);
        oscGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        // Cracking sizzling noise
        const bufferSize = this.ctx.sampleRate * dur;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1200, t);
        filter.frequency.exponentialRampToValueAtTime(100, t + dur);

        noiseGain.gain.setValueAtTime(0.5, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        noise.connect(filter);
        filter.connect(noiseGain);
        osc.connect(oscGain);

        if (this.masterGain) {
          oscGain.connect(this.masterGain);
          noiseGain.connect(this.masterGain);
        }

        osc.start(t);
        osc.stop(t + dur);
        noise.start(t);
        noise.stop(t + dur);
        break;
      }

      case FoodType.CABBAGE: {
        // CABBAGE: Long, high-pitch wet squeak dropping into dynamic hiss
        const dur = 0.6;
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        
        osc.type = "triangle";
        osc.frequency.setValueAtTime(250, t);
        osc.frequency.exponentialRampToValueAtTime(65, t + dur);

        // Add a wet LFO to vibrate the pitch
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = "sawtooth";
        lfo.frequency.setValueAtTime(22, t); // Vibrating fart flap
        lfoGain.gain.setValueAtTime(40, t);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        oscGain.gain.setValueAtTime(0.4, t);
        oscGain.gain.linearRampToValueAtTime(0.01, t + dur);

        osc.connect(oscGain);
        if (this.masterGain) {
          oscGain.connect(this.masterGain);
        }

        lfo.start(t);
        osc.start(t);
        lfo.stop(t + dur);
        osc.stop(t + dur);
        break;
      }

      case FoodType.CHEESE: {
        // BLUE CHEESE: Extremely wet, low bubbling fart
        const dur = 0.55;
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();

        osc.type = "square";
        osc.frequency.setValueAtTime(90, t);
        osc.frequency.linearRampToValueAtTime(35, t + dur);

        // Intense slow gurgle modulation
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(14, t); // Muddy/Wet speed
        lfoGain.gain.setValueAtTime(30, t);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        // High-cut filter to make it sound muffled and dense
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(300, t);

        oscGain.gain.setValueAtTime(0.5, t);
        oscGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        osc.connect(filter);
        filter.connect(oscGain);
        if (this.masterGain) {
          oscGain.connect(this.masterGain);
        }

        lfo.start(t);
        osc.start(t);
        lfo.stop(t + dur);
        osc.stop(t + dur);
        break;
      }

      case FoodType.GARLIC: {
        // GARLIC: Giant impact sound + short ripping fart
        const dur = 0.45;
        
        // 1. Noise boom
        const noise = this.ctx.createBufferSource();
        const noiseGain = this.ctx.createGain();
        const bufferSize = this.ctx.sampleRate * dur;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(150, t);

        noiseGain.gain.setValueAtTime(0.8, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        noise.connect(filter);
        filter.connect(noiseGain);

        // 2. Heavy low sawtooth rip
        const rip = this.ctx.createOscillator();
        const ripGain = this.ctx.createGain();
        rip.type = "sawtooth";
        rip.frequency.setValueAtTime(80, t);
        rip.frequency.setValueAtTime(40, t + 0.15);
        rip.frequency.exponentialRampToValueAtTime(20, t + dur);

        ripGain.gain.setValueAtTime(0.6, t);
        ripGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        rip.connect(ripGain);

        if (this.masterGain) {
          noiseGain.connect(this.masterGain);
          ripGain.connect(this.masterGain);
        }

        noise.start(t);
        rip.start(t);
        noise.stop(t + dur);
        rip.stop(t + dur);
        break;
      }

      case FoodType.SODA: {
        // SODA: Rapid high pitched bubbles! Pop! Pop! Pop!
        for (let i = 0; i < 4; i++) {
          const delay = i * 0.06;
          setTimeout(() => {
            if (this.isMuted || !this.ctx) return;
            const popDur = 0.08;
            const pt = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = "sine";
            osc.frequency.setValueAtTime(600 - i * 50, pt);
            osc.frequency.exponentialRampToValueAtTime(1200 + i * 100, pt + popDur);

            gain.gain.setValueAtTime(0.2, pt);
            gain.gain.exponentialRampToValueAtTime(0.01, pt + popDur);

            osc.connect(gain);
            if (this.masterGain) {
              gain.connect(this.masterGain);
            }
            osc.start(pt);
            osc.stop(pt + popDur);
          }, delay * 1000);
        }
        break;
      }

      default: {
        // STANDARD Heinz Beans fart: Rippling buzz
        const dur = 0.4;
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(110, t);
        osc.frequency.exponentialRampToValueAtTime(45, t + dur);

        // Flapping sound using a fast LFO modulating the amplitude
        const flap = this.ctx.createOscillator();
        const flapGain = this.ctx.createGain();
        flap.type = "square";
        flap.frequency.setValueAtTime(25, t); // Speed of vibration
        
        flapGain.gain.setValueAtTime(0.3, t);

        // Lowpass filter to make it sound throaty
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(450, t);

        oscGain.gain.setValueAtTime(0.5, t);
        oscGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

        osc.connect(filter);
        filter.connect(oscGain);
        if (this.masterGain) {
          oscGain.connect(this.masterGain);
        }

        osc.start(t);
        osc.stop(t + dur);
        break;
      }
    }
  }

  // Classic retro high-pitched split sound when eating food
  public playEatFood() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;
    
    // Coin-like arpeggio (quick sequential notes)
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, index) => {
      setTimeout(() => {
        if (!this.ctx || this.isMuted) return;
        const nt = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, nt);
        gain.gain.setValueAtTime(0.2, nt);
        gain.gain.exponentialRampToValueAtTime(0.01, nt + 0.1);
        
        osc.connect(gain);
        if (this.masterGain) {
          gain.connect(this.masterGain);
        }
        
        osc.start(nt);
        osc.stop(nt + 0.1);
      }, index * 45);
    });
  }

  // Metallic crunch when player gets hit
  public playPlayerHit() {
    this.playSynthSound("sawtooth", 180, 50, 0.2, 0.4, 0.01, true);
  }

  // Squishy squelch when an enemy is hit/melts
  public playEnemyHit() {
    // Randomize slightly so overlapping hits sound organic
    const r = Math.random() * 30;
    this.playSynthSound("sine", 320 + r, 120 + r, 0.12, 0.15, 0.01, false);
  }

  // Fanfare for completing a room
  public playRoomCleared() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const notes = [392.00, 523.25, 659.25, 783.99, 1046.50]; // G4, C5, E5, G5, C6
    notes.forEach((freq, index) => {
      const dur = index === notes.length - 1 ? 0.4 : 0.12;
      setTimeout(() => {
        if (!this.ctx || this.isMuted) return;
        const nt = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, nt);
        gain.gain.setValueAtTime(0.25, nt);
        gain.gain.exponentialRampToValueAtTime(0.01, nt + dur);
        
        osc.connect(gain);
        if (this.masterGain) {
          gain.connect(this.masterGain);
        }
        
        osc.start(nt);
        osc.stop(nt + dur);
      }, index * 100);
    });
  }

  // Deep mechanical roar when the BOSS spawns
  public playBossSpawn() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;
    const dur = 1.8;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    const gain2 = this.ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(65, t);
    osc1.frequency.linearRampToValueAtTime(32, t + dur);
    gain1.gain.setValueAtTime(0.6, t);
    gain1.gain.exponentialRampToValueAtTime(0.01, t + dur);

    osc2.type = "square";
    osc2.frequency.setValueAtTime(67, t);
    osc2.frequency.linearRampToValueAtTime(30, t + dur);
    gain2.gain.setValueAtTime(0.4, t);
    gain2.gain.exponentialRampToValueAtTime(0.01, t + dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(180, t);
    filter.frequency.linearRampToValueAtTime(80, t + dur);

    // Apply rapid gurgle
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(18, t);
    lfoGain.gain.setValueAtTime(15, t);

    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain1);
    filter.connect(gain2);

    if (this.masterGain) {
      gain1.connect(this.masterGain);
      gain2.connect(this.masterGain);
    }

    lfo.start(t);
    osc1.start(t);
    osc2.start(t);
    
    lfo.stop(t + dur);
    osc1.stop(t + dur);
    osc2.stop(t + dur);
  }

  // Start the retro procedural 8-bit chip background music
  public startMusic() {
    this.init();
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;

    let step = 0;
    // Bouncy arcade chord progression (C minor, Ab major, F minor, G major)
    const chordProgression = [
      [130.81, 155.56, 196.00], // Cm (C3, Eb3, G3)
      [103.83, 130.81, 155.56], // Ab (Ab2, C3, Eb3)
      [87.31, 103.83, 130.81],  // Fm (F2, Ab2, C3)
      [98.00, 116.54, 146.83]   // G  (G2, B2, D3)
    ];

    const melodyProgression = [
      [261.63, 311.13, 392.00, 311.13, 261.63, 311.13, 392.00, 466.16], // Cm melody
      [207.65, 261.63, 311.13, 261.63, 207.65, 261.63, 311.13, 392.00], // Ab melody
      [174.61, 207.65, 261.63, 207.65, 174.61, 207.65, 261.63, 311.13], // Fm melody
      [196.00, 246.94, 293.66, 246.94, 392.00, 349.23, 293.66, 246.94]  // G melody
    ];

    // Every 160ms = 93.75 BPM sixteenth notes
    this.musicInterval = setInterval(() => {
      if (this.isMuted || !this.ctx) return;
      if (this.ctx.state === "suspended") return;

      const t = this.ctx.currentTime;
      const measure = Math.floor(step / 32) % 4;
      const beat = Math.floor(step / 4) % 8;
      const sixteenth = step % 4;

      // 1. Retro Bassline (Triangle, played on eighth notes 0 and 2)
      if (sixteenth === 0 || sixteenth === 2) {
        const chord = chordProgression[measure];
        const bassNote = chord[0]; // Root note
        
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = "triangle";
        // Bouncy alternating octave bass
        const pitchMultiplier = (sixteenth === 2) ? 2 : 1;
        bassOsc.frequency.setValueAtTime(bassNote * pitchMultiplier, t);
        
        bassGain.gain.setValueAtTime(0.2, t);
        bassGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

        bassOsc.connect(bassGain);
        if (this.masterGain) bassGain.connect(this.masterGain);

        bassOsc.start(t);
        bassOsc.stop(t + 0.15);
      }

      // 2. Sweet Lead Chiptune Melody (Pulse-like square wave with some rhythm variation)
      const playMelodyNote = (step % 8 === 0) || (step % 8 === 3) || (step % 8 === 6);
      if (playMelodyNote) {
        const melody = melodyProgression[measure];
        const note = melody[beat % melody.length];

        const leadOsc = this.ctx.createOscillator();
        const leadGain = this.ctx.createGain();
        
        leadOsc.type = "square";
        leadOsc.frequency.setValueAtTime(note, t);
        
        leadGain.gain.setValueAtTime(0.08, t);
        leadGain.gain.exponentialRampToValueAtTime(0.005, t + 0.2);

        leadOsc.connect(leadGain);
        if (this.masterGain) leadGain.connect(this.masterGain);

        leadOsc.start(t);
        leadOsc.stop(t + 0.2);
      }

      // 3. Simple White Noise Snare Drum (Rustle on beats 2 and 6)
      const playSnare = (step % 8 === 4);
      const playHihat = (step % 4 === 2);
      if (playSnare) {
        const bufferSize = this.ctx.sampleRate * 0.08;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = "bandpass";
        noiseFilter.frequency.setValueAtTime(1000, t);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.12, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        if (this.masterGain) noiseGain.connect(this.masterGain);

        noise.start(t);
        noise.stop(t + 0.08);
      } else if (playHihat) {
        // High pitched hi-hat click
        const bufferSize = this.ctx.sampleRate * 0.02;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = "highpass";
        noiseFilter.frequency.setValueAtTime(7000, t);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.04, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        if (this.masterGain) noiseGain.connect(this.masterGain);

        noise.start(t);
        noise.stop(t + 0.02);
      }

      step++;
    }, 160);
  }

  public stopMusic() {
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.isMusicPlaying = false;
  }
}

// Export a single global instance for use anywhere in the app
export const audio = new AudioEngine();
