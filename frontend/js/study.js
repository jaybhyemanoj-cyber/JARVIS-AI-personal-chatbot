/**
 * JARVIS Study Mode Controller
 * Handles study prompts, practice questions, and revision notes generation.
 */
class StudyManager {
    constructor() {
        this.subjectInput = document.getElementById("study-subject");
        this.topicInput = document.getElementById("study-topic");
        this.difficultySelect = document.getElementById("study-difficulty");
        this.btnMcq = document.getElementById("btn-generate-mcq");
        this.btnNotes = document.getElementById("btn-generate-notes");

        this.initEvents();
    }

    initEvents() {
        if (this.btnMcq) {
            this.btnMcq.addEventListener("click", () => this.generateStudyContent("mcq"));
        }
        if (this.btnNotes) {
            this.btnNotes.addEventListener("click", () => this.generateStudyContent("notes"));
        }
    }

    async generateStudyContent(mode) {
        const subject = this.subjectInput ? this.subjectInput.value.trim() : "Computer Science";
        const topic = this.topicInput ? this.topicInput.value.trim() : "Data Structures";
        const difficulty = this.difficultySelect ? this.difficultySelect.value : "Intermediate";

        if (!topic) {
            if (window.uiController) window.uiController.showToast("Please enter a topic to study.");
            return;
        }

        const promptText = `Generate ${mode === 'mcq' ? 'Multiple Choice Questions (MCQs)' : 'Revision Notes'} for Subject: ${subject}, Topic: ${topic}, Difficulty: ${difficulty}.`;
        
        // Close drawer and send prompt to main chat stream
        if (window.uiController) window.uiController.closeDrawer();
        if (window.chatManager) window.chatManager.handleSendMessage(promptText);
    }
}

window.studyManager = new StudyManager();
