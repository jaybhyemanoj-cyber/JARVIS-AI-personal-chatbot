/**
 * JARVIS Settings Manager
 * Controls user preferences, theme toggles, Hands-Free voice mode, and sound FX.
 */
class SettingsManager {
    constructor() {
        this.voiceSelect = document.getElementById("setting-voice-select");
        this.speedRange = document.getElementById("setting-speed");
        this.speedVal = document.getElementById("speed-val");
        this.pitchRange = document.getElementById("setting-pitch");
        this.pitchVal = document.getElementById("pitch-val");
        this.autoSpeakToggle = document.getElementById("setting-auto-speak");
        this.handsFreeToggle = document.getElementById("setting-hands-free");
        this.soundFxToggle = document.getElementById("setting-sound-fx");
        this.savageModeToggle = document.getElementById("setting-savage-mode");
        this.themeToggleBtn = document.getElementById("theme-toggle-btn");

        this.savageMode = localStorage.getItem("jarvis_savage_mode") === "true";

        this.initEvents();
        this.syncFirebaseSettings();
    }

    async syncFirebaseSettings() {
        if (window.firebaseService) {
            const remoteSavage = await window.firebaseService.loadSavageMode();
            if (remoteSavage !== null) {
                this.savageMode = remoteSavage;
                localStorage.setItem("jarvis_savage_mode", this.savageMode);
                if (this.savageModeToggle) {
                    this.savageModeToggle.checked = this.savageMode;
                }
            }
        }
    }

    initEvents() {
        // Theme toggle
        if (this.themeToggleBtn) {
            const updateThemeIcon = (theme) => {
                const moon = this.themeToggleBtn.querySelector(".theme-icon-moon");
                const sun = this.themeToggleBtn.querySelector(".theme-icon-sun");
                if (moon && sun) {
                    moon.style.display = theme === "dark" ? "block" : "none";
                    sun.style.display = theme === "light" ? "block" : "none";
                }
            };

            this.themeToggleBtn.addEventListener("click", () => {
                const current = document.documentElement.getAttribute("data-theme") || "dark";
                const next = current === "dark" ? "light" : "dark";
                document.documentElement.setAttribute("data-theme", next);
                localStorage.setItem("jarvis_theme", next);
                updateThemeIcon(next);
                if (window.uiController) window.uiController.showToast(`Switched to ${next === 'dark' ? 'Dark 🌙' : 'Light ☀️'} mode`);
            });

            const savedTheme = localStorage.getItem("jarvis_theme") || "dark";
            document.documentElement.setAttribute("data-theme", savedTheme);
            updateThemeIcon(savedTheme);
        }

        // Savage Mode Toggle
        if (this.savageModeToggle) {
            this.savageModeToggle.checked = this.savageMode;
            this.savageModeToggle.addEventListener("change", (e) => {
                this.savageMode = e.target.checked;
                localStorage.setItem("jarvis_savage_mode", this.savageMode);
                if (window.firebaseService) {
                    window.firebaseService.saveSavageMode(this.savageMode);
                }
                if (window.uiController) window.uiController.showToast(`Savage Mode ${this.savageMode ? 'Enabled 🔥' : 'Disabled'}`);
            });
        }

        // Hands-Free Mode Toggle
        if (this.handsFreeToggle) {
            const savedHF = localStorage.getItem("jarvis_hands_free") === "true";
            this.handsFreeToggle.checked = savedHF;

            this.handsFreeToggle.addEventListener("change", (e) => {
                if (window.speechEngine) {
                    if (e.target.checked) {
                        window.speechEngine.startHandsFree();
                        if (window.uiController) window.uiController.showToast('Hands-Free Mode Enabled! Say "Hey JARVIS" to activate.');
                    } else {
                        window.speechEngine.stopHandsFree();
                        if (window.uiController) window.uiController.showToast("Hands-Free Mode Disabled.");
                    }
                }
            });
        }

        // Speed range
        if (this.speedRange) {
            this.speedRange.addEventListener("input", (e) => {
                const val = parseFloat(e.target.value).toFixed(1);
                if (this.speedVal) this.speedVal.innerText = `${val}x`;
                if (window.speechEngine) window.speechEngine.speed = val;
            });
        }

        // Pitch range
        if (this.pitchRange) {
            this.pitchRange.addEventListener("input", (e) => {
                const val = parseFloat(e.target.value).toFixed(1);
                if (this.pitchVal) this.pitchVal.innerText = val;
                if (window.speechEngine) window.speechEngine.pitch = val;
            });
        }

        // Auto Speak Toggle
        if (this.autoSpeakToggle) {
            this.autoSpeakToggle.addEventListener("change", (e) => {
                if (window.speechEngine) window.speechEngine.autoSpeak = e.target.checked;
            });
        }

        // Sound FX Toggle
        if (this.soundFxToggle) {
            this.soundFxToggle.addEventListener("change", (e) => {
                if (window.audioEngine) window.audioEngine.soundFxEnabled = e.target.checked;
            });
        }

        // Voice Select
        if (this.voiceSelect) {
            this.voiceSelect.addEventListener("change", (e) => {
                const index = parseInt(e.target.value);
                if (window.speechEngine && window.speechEngine.availableVoices[index]) {
                    window.speechEngine.selectedVoice = window.speechEngine.availableVoices[index];
                }
            });
        }
    }

    populateVoiceOptions(voices) {
        if (!this.voiceSelect || !voices) return;
        this.voiceSelect.innerHTML = "";

        voices.forEach((voice, i) => {
            const opt = document.createElement("option");
            opt.value = i;
            opt.innerText = `${voice.name} (${voice.lang})`;
            if (voice.name.includes("Male") || voice.name.includes("David") || voice.name.includes("Google")) {
                opt.selected = true;
                if (window.speechEngine) window.speechEngine.selectedVoice = voice;
            }
            this.voiceSelect.appendChild(opt);
        });
    }
}

window.settingsManager = new SettingsManager();
