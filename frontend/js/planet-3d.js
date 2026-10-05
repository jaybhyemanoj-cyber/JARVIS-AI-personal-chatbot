/**
 * JARVIS 3D Holographic AI Core & Glass Card Tilt Controller
 * High-tech cinematic 3D visual rendering using Canvas HTML5 & 3D Perspective Transforms.
 */

class JarvisPlanet {
    constructor() {
        this.canvas = document.getElementById("planet-canvas");
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext("2d");
        this.rotationY = 0;
        this.rotationX = 0.25;
        this.speed = 0.006;
        this.glowIntensity = 1.0;
        this.pulseEnergy = 0;
        this.time = 0;

        this.particles = [];
        this.numParticles = 75;
        this.points = [];
        this.numLat = 18;
        this.numLon = 26;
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
        const height = parent ? parent.clientHeight : 450;
        const dpr = window.devicePixelRatio || 1;

        this.width = width;
        this.height = height;
        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        this.ctx.scale(dpr, dpr);

        this.radius = Math.min(width, height) * 0.28;
        if (this.radius < 65) this.radius = 65;
        if (this.radius > 125) this.radius = 125;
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
                size: Math.random() * 1.6 + 0.6,
                alpha: Math.random() * 0.65 + 0.2,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3
            });
        }
    }

    bindEvents() {
        window.addEventListener("resize", () => {
            if (this.canvas) this.initCanvas();
        });

        const authEmail = document.getElementById("auth-email");
        const authPassword = document.getElementById("auth-password");
        const authConfirm = document.getElementById("auth-confirm-password");
        const authSubmitBtn = document.getElementById("auth-submit-btn");

        const addFocusHandler = (el) => {
            if (!el) return;
            el.addEventListener("focus", () => {
                this.speed = 0.014;
                this.glowIntensity = 1.5;
            });
            el.addEventListener("blur", () => {
                this.speed = 0.006;
                this.glowIntensity = 1.0;
            });
            el.addEventListener("input", () => {
                this.pulseEnergy = 1.2;
            });
        };

        addFocusHandler(authEmail);
        addFocusHandler(authPassword);
        addFocusHandler(authConfirm);

        if (authSubmitBtn) {
            authSubmitBtn.addEventListener("click", () => {
                this.pulseEnergy = 2.8;
            });
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (!this.ctx || !this.width || !this.height) return;

        this.time += 0.02;
        this.rotationY += this.speed;
        this.ctx.clearRect(0, 0, this.width, this.height);

        const cx = this.width / 2;
        const cy = this.height / 2;

        if (this.pulseEnergy > 0) {
            this.pulseEnergy *= 0.93;
        }

        // 1. Draw Starfield Background & Floating Energy Nodes
        this.drawStarfield(cx, cy);

        // 2. Draw Multi-Layer Volumetric Energy Core Glow
        const cyanBase = "rgba(0, 229, 255,";
        const blueBase = "rgba(0, 136, 255,";

        const corePulse = Math.sin(this.time * 2.5) * 0.08 + (this.pulseEnergy * 0.08);
        const glowRadius = this.radius * (1.6 + corePulse);

        const glowGrad = this.ctx.createRadialGradient(cx, cy, 10, cx, cy, glowRadius);
        const alpha = (0.22 + corePulse) * this.glowIntensity;

        glowGrad.addColorStop(0, `${cyanBase} ${alpha * 1.5})`);
        glowGrad.addColorStop(0.3, `${cyanBase} ${alpha * 0.8})`);
        glowGrad.addColorStop(0.7, `${blueBase} ${alpha * 0.3})`);
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        this.ctx.save();
        this.ctx.fillStyle = glowGrad;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();

        // 3. Project & Rotate 3D Holographic Grid Points
        const cosY = Math.cos(this.rotationY);
        const sinY = Math.sin(this.rotationY);
        const cosX = Math.cos(this.rotationX);
        const sinX = Math.sin(this.rotationX);

        const projected = [];
        for (let i = 0; i < this.points.length; i++) {
            const p = this.points[i];

            const x1 = p.x * cosY - p.z * sinY;
            const z1 = p.z * cosY + p.x * sinY;

            const y2 = p.y * cosX - z1 * sinX;
            const z2 = z1 * cosX + p.y * sinX;

            const scale = 320 / (320 + z2);
            const px = cx + x1 * scale;
            const py = cy + y2 * scale;

            projected.push({ x: px, y: py, z: z2, scale });
        }

        // 4. Draw Latitude Rings
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = `${cyanBase} ${(0.22 + this.pulseEnergy * 0.1) * this.glowIntensity})`;

        for (let i = 0; i <= this.numLat; i += 2) {
            this.ctx.beginPath();
            let started = false;
            for (let j = 0; j <= this.numLon; j++) {
                const idx = i * (this.numLon + 1) + j;
                const pt = projected[idx];
                if (pt && pt.z < 25) {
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
                if (pt && pt.z < 25) {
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

        // 5. Draw Glowing Wireframe Nodes
        for (let i = 0; i < projected.length; i += 3) {
            const pt = projected[i];
            if (pt.z < 35) {
                const nodeAlpha = (0.25 + (1 - pt.z / (this.radius * 2)) * 0.65) * this.glowIntensity;
                this.ctx.fillStyle = `${cyanBase} ${nodeAlpha})`;
                this.ctx.beginPath();
                this.ctx.arc(pt.x, pt.y, Math.max(1, 1.8 * pt.scale), 0, Math.PI * 2);
                this.ctx.fill();
            }
        }

        // 6. Draw Primary & Secondary Holographic Orbital Rings
        this.drawOrbitRing(cx, cy, 1.55, 0.35, this.rotationY * 2.2, cyanBase, 2.0);
        this.drawOrbitRing(cx, cy, 1.85, -0.45, -this.rotationY * 1.5, blueBase, 1.2);
    }

    drawOrbitRing(cx, cy, scaleFactor, tiltAngle, orbitAngle, colorBase, strokeWidth) {
        this.ctx.save();
        this.ctx.translate(cx, cy);
        this.ctx.rotate(tiltAngle);
        this.ctx.scale(1, 0.28);

        const r = this.radius * scaleFactor;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, r, 0, Math.PI * 2);
        this.ctx.strokeStyle = `${colorBase} ${(0.45 + this.pulseEnergy * 0.15) * this.glowIntensity})`;
        this.ctx.lineWidth = strokeWidth;
        this.ctx.stroke();

        // Glowing Orbit Node
        const ox = Math.cos(orbitAngle) * r;
        const oy = Math.sin(orbitAngle) * r;

        this.ctx.fillStyle = "#FFFFFF";
        this.ctx.shadowColor = "#00E5FF";
        this.ctx.shadowBlur = 12;
        this.ctx.beginPath();
        this.ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();
    }

    drawStarfield(cx, cy) {
        this.ctx.fillStyle = "rgba(0, 229, 255, 0.6)";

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

/**
 * 3D Mouse Perspective Tilt Effect for Auth Card
 */
class JarvisCardTilt {
    constructor() {
        this.card = document.getElementById("auth-card-container");
        this.overlay = document.getElementById("auth-modal");
        if (!this.card || !this.overlay) return;

        this.targetRotX = 0;
        this.targetRotY = 0;
        this.currentRotX = 0;
        this.currentRotY = 0;
        this.isHovered = false;

        this.checkReducedMotion();
        if (!this.reducedMotion) {
            this.bindEvents();
            this.animate();
        }
    }

    checkReducedMotion() {
        const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        this.reducedMotion = mediaQuery.matches;
    }

    bindEvents() {
        this.overlay.addEventListener("mousemove", (e) => {
            const rect = this.card.getBoundingClientRect();
            const cardCenterX = rect.left + rect.width / 2;
            const cardCenterY = rect.top + rect.height / 2;

            const deltaX = (e.clientX - cardCenterX) / (window.innerWidth / 2);
            const deltaY = (e.clientY - cardCenterY) / (window.innerHeight / 2);

            // Maximum tilt angle of 7 degrees for subtle professional feel
            this.targetRotY = deltaX * 7;
            this.targetRotX = -deltaY * 7;
            this.isHovered = true;
        });

        this.overlay.addEventListener("mouseleave", () => {
            this.targetRotX = 0;
            this.targetRotY = 0;
            this.isHovered = false;
        });
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        // Linear interpolation (lerp) for smooth motion
        this.currentRotX += (this.targetRotX - this.currentRotX) * 0.08;
        this.currentRotY += (this.targetRotY - this.currentRotY) * 0.08;

        if (this.card) {
            this.card.style.transform = `perspective(1200px) rotateX(${this.currentRotX.toFixed(2)}deg) rotateY(${this.currentRotY.toFixed(2)}deg)`;
        }
    }
}

// Initialize 3D Planet & Card Tilt on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
    window.jarvisPlanet = new JarvisPlanet();
    window.jarvisCardTilt = new JarvisCardTilt();
});
