/**
 * JARVIS Voice Interaction Manager
 * Connects SpeechEngine state machine with user input, mic button, and transcript updates.
 */
class VoiceManager {
    constructor() {
        this.micBtn = document.getElementById("mic-btn");
        this.voiceBanner = document.getElementById("voice-banner");
        this.voiceBannerStatus = document.getElementById("voice-banner-status");
        this.voiceBannerCancel = document.getElementById("voice-banner-cancel");
        this.chatInput = document.getElementById("chat-input");

        this.initEvents();
    }

    initEvents() {
        if (!window.speechEngine) return;

        // Register command capture callback
        window.speechEngine.onCommandCapturedCallback = (commandText) => {
            if (this.chatInput) {
                this.chatInput.value = commandText;
                this.chatInput.style.height = "auto";
            }
            if (window.chatManager) {
                window.chatManager.handleSendMessage(commandText, "voice");
            }
        };

        if (this.micBtn) {
            this.micBtn.addEventListener("click", () => this.handleManualMicClick());
        }

        if (this.voiceBannerCancel) {
            this.voiceBannerCancel.addEventListener("click", () => this.cancelVoiceInput());
        }

        // Global shortcut Ctrl + /
        document.addEventListener("keydown", (e) => {
            if (e.ctrlKey && e.key === "/") {
                e.preventDefault();
                this.handleManualMicClick();
            }
        });

        // Auto-start Hands-Free if saved preference is true
        if (window.speechEngine.handsFreeEnabled) {
            setTimeout(() => {
                window.speechEngine.startHandsFree();
            }, 600);
        }
    }

    handleManualMicClick() {
        if (!window.speechEngine) return;

        if (window.speechEngine.currentState === SpeechEngine.STATES.SPEAKING) {
            window.speechEngine.cancelSpeech();
            return;
        }

        if (window.speechEngine.currentState === SpeechEngine.STATES.LISTENING) {
            window.speechEngine.stopRecognitionLoop();
            window.speechEngine.setState(SpeechEngine.STATES.IDLE);
        } else {
            if (window.audioEngine) window.audioEngine.playChime("mic_start");
            window.speechEngine.startRecognitionLoop();
            window.speechEngine.setState(SpeechEngine.STATES.LISTENING);
        }
    }

    updateTranscriptPreview(transcript) {
        if (this.chatInput) {
            this.chatInput.value = transcript;
            this.chatInput.style.height = "auto";
            this.chatInput.style.height = Math.min(this.chatInput.scrollHeight, 180) + "px";
        }
        if (this.voiceBannerStatus) {
            this.voiceBannerStatus.innerText = `Recognizing: "${transcript}"`;
        }
    }

    cancelVoiceInput() {
        if (window.speechEngine) {
            window.speechEngine.cancelSpeech();
            if (window.speechEngine.handsFreeEnabled) {
                window.speechEngine.setState(SpeechEngine.STATES.READY);
            } else {
                window.speechEngine.stopRecognitionLoop();
                window.speechEngine.setState(SpeechEngine.STATES.IDLE);
            }
        }
    }
}

window.voiceManager = new VoiceManager();
