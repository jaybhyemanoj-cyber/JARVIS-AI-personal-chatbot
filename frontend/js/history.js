/**
 * JARVIS Conversation History Manager
 * LocalStorage persistence layer for chat sessions.
 */
class HistoryManager {
    constructor() {
        this.STORAGE_KEY = "jarvis_chat_sessions";
        this.ACTIVE_SESSION_KEY = "jarvis_active_session_id";
        this.sessions = this.loadSessions();
        this.activeSessionId = localStorage.getItem(this.ACTIVE_SESSION_KEY) || null;
    }

    loadSessions() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            console.error("Failed to parse chat sessions from LocalStorage:", e);
            return {};
        }
    }

    saveSessions() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.sessions));
        } catch (e) {
            console.error("Failed to save chat sessions:", e);
        }
    }

    createNewSession() {
        const id = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        const session = {
            id: id,
            title: "New Conversation",
            createdAt: Date.now(),
            updatedAt: Date.now(),
            messages: []
        };
        this.sessions[id] = session;
        this.activeSessionId = id;
        localStorage.setItem(this.ACTIVE_SESSION_KEY, id);
        this.saveSessions();
        this.renderHistoryList();
        return session;
    }

    getActiveSession() {
        if (!this.activeSessionId || !this.sessions[this.activeSessionId]) {
            return this.createNewSession();
        }
        return this.sessions[this.activeSessionId];
    }

    switchSession(sessionId) {
        if (this.sessions[sessionId]) {
            this.activeSessionId = sessionId;
            localStorage.setItem(this.ACTIVE_SESSION_KEY, sessionId);
            this.renderHistoryList();
            if (window.chatManager) {
                window.chatManager.loadSessionMessages(this.sessions[sessionId]);
            }
        }
    }

    addMessageToActiveSession(sender, text) {
        const session = this.getActiveSession();
        const msg = {
            id: 'msg_' + Date.now(),
            sender: sender,
            text: text,
            timestamp: Date.now()
        };
        session.messages.push(msg);
        session.updatedAt = Date.now();

        // Auto generate title on first user message
        if (sender === 'user' && session.messages.filter(m => m.sender === 'user').length === 1) {
            session.title = text.length > 30 ? text.substring(0, 30) + '...' : text;
        }

        this.saveSessions();
        this.renderHistoryList();
        return msg;
    }

    deleteSession(sessionId, e) {
        if (e) e.stopPropagation();
        delete this.sessions[sessionId];
        if (this.activeSessionId === sessionId) {
            const keys = Object.keys(this.sessions);
            this.activeSessionId = keys.length > 0 ? keys[0] : null;
        }
        this.saveSessions();
        this.renderHistoryList();
        if (window.chatManager) {
            if (this.activeSessionId && this.sessions[this.activeSessionId]) {
                window.chatManager.loadSessionMessages(this.sessions[this.activeSessionId]);
            } else {
                window.chatManager.resetToEmptyState();
            }
        }
    }

    renderHistoryList(filterQuery = "") {
        const container = document.getElementById("chat-history-container");
        if (!container) return;

        container.innerHTML = "";
        const sorted = Object.values(this.sessions).sort((a, b) => b.updatedAt - a.updatedAt);
        const filtered = filterQuery ? sorted.filter(s => s.title.toLowerCase().includes(filterQuery.toLowerCase())) : sorted;

        if (filtered.length === 0) {
            container.innerHTML = `<div style="font-size: 0.8rem; color: var(--text-muted); padding: 8px 12px;">No conversations found</div>`;
            return;
        }

        filtered.forEach(session => {
            const item = document.createElement("div");
            item.className = `history-item ${session.id === this.activeSessionId ? 'active' : ''}`;
            item.onclick = () => this.switchSession(session.id);

            item.innerHTML = `
                <span class="history-item-title">${this.escapeHtml(session.title)}</span>
                <button class="history-item-del" title="Delete Conversation">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            `;

            const delBtn = item.querySelector(".history-item-del");
            delBtn.onclick = (e) => this.deleteSession(session.id, e);

            container.appendChild(item);
        });
    }

    escapeHtml(str) {
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
}

window.historyManager = new HistoryManager();
