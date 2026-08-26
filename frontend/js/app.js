/**
 * JARVIS Main Application Coordinator
 * Bootstraps history, event listeners, backend ping, and initial setup.
 */
document.addEventListener("DOMContentLoaded", () => {
    console.log("JARVIS AI Web Assistant Initializing...");

    // 1. Initialize History & Active Session
    if (window.historyManager) {
        window.historyManager.renderHistoryList();
        const active = window.historyManager.getActiveSession();
        if (active && active.messages && active.messages.length > 0) {
            if (window.chatManager) window.chatManager.loadSessionMessages(active);
        }
    }

    // 2. New Chat Button Event
    const btnNewChat = document.getElementById("btn-new-chat");
    if (btnNewChat) {
        btnNewChat.addEventListener("click", () => {
            if (window.historyManager) {
                window.historyManager.createNewSession();
                if (window.chatManager) window.chatManager.resetToEmptyState();
                if (window.uiController) window.uiController.showToast("Started new conversation session.");
            }
        });
    }

    // 3. Search History Event Listener
    const searchInput = document.getElementById("history-search");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            if (window.historyManager) {
                window.historyManager.renderHistoryList(e.target.value.trim());
            }
        });
    }

    // 4. Check Backend Server Health
    fetch("/api/health")
        .then(res => res.json())
        .then(data => {
            console.log("JARVIS Backend Connected:", data);
            if (window.uiController) {
                window.uiController.setStatusDot("online", "JARVIS Core Online");
            }
        })
        .catch(err => {
            console.warn("Backend server not reached (Running in client standalone mode):", err);
            if (window.uiController) {
                window.uiController.setStatusDot("online", "JARVIS Standalone Mode");
            }
        });

    // 5. Initialize Firebase & Authentication State Management
    if (window.firebaseService) {
        setupAuthentication();
    }
});

function setupAuthentication() {
    const authModal = document.getElementById("auth-modal");
    const appShell = document.getElementById("app-shell");
    const userProfileBar = document.getElementById("user-profile-bar");
    const userEmailDisplay = document.getElementById("user-email-display");
    const btnLogout = document.getElementById("btn-logout");

    const tabLogin = document.getElementById("auth-tab-login");
    const tabSignUp = document.getElementById("auth-tab-signup");
    const btnGoogleLogin = document.getElementById("btn-google-login");
    const authForm = document.getElementById("auth-form");
    const authEmail = document.getElementById("auth-email");
    const authPassword = document.getElementById("auth-password");
    const authConfirmGroup = document.getElementById("auth-confirm-group");
    const authConfirmPassword = document.getElementById("auth-confirm-password");
    const authErrorMsg = document.getElementById("auth-error-msg");
    const authSubmitBtn = document.getElementById("auth-submit-btn");

    let isSignUpMode = false;

    const showError = (msg) => {
        if (!authErrorMsg) return;
        authErrorMsg.textContent = msg;
        authErrorMsg.style.display = "block";
    };

    const clearError = () => {
        if (!authErrorMsg) return;
        authErrorMsg.textContent = "";
        authErrorMsg.style.display = "none";
    };

    // Mode Switching Handler (Log In vs Sign Up)
    if (tabLogin && tabSignUp) {
        tabLogin.addEventListener("click", () => {
            isSignUpMode = false;
            tabLogin.classList.add("active");
            tabSignUp.classList.remove("active");
            if (authConfirmGroup) authConfirmGroup.style.display = "none";
            if (authSubmitBtn) authSubmitBtn.textContent = "Log In";
            clearError();
        });

        tabSignUp.addEventListener("click", () => {
            isSignUpMode = true;
            tabSignUp.classList.add("active");
            tabLogin.classList.remove("active");
            if (authConfirmGroup) authConfirmGroup.style.display = "flex";
            if (authSubmitBtn) authSubmitBtn.textContent = "Create Account";
            clearError();
        });
    }

    // Google Sign-In Button Handler (#btn-google-login)
    if (btnGoogleLogin) {
        btnGoogleLogin.addEventListener("click", () => {
            clearError();
            if (typeof window.signInWithGoogle === "function") {
                window.signInWithGoogle();
            } else {
                window.firebaseService.loginWithGoogle().catch(err => {
                    console.error("Google sign-in error:", err);
                    showError(getAuthErrorMessage(err));
                });
            }
        });
    }

    // Email/Password Form Submit Handler
    if (authForm) {
        authForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            clearError();

            const email = authEmail ? authEmail.value.trim() : "";
            const password = authPassword ? authPassword.value : "";
            const confirmPassword = authConfirmPassword ? authConfirmPassword.value : "";

            if (!email || !password) {
                showError("Please fill in all required fields.");
                return;
            }

            if (isSignUpMode) {
                if (password.length < 6) {
                    showError("Password must be at least 6 characters long.");
                    return;
                }
                if (password !== confirmPassword) {
                    showError("Passwords do not match.");
                    return;
                }
            }

            if (authSubmitBtn) {
                authSubmitBtn.disabled = true;
                authSubmitBtn.textContent = isSignUpMode ? "Creating Account..." : "Logging In...";
            }

            try {
                if (isSignUpMode) {
                    const user = await window.firebaseService.signUpWithEmail(email, password);
                    if (window.uiController) window.uiController.showToast("Account created successfully!");
                } else {
                    const user = await window.firebaseService.loginWithEmail(email, password);
                    if (window.uiController) window.uiController.showToast(`Welcome back, ${user.email}!`);
                }
            } catch (err) {
                console.error("Auth form error:", err);
                showError(getAuthErrorMessage(err));
            } finally {
                if (authSubmitBtn) {
                    authSubmitBtn.disabled = false;
                    authSubmitBtn.textContent = isSignUpMode ? "Create Account" : "Log In";
                }
            }
        });
    }

    // Logout Handler
    if (btnLogout) {
        btnLogout.addEventListener("click", async () => {
            try {
                await window.firebaseService.logout();
                if (window.uiController) window.uiController.showToast("Logged out successfully.");
            } catch (err) {
                console.error("Logout error:", err);
            }
        });
    }

    // Register Firebase Auth State Listener
    window.firebaseService.onAuthChange((user) => {
        if (user) {
            // User is Logged In
            if (authModal) authModal.style.display = "none";
            if (appShell) appShell.style.display = "flex";
            if (userProfileBar) userProfileBar.style.display = "flex";
            if (userEmailDisplay) userEmailDisplay.textContent = user.email || user.displayName || `UID: ${user.uid.substring(0, 8)}...`;
            
            // Run connection test and load user-specific settings
            window.firebaseService.testConnection();
            if (window.settingsManager && typeof window.settingsManager.loadSavedSavageMode === "function") {
                window.settingsManager.loadSavedSavageMode();
            }
        } else {
            // User is Logged Out
            if (appShell) appShell.style.display = "none";
            if (authModal) authModal.style.display = "flex";
            if (userProfileBar) userProfileBar.style.display = "none";
        }
    });
}

function getAuthErrorMessage(error) {
    if (!error || !error.code) return error.message || "An authentication error occurred.";
    switch (error.code) {
        case "auth/unauthorized-domain":
            return "Domain not authorized. Please add 'localhost' in Firebase Console -> Authentication -> Settings -> Authorized Domains.";
        case "auth/operation-not-allowed":
            return "Google Sign-In is disabled. Please enable Google provider in Firebase Console -> Authentication -> Sign-in method.";
        case "auth/popup-blocked":
            return "Google sign-in popup was blocked by your browser. Please allow popups for localhost.";
        case "auth/popup-closed-by-user":
            return "Google sign-in popup was closed before completing.";
        case "auth/cancelled-popup-request":
            return "Google sign-in request was cancelled.";
        case "auth/invalid-email":
            return "Invalid email address format.";
        case "auth/user-disabled":
            return "This user account has been disabled.";
        case "auth/user-not-found":
        case "auth/wrong-password":
        case "auth/invalid-credential":
            return "Invalid email or password.";
        case "auth/email-already-in-use":
            return "An account with this email address already exists.";
        case "auth/weak-password":
            return "Password is too weak. Please use at least 6 characters.";
        default:
            return error.message || "Authentication failed. Please try again.";
    }
}

