/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Procedural audio synthesizer for horror atmosphere using Web Audio API

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterVolume: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private heartbeatInterval: any = null;
  private heartbeatNode: DelayNode | null = null;
  private globalVolumeLevel: number = 0.5;

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    this.masterVolume = this.ctx.createGain();
    this.masterVolume.gain.setValueAtTime(this.globalVolumeLevel, this.ctx.currentTime);
    this.masterVolume.connect(this.ctx.destination);

    // Warm up/resume if suspended (browser security)
    if (this.ctx.state === 'suspended') {
      const resume = () => {
        this.ctx?.resume();
        window.removeEventListener('click', resume);
        window.removeEventListener('keydown', resume);
      };
      window.addEventListener('click', resume);
      window.addEventListener('keydown', resume);
    }

    this.startAmbientDrone();
  }

  setVolume(level: number) {
    this.globalVolumeLevel = Math.max(0, Math.min(1, level));
    if (this.masterVolume && this.ctx) {
      this.masterVolume.gain.setValueAtTime(this.globalVolumeLevel, this.ctx.currentTime);
    }
  }

  // Creepy background ambient music drone
  private startAmbientDrone() {
    if (!this.ctx || !this.masterVolume) return;

    try {
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      this.ambientGain.connect(this.masterVolume);

      // Low pitch hum basic
      this.ambientOsc = this.ctx.createOscillator();
      this.ambientOsc.type = 'sawtooth';
      this.ambientOsc.frequency.setValueAtTime(45, this.ctx.currentTime); // very low G

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(110, this.ctx.currentTime);
      filter.Q.setValueAtTime(3, this.ctx.currentTime);

      // Modulator to make the pitch scan or wobble creepily
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(0.15, this.ctx.currentTime); // slow sweep
      modGain.gain.setValueAtTime(2.0, this.ctx.currentTime); // wiggle up to 2Hz change

      mod.connect(modGain);
      modGain.connect(this.ambientOsc.frequency);
      
      this.ambientOsc.connect(filter);
      filter.connect(this.ambientGain);

      mod.start();
      this.ambientOsc.start();
    } catch (e) {
      console.warn('Could not launch ambient synth drone', e);
    }
  }

  stopAmbientDrone() {
    try {
      if (this.ambientOsc) {
        this.ambientOsc.stop();
        this.ambientOsc.disconnect();
        this.ambientOsc = null;
      }
      if (this.ambientGain) {
        this.ambientGain.disconnect();
        this.ambientGain = null;
      }
    } catch (e) {}
  }

  // Play a heartbeat that speeds up based on panic level
  startHeartbeatLoop(getPanicLevel: () => number) {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);

    const triggerBeat = () => {
      if (!this.ctx || !this.masterVolume) return;
      const panic = getPanicLevel();
      
      // Make sound louder and faster as panic increases
      const volume = 0.2 + (panic / 100) * 0.45;
      
      // Heartbeat double thud: "lub-dub"
      this.playThud(60, volume, 0.12);
      
      setTimeout(() => {
        this.playThud(48, volume * 0.8, 0.12);
      }, 220);

      // Schedule next heartbeat based on panic
      // Panic 100 -> 350ms interval, Panic 0 -> 1400ms interval
      const nextInterval = 1400 - (panic / 100) * 1050;
      this.heartbeatInterval = setTimeout(triggerBeat, nextInterval);
    };

    triggerBeat();
  }

  stopHeartbeatLoop() {
    if (this.heartbeatInterval) {
      clearTimeout(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private playThud(frequency: number, vol: number, duration: number) {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(12, this.ctx.currentTime + duration);

      gainNode.gain.setValueAtTime(vol, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(100, this.ctx.currentTime);

      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }

  // Sound for stepping on metal/concrete
  playFootstep(isSprinting: boolean) {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const stepDuration = isSprinting ? 0.08 : 0.14;
      const vol = isSprinting ? 0.15 : 0.06;

      const bufferSize = this.ctx.sampleRate * stepDuration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      
      // Generate noise
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseNode = this.ctx.createBufferSource();
      noiseNode.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      // Low thud noise for dusty footsteps
      filter.frequency.setValueAtTime(150, this.ctx.currentTime);
      filter.Q.setValueAtTime(1.5, this.ctx.currentTime);

      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(vol, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + stepDuration - 0.01);

      noiseNode.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.masterVolume);

      noiseNode.start();
    } catch (e) {}
  }

  // Creepy digitized laughing of the clown! "HA-HA-HA-HA!"
  playClownLaughter() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      // Combine 4 laughing bursts
      const count = 4;
      for (let i = 0; i < count; i++) {
        const startTime = now + i * 0.18;
        const baseFreq = 140 - (i * 12) + (Math.random() * 30); // descending pitches
        
        const osc = this.ctx.createOscillator();
        const pitchMod = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const gainNode = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq, startTime);
        
        // Tremolo/vibrato laughing affect
        pitchMod.frequency.setValueAtTime(35, startTime);
        modGain.gain.setValueAtTime(28, startTime);
        
        pitchMod.connect(modGain);
        modGain.connect(osc.frequency);

        filter.type = 'peaking';
        filter.frequency.setValueAtTime(800 + Math.random() * 400, startTime);
        filter.Q.setValueAtTime(5, startTime);

        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.setValueAtTime(0.12, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.masterVolume);

        pitchMod.start(startTime);
        osc.start(startTime);
        
        pitchMod.stop(startTime + 0.15);
        osc.stop(startTime + 0.15);
      }
    } catch (e) {}
  }

  // Key collected: high pitch rubbery squeak or balloon balloon-pop
  playBalloonKeyCollected() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      // Balloon high pitched squeak pop
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.12);

      gainNode.gain.setValueAtTime(0.12, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc.start();
      osc.stop(now + 0.13);

      // Sharp popping static noise
      setTimeout(() => {
        if (!this.ctx || !this.masterVolume) return;
        const popOsc = this.ctx.createOscillator();
        const popGain = this.ctx.createGain();
        popOsc.type = 'triangle';
        popOsc.frequency.setValueAtTime(120, this.ctx.currentTime);
        popOsc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.05);

        popGain.gain.setValueAtTime(0.25, this.ctx.currentTime);
        popGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

        popOsc.connect(popGain);
        popGain.connect(this.masterVolume);
        popOsc.start();
        popOsc.stop(this.ctx.currentTime + 0.06);
      }, 70);
    } catch (e) {}
  }

  // Flashlight toggle sound
  playFlashlightToggle() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200, this.ctx.currentTime);
      osc.frequency.setValueAtTime(1800, this.ctx.currentTime + 0.02);

      gainNode.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.06);
    } catch (e) {}
  }

  // Battery pickup zip sweep up
  playBatteryPickup() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(250, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.2);

      gainNode.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);

      osc.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.23);
    } catch (e) {}
  }

  // CLOWN ALARM/WHISPER (plays when he switches to 'chasing')
  playChaseWarning() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      // Aggressive synth warning drone
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(80, now);
      osc1.frequency.exponentialRampToValueAtTime(60, now + 0.8);

      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(82, now); // Detuned for chorus thickness
      osc2.frequency.exponentialRampToValueAtTime(61, now + 0.8);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);

      gainNode.gain.setValueAtTime(0.35, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.83);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc1.start();
      osc2.start();
      osc1.stop(now + 0.85);
      osc2.stop(now + 0.85);
    } catch (e) {}
  }

  // MASSIVE HORRIBLE DISTORTED SCREAM FOR THE JUMPSCARE!
  playJumpscareScream() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      const duration = 1.3;

      // Unsuspend/maximize volume for extreme jumpscare fear!
      this.masterVolume.gain.setValueAtTime(Math.max(this.globalVolumeLevel, 0.6), now);

      // We bundle 3 saw oscillators detuned, moving quickly down, and combining white noise
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();
      const noise = this.ctx.createBufferSource();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      // Sharp descending saw frequencies
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(650, now);
      osc1.frequency.exponentialRampToValueAtTime(60, now + duration);

      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(620, now);
      osc2.frequency.exponentialRampToValueAtTime(58, now + duration);

      osc3.type = 'square';
      osc3.frequency.setValueAtTime(300, now);
      osc3.frequency.exponentialRampToValueAtTime(100, now + duration);

      // Noise generator for statics/screaming rush
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noise.buffer = buffer;

      // Filter settings
      filter.type = 'peaking';
      filter.frequency.setValueAtTime(1200, now);
      filter.Q.setValueAtTime(4, now);

      gainNode.gain.setValueAtTime(0.65, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      osc3.connect(filter);
      noise.connect(filter);

      filter.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc1.start();
      osc2.start();
      osc3.start();
      noise.start();

      osc1.stop(now + duration + 0.1);
      osc2.stop(now + duration + 0.1);
      osc3.stop(now + duration + 0.1);
      noise.stop(now + duration + 0.1);
    } catch (e) {}
  }

  // Gun Shot zap sound for stun pistol
  playStunShoot() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.28);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1500, now);

      gainNode.gain.setValueAtTime(0.35, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.masterVolume);

      osc.start();
      osc.stop(now + 0.32);

      // Low frequency thump to feel physical impact
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(140, now);
      thump.frequency.linearRampToValueAtTime(10, now + 0.1);
      thumpGain.gain.setValueAtTime(0.4, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      thump.connect(thumpGain);
      thumpGain.connect(this.masterVolume);
      thump.start();
      thump.stop(now + 0.14);
    } catch (e) {}
  }

  // Creepy squeaky hit scream when clown is hit/stunned
  playClownStunned() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const pitchMod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(350, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.45); // high scream pitch

      pitchMod.frequency.setValueAtTime(45, now); // vibrating shock scream
      modGain.gain.setValueAtTime(50, now);

      pitchMod.connect(modGain);
      modGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      pitchMod.start();
      osc.start();
      pitchMod.stop(now + 0.5);
      osc.stop(now + 0.5);
    } catch (e) {}
  }

  // Metallic rattling of a locked door
  playDoorLocked() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      // 3 clicking taps in rapid succession
      for (let i = 0; i < 3; i++) {
        const tapTime = now + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, tapTime);
        osc.frequency.setValueAtTime(50, tapTime + 0.04);

        gain.gain.setValueAtTime(0.18, tapTime);
        gain.gain.exponentialRampToValueAtTime(0.001, tapTime + 0.05);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(tapTime);
        osc.stop(tapTime + 0.06);
      }
    } catch (e) {}
  }

  // Squeaking rusty door open sound!
  playDoorOpened() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      // rusty squeak rising and falling
      osc.frequency.linearRampToValueAtTime(680, now + 0.4);
      osc.frequency.linearRampToValueAtTime(450, now + 0.85);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(800, now);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterVolume);

      osc.start();
      osc.stop(now + 0.95);

      // Low rumble of door pushing open
      const rumble = this.ctx.createOscillator();
      const rumbleGain = this.ctx.createGain();
      rumble.type = 'sawtooth';
      rumble.frequency.setValueAtTime(55, now);
      
      const rumbleFilter = this.ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.setValueAtTime(90, now);

      rumbleGain.gain.setValueAtTime(0.25, now);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      rumble.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(this.masterVolume);

      rumble.start();
      rumble.stop(now + 0.85);

    } catch (e) {}
  }

  // Metallic weapon picking up sound
  playWeaponPickup() {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      // Staged "clack-clack" loading sound
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      osc1.type = 'square';
      osc1.frequency.setValueAtTime(600, now);
      gain1.gain.setValueAtTime(0.14, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc1.connect(gain1);
      gain1.connect(this.masterVolume);
      osc1.start();
      osc1.stop(now + 0.06);

      setTimeout(() => {
        if (!this.ctx || !this.masterVolume) return;
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(900, this.ctx.currentTime);
        gain2.gain.setValueAtTime(0.18, this.ctx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
        osc2.connect(gain2);
        gain2.connect(this.masterVolume);
        osc2.start();
        osc2.stop(this.ctx.currentTime + 0.09);
      }, 100);
    } catch (e) {}
  }

  // --- DYNAMIC HAUNTED CAROUSEL CALLIOPE CIRCUS MUSIC SYSTEM ---
  private lastCircusNoteTime = 0;
  private circusNoteIndex = 0;
  private circusMelody = [
    261.63, 277.18, 293.66, 311.13, 329.63, 349.23, 369.99, 392.00,
    415.30, 440.00, 466.16, 493.88, 523.25, 493.88, 466.16, 440.00,
    392.00, 349.23, 329.63, 293.66, 261.63, 329.63, 392.00, 523.25,
  ];

  updateCircusMusic(clownDist: number) {
    if (!this.ctx || !this.masterVolume) {
      this.init();
      return;
    }
    
    const limit = 9.5;
    if (clownDist > limit) return;
    
    // Closer = faster, creepier tempo!
    const noteDelayTime = 320 - (limit - clownDist) * 12; // 200ms to 320ms interval
    const nowMs = Date.now();
    
    if (nowMs - this.lastCircusNoteTime > noteDelayTime) {
      // Calculate volume: closer is louder
      const volumeScale = Math.max(0, 1 - clownDist / limit); // 0 to 1
      const volume = volumeScale * 0.15; // capped safe level
      
      const rawFreq = this.circusMelody[this.circusNoteIndex];
      // Rust/haunted detuning sweep wave for terrifying off pitch effect
      const detune = Math.sin(nowMs * 0.04) * 8.5; // detune notes by up to 8.5Hz!
      const freq = rawFreq + detune;
      
      // Play circus organ thud & puff
      this.playCircusOrganNote(freq, volume, noteDelayTime / 1000);
      
      // Advance melody note index
      this.circusNoteIndex = (this.circusNoteIndex + 1) % this.circusMelody.length;
      this.lastCircusNoteTime = nowMs;
    }
  }

  playCircusOrganNote(freq: number, volume: number, duration: number) {
    if (!this.ctx || !this.masterVolume) return;
    try {
      const now = this.ctx.currentTime;
      
      // Calliope Organ is made of a Triangle wave + a slightly detuned square wave for cheesy vintage circus sound
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(freq * 1.01 + 1.2, now); // Cheesy detuned harmonic
      
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(volume, now + 0.02); // quick onset puff
      gain1.gain.exponentialRampToValueAtTime(0.001, now + duration);
      
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1000, now); // damp the square harshness
      
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain1);
      gain1.connect(this.masterVolume);
      
      osc1.start(now);
      osc2.start(now);
      
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
    } catch (e) {}
  }
}

export const Sound = new SoundEngine();
