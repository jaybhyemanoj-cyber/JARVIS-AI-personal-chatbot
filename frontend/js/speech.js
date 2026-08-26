/**
 * JARVIS Speech Engine Abstraction & Hands-Free State Machine
 * Explicit Voice States: IDLE, PERMISSION_REQUIRED, READY, ACTIVATING, LISTENING, THINKING, SPEAKING, ERROR, DISABLED
 */
class SpeechEngine {
    static STATES = {
        IDLE: "IDLE",
        PERMISSION_REQUIRED: "PERMISSION_REQUIRED",
        READY: "READY",                  // Listening for "Hey JARVIS" wake phrase
        ACTIVATING: "ACTIVATING",        // Wake word detected, transitioning
        LISTENING: "LISTENING",          // Capturing user prompt
        THINKING: "THINKING",            // Backend/AI generation in progress
        SPEAKING: "SPEAKING",            // TTS playback active
        ERROR: "ERROR",
        DISABLED: "DISABLED"
    };

    constructor() {
        this.currentState = SpeechEngine.STATES.IDLE;
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.availableVoices = [];
        this.selectedVoice = null;
        
        // Settings
        this.handsFreeEnabled = localStorage.getItem("jarvis_hands_free") === "true";
        this.autoSpeak = true;
        this.speed = 1.0;
        this.pitch = 1.0;
        this.volume = 1.0;
        this.wakePhrase = "hey jarvis";

        // Restart control variables
        this.restartTimer = null;
        this.restartAttempts = 0;
        this.maxRestartAttempts = 10;
        this.isExplicitlyStopped = false;

        // Callbacks
        this.onStateChangeCallback = null;
        this.onCommandCapturedCallback = null;

        this.initRecognition();
        this.initVoices();
    }

    setState(newState) {
        if (this.currentState === newState) return;
        console.log(`[JARVIS Voice State] ${this.currentState} -> ${newState}`);
        this.currentState = newState;

        if (window.uiController) {
            window.uiController.updateVoiceStateUI(newState);
        }
        if (this.onStateChangeCallback) {
            this.onStateChangeCallback(newState);
        }
    }

    initVoices() {
        if (!this.synthesis) return;
        const loadVoices = () => {
            this.availableVoices = this.synthesis.getVoices();
            if (window.settingsManager) {
                window.settingsManager.populateVoiceOptions(this.availableVoices);
            }
        };
        loadVoices();
        if (this.synthesis.onvoiceschanged !== undefined) {
            this.synthesis.onvoiceschanged = loadVoices;
        }
    }

    initRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn("SpeechRecognition API not supported in this browser.");
            this.setState(SpeechEngine.STATES.DISABLED);
            return;
        }

        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';

        this.recognition.onstart = () => {
            this.restartAttempts = 0;
            if (this.currentState === SpeechEngine.STATES.IDLE || this.currentState === SpeechEngine.STATES.PERMISSION_REQUIRED) {
                this.setState(this.handsFreeEnabled ? SpeechEngine.STATES.READY : SpeechEngine.STATES.LISTENING);
            }
        };

        this.recognition.onresult = (event) => {
            this.handleRecognitionResult(event);
        };

        this.recognition.onerror = (event) => {
            console.warn("Speech recognition error:", event.error);
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                this.setState(SpeechEngine.STATES.PERMISSION_REQUIRED);
                this.isExplicitlyStopped = true;
            } else if (event.error !== 'no-speech') {
                this.handleUnexpectedStop();
            }
        };

        this.recognition.onend = () => {
            console.log("Speech recognition ended.");
            this.handleUnexpectedStop();
        };
    }

    handleRecognitionResult(event) {
        let transcript = '';
        let isFinal = false;

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            transcript += event.results[i][0].transcript;
            if (event.results[i].isFinal) isFinal = true;
        }

        const normalized = transcript.toLowerCase().trim();
        if (!normalized) return;

        // If speaking and user talks, interrupt TTS!
        if (this.currentState === SpeechEngine.STATES.SPEAKING) {
            this.cancelSpeech();
        }

        // 1. Hands-Free READY State (listening for "Hey JARVIS")
        if (this.handsFreeEnabled && (this.currentState === SpeechEngine.STATES.READY || this.currentState === SpeechEngine.STATES.IDLE)) {
            const wakeMatch = this.detectWakePhrase(normalized);
            if (wakeMatch.detected) {
                this.setState(SpeechEngine.STATES.ACTIVATING);
                if (window.audioEngine) window.audioEngine.playChime("mic_start");

                // Check if user spoke command in same utterance (e.g. "Hey JARVIS explain CRC")
                if (wakeMatch.command) {
                    console.log(`[Same Utterance Command Captured]: "${wakeMatch.command}"`);
                    this.setState(SpeechEngine.STATES.THINKING);
                    if (this.onCommandCapturedCallback) {
                        this.onCommandCapturedCallback(wakeMatch.command);
                    }
                } else {
                    // Transition to capturing command
                    setTimeout(() => {
                        this.setState(SpeechEngine.STATES.LISTENING);
                    }, 400);
                }
            }
        }
        // 2. Direct LISTENING state (capturing command)
        else if (this.currentState === SpeechEngine.STATES.LISTENING) {
            if (window.voiceManager) {
                window.voiceManager.updateTranscriptPreview(transcript);
            }

            if (isFinal && transcript.length > 1) {
                const cleanedCommand = this.cleanWakePhrase(transcript);
                if (cleanedCommand) {
                    this.setState(SpeechEngine.STATES.THINKING);
                    if (this.onCommandCapturedCallback) {
                        this.onCommandCapturedCallback(cleanedCommand);
                    }
                }
            }
        }
    }

    detectWakePhrase(text) {
        // Tolerates "hey jarvis", "hey jervis", "hey jarvas", "jarvis"
        const regex = /(?:hey|hi|hello|ok)?\s*(?:jarvis|jervis|jarvas|jarves)/i;
        const match = text.match(regex);

        if (match) {
            const wakeIndex = match.index + match[0].length;
            const remainingCommand = text.substring(wakeIndex).trim();
            return {
                detected: true,
                command: remainingCommand.length > 2 ? remainingCommand : null
            };
        }
        return { detected: false, command: null };
    }

    cleanWakePhrase(text) {
        return text
            .replace(/(?:hey|hi|hello|ok)?\s*(?:jarvis|jervis|jarvas|jarves)/gi, "")
            .replace(/^[,\.\?\!\s]+/, "")
            .trim() || text.trim();
    }

    startHandsFree() {
        this.handsFreeEnabled = true;
        localStorage.setItem("jarvis_hands_free", "true");
        this.isExplicitlyStopped = false;
        this.startRecognitionLoop();
    }

    stopHandsFree() {
        this.handsFreeEnabled = false;
        localStorage.setItem("jarvis_hands_free", "false");
        this.isExplicitlyStopped = true;
        this.stopRecognitionLoop();
        this.setState(SpeechEngine.STATES.IDLE);
    }

    startRecognitionLoop() {
        if (!this.recognition) return;
        this.isExplicitlyStopped = false;
        try {
            this.recognition.start();
            this.setState(this.handsFreeEnabled ? SpeechEngine.STATES.READY : SpeechEngine.STATES.LISTENING);
        } catch (e) {
            console.log("Recognition active or restarting...", e);
        }
    }

    stopRecognitionLoop() {
        if (this.recognition) {
            try {
                this.recognition.stop();
            } catch (e) {}
        }
    }

    handleUnexpectedStop() {
        if (this.isExplicitlyStopped || !this.handsFreeEnabled) return;
        
        // Prevent infinite fast restarts
        if (this.restartAttempts < this.maxRestartAttempts) {
            this.restartAttempts++;
            clearTimeout(this.restartTimer);
            this.restartTimer = setTimeout(() => {
                if (this.handsFreeEnabled && !this.isExplicitlyStopped) {
                    console.log("Safely restarting recognition loop...");
                    this.startRecognitionLoop();
                }
            }, 800);
        } else {
            console.warn("Max recognition restarts reached.");
            this.setState(SpeechEngine.STATES.ERROR);
        }
    }

    speak(text, onEnd) {
        if (!this.synthesis || !this.autoSpeak) {
            this.returnToPostSpeechState();
            return;
        }

        // 1. Stop any ongoing speech immediately
        this.cancelSpeech();

        // 2. Temporarily pause recognition to prevent mic feedback while speaking
        this.stopRecognitionLoop();

        // 3. Clean Markdown & prepare text for speech
        let cleanText = text
            .replace(/```[\s\S]*?```/g, " Code snippet provided in chat. ") // Replace code blocks
            .replace(/`([^`]+)`/g, "$1")                                 // Remove inline code ticks
            .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")                     // Convert markdown links [text](url) to text
            .replace(/https?:\/\/\S+/g, "link")                          // Replace raw URLs with "link"
            .replace(/[*#_~>]/g, "")                                     // Remove bold, italic, headers, blockquotes
            .replace(/^\s*[-*\+]\s+/gm, ". ")                            // Convert bullet points to natural pauses
            .replace(/^\s*\d+\.\s+/gm, ". ")                             // Convert numbered lists to natural pauses
            .replace(/\n+/g, ". ")                                       // Convert line breaks to pauses
            .replace(/\.\s*\./g, ".")                                    // Clean duplicate periods
            .trim();

        // 4. Intelligently shorten long responses for speech output (keep full text in UI)
        if (cleanText.length > 300) {
            // Extract first 2-3 sentences up to ~300 chars
            const sentenceMatches = cleanText.match(/[^.!?]+[.!?]+/g);
            if (sentenceMatches && sentenceMatches.length > 0) {
                let shortSpoken = "";
                for (const sentence of sentenceMatches) {
                    if ((shortSpoken + sentence).length <= 320) {
                        shortSpoken += sentence + " ";
                    } else {
                        break;
                    }
                }
                cleanText = shortSpoken.trim() || cleanText.substring(0, 300) + "...";
            } else {
                cleanText = cleanText.substring(0, 300) + "...";
            }
        }

        if (!cleanText) {
            this.returnToPostSpeechState();
            return;
        }

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.rate = this.speed || 1.05;
        utterance.pitch = this.pitch || 1.0;
        utterance.volume = this.volume || 1.0;

        if (this.selectedVoice) {
            utterance.voice = this.selectedVoice;
        } else if (this.availableVoices.length > 0) {
            const preferred = this.availableVoices.find(v => v.lang.startsWith("en") && (v.name.includes("Male") || v.name.includes("David") || v.name.includes("Google") || v.name.includes("Natural")));
            utterance.voice = preferred || this.availableVoices[0];
        }

        utterance.onstart = () => {
            this.setState(SpeechEngine.STATES.SPEAKING);
        };

        utterance.onend = () => {
            this.returnToPostSpeechState();
            if (onEnd) onEnd();
        };

        utterance.onerror = (e) => {
            console.warn("Speech synthesis error:", e);
            this.returnToPostSpeechState();
        };

        this.synthesis.speak(utterance);
    }

    returnToPostSpeechState() {
        if (this.handsFreeEnabled) {
            this.setState(SpeechEngine.STATES.READY);
            this.startRecognitionLoop();
        } else {
            this.setState(SpeechEngine.STATES.IDLE);
        }
    }

    cancelSpeech() {
        if (this.synthesis) {
            this.synthesis.cancel();
        }
        if (this.currentState === SpeechEngine.STATES.SPEAKING) {
            this.returnToPostSpeechState();
        }
    }
}

window.speechEngine = new SpeechEngine();
