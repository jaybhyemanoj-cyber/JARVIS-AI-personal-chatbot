/**
 * JARVIS UI Controller
 * Manages layout state, drawer overlays, orb state animations, voice state updates, and toasts.
 */
class UIController {
    constructor() {
        this.sidebar = document.getElementById("sidebar");
        this.sidebarCollapseBtn = document.getElementById("sidebar-collapse-btn");
        this.mobileMenuBtn = document.getElementById("mobile-menu-btn");
        this.drawer = document.getElementById("slide-drawer");
        this.drawerToggleBtn = document.getElementById("drawer-toggle-btn");
        this.drawerCloseBtn = document.getElementById("drawer-close-btn");
        this.statusDot = document.getElementById("status-dot");
        this.statusText = document.getElementById("status-text");
        this.orbContainer = document.getElementById("orb-container");
        this.toastContainer = document.getElementById("toast-container");
        this.micBtn = document.getElementById("mic-btn");
        this.voiceBanner = document.getElementById("voice-banner");
        this.voiceBannerStatus = document.getElementById("voice-banner-status");

        this.initEvents();
    }

    initEvents() {
        // Sidebar Collapse
        if (this.sidebarCollapseBtn && this.sidebar) {
            this.sidebarCollapseBtn.addEventListener("click", () => {
                this.sidebar.classList.toggle("collapsed");
            });
        }

        // Mobile Menu Button
        if (this.mobileMenuBtn && this.sidebar) {
            this.mobileMenuBtn.addEventListener("click", () => {
                this.sidebar.classList.toggle("mobile-open");
            });
        }

        // Drawer Toggle
        if (this.drawerToggleBtn) {
            this.drawerToggleBtn.addEventListener("click", () => this.toggleDrawer());
        }

        if (this.drawerCloseBtn) {
            this.drawerCloseBtn.addEventListener("click", () => this.closeDrawer());
        }

        // Drawer Nav & Tab items
        document.querySelectorAll("[data-drawer]").forEach(btn => {
            btn.addEventListener("click", () => {
                const targetTab = btn.getAttribute("data-drawer");
                this.openDrawer(targetTab);
            });
        });

        document.querySelectorAll(".drawer-tab-btn").forEach(tab => {
            tab.addEventListener("click", () => {
                const tabName = tab.getAttribute("data-tab");
                this.switchDrawerTab(tabName);
            });
        });
    }

    updateVoiceStateUI(state) {
        // Update Orb state attribute
        if (this.orbContainer) {
            this.orbContainer.setAttribute("data-state", state.toLowerCase());
        }

        // Manage Mic Button active state
        if (this.micBtn) {
            if (state === SpeechEngine.STATES.LISTENING || state === SpeechEngine.STATES.ACTIVATING) {
                this.micBtn.classList.add("active");
            } else {
                this.micBtn.classList.remove("active");
            }
        }

        // Manage Voice Banner
        if (this.voiceBanner && this.voiceBannerStatus) {
            if (state === SpeechEngine.STATES.LISTENING || state === SpeechEngine.STATES.ACTIVATING) {
                this.voiceBanner.style.display = "flex";
                this.voiceBannerStatus.innerText = state === SpeechEngine.STATES.ACTIVATING ? "Activating..." : "Listening for command...";
            } else if (state === SpeechEngine.STATES.SPEAKING) {
                this.voiceBanner.style.display = "flex";
                this.voiceBannerStatus.innerText = "JARVIS Speaking... (Click Mic or type to interrupt)";
            } else {
                this.voiceBanner.style.display = "none";
            }
        }

        // Header Status Text & Dot
        switch (state) {
            case SpeechEngine.STATES.READY:
                this.setStatusDot("hands-free", 'Listening for "Hey JARVIS"');
                break;
            case SpeechEngine.STATES.ACTIVATING:
                this.setStatusDot("listening", "JARVIS Activating...");
                break;
            case SpeechEngine.STATES.LISTENING:
                this.setStatusDot("listening", "Listening for Command...");
                break;
            case SpeechEngine.STATES.THINKING:
                this.setStatusDot("thinking", "JARVIS Thinking...");
                break;
            case SpeechEngine.STATES.SPEAKING:
                this.setStatusDot("speaking", "JARVIS Speaking...");
                break;
            case SpeechEngine.STATES.PERMISSION_REQUIRED:
                this.setStatusDot("error", "Microphone Permission Needed");
                this.showToast("Please allow microphone access for Hands-Free mode.");
                break;
            case SpeechEngine.STATES.DISABLED:
                this.setStatusDot("error", "Speech Recognition Unsupported");
                break;
            case SpeechEngine.STATES.IDLE:
            default:
                this.setStatusDot("online", "JARVIS Core Online");
                break;
        }
    }

    toggleDrawer() {
        if (this.drawer) {
            this.drawer.classList.toggle("open");
        }
    }

    openDrawer(tabName = "settings") {
        if (this.drawer) {
            this.drawer.classList.add("open");
            this.switchDrawerTab(tabName);
        }
    }

    closeDrawer() {
        if (this.drawer) {
            this.drawer.classList.remove("open");
        }
    }

    switchDrawerTab(tabName) {
        document.querySelectorAll(".drawer-tab-btn").forEach(t => {
            t.classList.toggle("active", t.getAttribute("data-tab") === tabName);
        });

        document.querySelectorAll(".tab-panel").forEach(panel => {
            panel.style.display = panel.id === `tab-content-${tabName}` ? "block" : "none";
        });
    }

    setOrbState(state) {
        if (this.orbContainer) {
            this.orbContainer.setAttribute("data-state", state);
        }
    }

    setStatusDot(type, label) {
        if (this.statusDot) {
            this.statusDot.className = `status-dot ${type}`;
        }
        if (this.statusText) {
            this.statusText.innerText = label;
        }
    }

    showToast(message, duration = 3000) {
        if (!this.toastContainer) return;
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.innerText = message;
        this.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(10px)";
            toast.style.transition = "all 0.3s ease";
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }
}

window.uiController = new UIController();
