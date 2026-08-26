/**
 * JARVIS Audio Engine & Dynamic Orb Canvas Visualizer
 * Manages Web Audio API sound synthesis and real-time canvas visualizer.
 */
class AudioEngine {
    constructor() {
        self = this;
        this.ctx = null;
        this.canvas = document.getElementById("orb-canvas");
        this.canvasCtx = this.canvas ? this.canvas.getContext("2d") : null;
        this.analyser = null;
        this.dataArray = null;
        this.isVisualizing = false;
        this.soundFxEnabled = true;

        this.initCanvasSize();
        window.addEventListener("resize", () => this.initCanvasSize());
    }

    initAudioContext() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    initCanvasSize() {
        if (this.canvas) {
            this.canvas.width = 160;
            this.canvas.height = 160;
        }
    }

    playChime(type) {
        if (!this.soundFxEnabled) return;
        try {
            this.initAudioContext();
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            if (type === "mic_start") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                osc.start(now);
                osc.stop(now + 0.15);
            } else if (type === "send") {
                osc.type = "triangle";
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.exponentialRampToValueAtTime(300, now + 0.12);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
                osc.start(now);
                osc.stop(now + 0.12);
            } else if (type === "receive") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(523.25, now);
                osc.frequency.setValueAtTime(659.25, now + 0.08);
                gain.gain.setValueAtTime(0.05, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
            }
        } catch (e) {
            console.warn("Audio synthesis error:", e);
        }
    }

    startVisualization(stream) {
        try {
            this.initAudioContext();
            const source = this.ctx.createMediaStreamSource(stream);
            this.analyser = this.ctx.createAnalyser();
            this.analyser.fftSize = 64;
            source.connect(this.analyser);
            
            const bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(bufferLength);
            this.isVisualizing = true;
            this.drawVisualizer();
        } catch (e) {
            console.warn("Visualizer init error:", e);
        }
    }

    stopVisualization() {
        this.isVisualizing = false;
        if (this.canvasCtx) {
            this.canvasCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    drawVisualizer() {
        if (!this.isVisualizing || !this.canvasCtx) return;
        requestAnimationFrame(() => this.drawVisualizer());

        this.analyser.getByteFrequencyData(this.dataArray);
        this.canvasCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = 45;
        const points = 24;

        this.canvasCtx.beginPath();
        for (let i = 0; i < points; i++) {
            const value = this.dataArray[i % this.dataArray.length] || 0;
            const offset = (value / 255) * 18;
            const angle = (i / points) * Math.PI * 2;
            
            const r = radius + offset;
            const x = centerX + r * Math.cos(angle);
            const y = centerY + r * Math.sin(angle);

            if (i === 0) {
                this.canvasCtx.moveTo(x, y);
            } else {
                this.canvasCtx.lineTo(x, y);
            }
        }
        this.canvasCtx.closePath();
        this.canvasCtx.strokeStyle = "rgba(0, 229, 255, 0.6)";
        this.canvasCtx.lineWidth = 2;
        this.canvasCtx.stroke();
    }
}

window.audioEngine = new AudioEngine();
