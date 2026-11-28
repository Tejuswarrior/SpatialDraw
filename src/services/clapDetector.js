// Advanced Web Audio API Clap & Audio Transient Detector
export class ClapDetector {
  constructor(options = {}) {
    this.threshold = options.threshold || 0.45; // peak amplitude threshold
    this.onClap = options.onClap || (() => {});
    this.onVolumeChange = options.onVolumeChange || (() => {});
    
    this.audioCtx = null;
    this.analyser = null;
    this.mediaStream = null;
    this.isListening = false;
    this.animationFrameId = null;

    // Transient detection state
    this.lastClapTime = 0;
    this.cooldownMs = 600; // prevent multiple triggers for one double clap
    this.historyBuffer = new Float32Array(512);
  }

  async start() {
    if (this.isListening) return true;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
      
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        }
      });

      const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
      
      // High-pass filter to reject low rumble/breathing (< 400Hz)
      const highpass = this.audioCtx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 400;

      // Band-pass filter around clap frequencies (1000Hz - 3500Hz)
      const bandpass = this.audioCtx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1800;
      bandpass.Q.value = 1.2;

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.1; // Fast response for transients

      source.connect(highpass);
      highpass.connect(bandpass);
      bandpass.connect(this.analyser);

      this.isListening = true;
      this.detectLoop();
      return true;
    } catch (err) {
      console.warn("Microphone access failed or denied for clap detector:", err);
      return false;
    }
  }

  stop() {
    this.isListening = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }

  setSensitivity(val) {
    // val is 1 (low sensitivity, high threshold) to 100 (high sensitivity, low threshold)
    // Map 1-100 to 0.85 -> 0.15 threshold
    const clamped = Math.max(1, Math.min(100, val));
    this.threshold = 0.85 - ((clamped / 100) * 0.70);
  }

  detectLoop = () => {
    if (!this.isListening || !this.analyser) return;

    this.analyser.getFloatTimeDomainData(this.historyBuffer);

    let peak = 0;
    let sumSquares = 0;

    for (let i = 0; i < this.historyBuffer.length; i++) {
      const absVal = Math.abs(this.historyBuffer[i]);
      if (absVal > peak) {
        peak = absVal;
      }
      sumSquares += absVal * absVal;
    }

    const rms = Math.sqrt(sumSquares / this.historyBuffer.length);
    const now = Date.now();

    // Notify volume listeners for HUD sound wave meters
    this.onVolumeChange(peak, rms);

    // Clap criterion:
    // 1. Peak exceeds user threshold
    // 2. High Crest Factor (Peak is significantly higher than RMS, showing an impulsive transient spike, not continuous loud noise)
    const crestFactor = rms > 0.001 ? peak / rms : 0;

    if (peak > this.threshold && crestFactor > 2.8) {
      if (now - this.lastClapTime > this.cooldownMs) {
        this.lastClapTime = now;
        this.onClap({ peak, rms, crestFactor });
      }
    }

    this.animationFrameId = requestAnimationFrame(this.detectLoop);
  };
}
