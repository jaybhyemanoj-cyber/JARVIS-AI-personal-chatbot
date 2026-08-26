/**
 * JARVIS Client Command Router
 * Dispatches executable client commands (browser launches, timers, audio controls).
 * Does NOT generate mock or fallback text responses.
 */
class CommandRouterClient {
    execute(cmdData) {
        if (!cmdData || !cmdData.is_command) return;

        if (cmdData.type === "browser" && cmdData.url) {
            if (window.uiController) window.uiController.showToast(`Opening ${cmdData.url}...`);
            setTimeout(() => {
                window.open(cmdData.url, "_blank");
            }, 800);
        } else if (cmdData.type === "timer" && cmdData.duration_seconds) {
            if (window.uiController) window.uiController.showToast(`Timer set for ${cmdData.label}`);
            setTimeout(() => {
                if (window.uiController) window.uiController.showToast(`🔔 Timer Alert: ${cmdData.label} elapsed!`);
                if (window.audioEngine) window.audioEngine.playChime("receive");
            }, cmdData.duration_seconds * 1000);
        } else if (cmdData.type === "speech" && cmdData.action === "stop_speech") {
            if (window.speechEngine) window.speechEngine.cancelSpeech();
        }
    }
}

window.commandRouter = new CommandRouterClient();
