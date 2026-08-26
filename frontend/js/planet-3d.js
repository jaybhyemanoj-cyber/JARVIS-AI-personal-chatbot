/**
 * JARVIS 3D Planet Renderer
 * Renders a minimal, holographic, glowing 3D planet with orbital ring
 * and subtle starfield particles for the authentication UI.
 */
class JarvisPlanet {
    constructor() {
        this.canvas = document.getElementById("planet-canvas");
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext("2d");
        this.rotationY = 0;
        this.rotationX = 0.25;
        this.speed = 0.005;
        this.glowIntensity = 1.0;
        this.pulseEnergy = 0;
        this.isTyping = false;

        this.particles = [];
        this.numParticles = 60;
        this.points = [];
        this.numLat = 16;
        this.numLon = 24;
        this.radius = 110;

        this.initCanvas();
        this.initSphere();
        this.initParticles();
        this.bindEvents();
        this.animate();
    }

    initCanvas() {
        const parent = this.canvas.parentElement;
        const width = parent ? parent.clientWidth : 400;
        const height = parent ? parent.clientHeight : 500;
        const dpr = window.devicePixelRatio || 1;

        this.width = width;
        this.height = height;
        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        this.ctx.scale(dpr, dpr);

        this.radius = Math.min(width, height) * 0.26;
        if (this.radius < 70) this.radius = 70;
        if (this.radius > 120) this.radius = 120;
    }

    initSphere() {
        this.points = [];
        for (let i = 0; i <= this.numLat; i++) {
            const theta = (i * Math.PI) / this.numLat;
            const sinTheta = Math.sin(theta);
            const cosTheta = Math.cos(theta);

            for (let j = 0; j <= this.numLon; j++) {
                const phi = (j * 2 * Math.PI) / this.numLon;
                const x = this.radius * sinTheta * Math.cos(phi);
                const y = this.radius * cosTheta;
                const z = this.radius * sinTheta * Math.sin(phi);

                this.points.push({ x, y, z, baseR: this.radius });
            }
        }
    }

    initParticles() {
        this.particles = [];
        for (let i = 0; i < this.numParticles; i++) {
            this.particles.push({
                x: (Math.random() - 0.5) * (this.width || 400),
                y: (Math.random() - 0.5) * (this.height || 500),
                z: (Math.random() - 0.5) * 300,
                size: Math.random() * 1.5 + 0.5,
                alpha: Math.random() * 0.6 + 0.2,
                vx: (Math.random() - 0.5) * 0.2,
                vy: (Math.random() - 0.5) * 0.2
            });
        }
    }

    bindEvents() {
        window.addEventListener("resize", () => {
            if (this.canvas) this.initCanvas();
        });

        // Interactive visual feedback hooks for input focus and typing
        const authEmail = document.getElementById("auth-email");
        const authPassword = document.getElementById("auth-password");
        const authSubmitBtn = document.getElementById("auth-submit-btn");

        const addFocusHandler = (el) => {
            if (!el) return;
            el.addEventListener("focus", () => {
                this.speed = 0.012;
                this.glowIntensity = 1.4;
            });
            el.addEventListener("blur", () => {
                this.speed = 0.005;
                this.glowIntensity = 1.0;
            });
            el.addEventListener("input", () => {
                this.pulseEnergy = 1.0;
            });
        };

        addFocusHandler(authEmail);
        addFocusHandler(authPassword);

        if (authSubmitBtn) {
            authSubmitBtn.addEventListener("click", () => {
                this.pulseEnergy = 2.5;
            });
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (!this.ctx || !this.width || !this.height) return;

        this.rotationY += this.speed;
        this.ctx.clearRect(0, 0, this.width, this.height);

        const cx = this.width / 2;
        const cy = this.height / 2;

        // Decay pulse energy gradually
        if (this.pulseEnergy > 0) {
            this.pulseEnergy *= 0.94;
        }

        // Draw Ambient Starfield Background
        this.drawStarfield(cx, cy);

        // Draw Atmosphere Glow behind Planet
        const isDark = document.documentElement.getAttribute("data-theme") !== "light";
        const accentColor = isDark ? "rgba(0, 200, 255," : "rgba(0, 140, 255,";

        const glowGrad = this.ctx.createRadialGradient(cx, cy, this.radius * 0.5, cx, cy, this.radius * 1.8);
        const glowAlpha = (0.15 + this.pulseEnergy * 0.05) * this.glowIntensity;
        glowGrad.addColorStop(0, `${accentColor} ${glowAlpha})`);
        glowGrad.addColorStop(0.6, `${accentColor} ${glowAlpha * 0.4})`);
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        this.ctx.save();
        this.ctx.fillStyle = glowGrad;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, this.radius * 1.8, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();

        // Project and sort points
        const cosY = Math.cos(this.rotationY);
        const sinY = Math.sin(this.rotationY);
        const cosX = Math.cos(this.rotationX);
        const sinX = Math.sin(this.rotationX);

        const projected = [];
        for (let i = 0; i < this.points.length; i++) {
            const p = this.points[i];

            // Rotate Y
            const x1 = p.x * cosY - p.z * sinY;
            const z1 = p.z * cosY + p.x * sinY;

            // Rotate X
            const y2 = p.y * cosX - z1 * sinX;
            const z2 = z1 * cosX + p.y * sinX;

            const scale = 300 / (300 + z2);
            const px = cx + x1 * scale;
            const py = cy + y2 * scale;

            projected.push({ x: px, y: py, z: z2, scale, origZ: z2 });
        }

        // Draw Latitude / Longitude Mesh Lines
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = `${accentColor} ${(0.2 + this.pulseEnergy * 0.1) * this.glowIntensity})`;

        // Latitude Rings
        for (let i = 0; i <= this.numLat; i += 2) {
            this.ctx.beginPath();
            let started = false;
            for (let j = 0; j <= this.numLon; j++) {
                const idx = i * (this.numLon + 1) + j;
                const pt = projected[idx];
                if (pt && pt.z < 30) {
                    if (!started) {
                        this.ctx.moveTo(pt.x, pt.y);
                        started = true;
                    } else {
                        this.ctx.lineTo(pt.x, pt.y);
                    }
                }
            }
            this.ctx.stroke();
        }

        // Longitude Lines
        for (let j = 0; j < this.numLon; j += 3) {
            this.ctx.beginPath();
            let started = false;
            for (let i = 0; i <= this.numLat; i++) {
                const idx = i * (this.numLon + 1) + j;
                const pt = projected[idx];
                if (pt && pt.z < 30) {
                    if (!started) {
                        this.ctx.moveTo(pt.x, pt.y);
                        started = true;
                    } else {
                        this.ctx.lineTo(pt.x, pt.y);
                    }
                }
            }
            this.ctx.stroke();
        }

        // Draw Spherical Nodes / Points
        for (let i = 0; i < projected.length; i += 2) {
            const pt = projected[i];
            if (pt.z < 40) {
                const alpha = (0.2 + (1 - pt.z / (this.radius * 2)) * 0.6) * this.glowIntensity;
                this.ctx.fillStyle = `${accentColor} ${alpha})`;
                this.ctx.beginPath();
                this.ctx.arc(pt.x, pt.y, Math.max(1, 1.8 * pt.scale), 0, Math.PI * 2);
                this.ctx.fill();
            }
        }

        // Draw Orbital Ring
        this.drawOrbitRing(cx, cy, accentColor);
    }

    drawOrbitRing(cx, cy, accentColor) {
        this.ctx.save();
        this.ctx.translate(cx, cy);
        this.ctx.rotate(0.35);
        this.ctx.scale(1, 0.28);

        this.ctx.beginPath();
        this.ctx.arc(0, 0, this.radius * 1.55, 0, Math.PI * 2);
        this.ctx.strokeStyle = `${accentColor} ${(0.45 + this.pulseEnergy * 0.2) * this.glowIntensity})`;
        this.ctx.lineWidth = 1.8;
        this.ctx.stroke();

        // Subtle glowing orbit particle
        const orbitAngle = this.rotationY * 2;
        const ox = Math.cos(orbitAngle) * this.radius * 1.55;
        const oy = Math.sin(orbitAngle) * this.radius * 1.55;

        this.ctx.fillStyle = `${accentColor} 0.95)`;
        this.ctx.beginPath();
        this.ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();
    }

    drawStarfield(cx, cy) {
        this.ctx.fillStyle = document.documentElement.getAttribute("data-theme") === "light" 
            ? "rgba(0, 140, 255, 0.4)" 
            : "rgba(0, 200, 255, 0.5)";

        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < -cx) p.x = cx;
            if (p.x > cx) p.x = -cx;
            if (p.y < -cy) p.y = cy;
            if (p.y > cy) p.y = -cy;

            this.ctx.globalAlpha = p.alpha;
            this.ctx.beginPath();
            this.ctx.arc(cx + p.x, cy + p.y, p.size, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.globalAlpha = 1.0;
    }
}

// Initialize 3D Planet on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
    window.jarvisPlanet = new JarvisPlanet();
});
