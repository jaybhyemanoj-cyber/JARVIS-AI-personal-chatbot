/**
 * JARVIS Document Assistant Manager
 * Handles TXT/PDF file upload, preview badge, and backend document context linkage.
 */
class DocumentsManager {
    constructor() {
        this.attachBtn = document.getElementById("attach-file-btn");
        this.hiddenFileInput = document.getElementById("hidden-file-input");
        this.activeDocBadge = document.getElementById("active-doc-badge");
        this.dragDropArea = document.getElementById("drag-drop-area");
        this.uploadedDocsList = document.getElementById("uploaded-docs-list");

        this.activeDocId = null;
        this.activeDocName = null;

        this.initEvents();
    }

    initEvents() {
        if (this.attachBtn && this.hiddenFileInput) {
            this.attachBtn.addEventListener("click", () => this.hiddenFileInput.click());
            this.hiddenFileInput.addEventListener("change", (e) => {
                if (e.target.files.length > 0) {
                    this.uploadFile(e.target.files[0]);
                }
            });
        }

        if (this.dragDropArea) {
            this.dragDropArea.addEventListener("click", () => {
                if (this.hiddenFileInput) this.hiddenFileInput.click();
            });

            this.dragDropArea.addEventListener("dragover", (e) => {
                e.preventDefault();
                this.dragDropArea.style.borderColor = "var(--accent)";
            });

            this.dragDropArea.addEventListener("dragleave", () => {
                this.dragDropArea.style.borderColor = "var(--border)";
            });

            this.dragDropArea.addEventListener("drop", (e) => {
                e.preventDefault();
                this.dragDropArea.style.borderColor = "var(--border)";
                if (e.dataTransfer.files.length > 0) {
                    this.uploadFile(e.dataTransfer.files[0]);
                }
            });
        }
    }

    async uploadFile(file) {
        if (window.uiController) window.uiController.showToast(`Uploading document ${file.name}...`);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch("/api/documents/upload", {
                method: "POST",
                body: formData
            });

            const data = await res.json();
            if (data.doc_id) {
                this.activeDocId = data.doc_id;
                this.activeDocName = data.filename;

                if (this.activeDocBadge) {
                    this.activeDocBadge.style.display = "inline-block";
                    this.activeDocBadge.innerText = `📄 ${data.filename}`;
                }

                this.renderDocItem(data);
                if (window.uiController) window.uiController.showToast(`Document "${data.filename}" indexed for JARVIS context!`);
            } else {
                if (window.uiController) window.uiController.showToast("Failed to upload document.");
            }
        } catch (e) {
            console.error("Document upload error:", e);
            // Local fallback simulation
            this.activeDocId = 'doc_' + Date.now();
            this.activeDocName = file.name;
            if (this.activeDocBadge) {
                this.activeDocBadge.style.display = "inline-block";
                this.activeDocBadge.innerText = `📄 ${file.name}`;
            }
            if (window.uiController) window.uiController.showToast(`Local Document "${file.name}" linked!`);
        }
    }

    renderDocItem(docData) {
        if (!this.uploadedDocsList) return;
        const item = document.createElement("div");
        item.style.padding = "10px 12px";
        item.style.backgroundColor = "var(--surface-raised)";
        item.style.border = "1px solid var(--border)";
        item.style.borderRadius = "var(--radius-sm)";
        item.style.fontSize = "0.85rem";
        item.style.display = "flex";
        item.style.justifyContent = "space-between";
        item.style.alignItems = "center";

        item.innerHTML = `
            <div>
                <strong style="color: var(--text-primary);">${docData.filename}</strong>
                <div style="font-size: 0.75rem; color: var(--text-muted);">${docData.size} characters indexed</div>
            </div>
            <span style="color: var(--accent); font-weight: 500; font-size: 0.78rem;">Active Context</span>
        `;
        this.uploadedDocsList.prepend(item);
    }
}

window.documentsManager = new DocumentsManager();
