/**
 * JARVIS Chat Manager
 * Message rendering, streaming, and markdown parsing.
 */
class ChatManager {
    constructor() {
        this.messagesList = document.getElementById("messages-list");
        this.emptyState = document.getElementById("empty-state");
        this.chatInput = document.getElementById("chat-input");
        this.sendBtn = document.getElementById("send-btn");
        this.isProcessing = false;

        this.initInputEvents();
    }

    initInputEvents() {
        if (!this.chatInput) return;

        // Auto-expand input box up to 180px
        this.chatInput.addEventListener("input", () => {
            this.chatInput.style.height = "auto";
            this.chatInput.style.height = Math.min(this.chatInput.scrollHeight, 180) + "px";
            this.sendBtn.disabled = this.chatInput.value.trim().length === 0;
        });

        // Enter to send, Shift+Enter for newline
        this.chatInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });

        if (this.sendBtn) {
            this.sendBtn.addEventListener("click", () => this.handleSendMessage());
        }

        // Attach suggestion chips
        document.querySelectorAll(".chip-btn").forEach(chip => {
            chip.addEventListener("click", () => {
                const text = chip.getAttribute("data-prompt");
                if (text) {
                    this.chatInput.value = text;
                    this.chatInput.style.height = "auto";
                    this.handleSendMessage();
                }
            });
        });
    }

    async handleSendMessage(customText = null, inputMode = "text") {
        const text = customText || this.chatInput.value.trim();
        if (!text || this.isProcessing) return;

        this.isProcessing = true;
        this.chatInput.value = "";
        this.chatInput.style.height = "auto";
        this.sendBtn.disabled = true;

        if (window.audioEngine) window.audioEngine.playChime("send");

        // Hide Empty State
        this.showMessagesArea();

        // Retrieve existing conversation context before storing current message
        const activeSession = window.historyManager.getActiveSession();
        const historyContext = (activeSession && activeSession.messages) 
            ? activeSession.messages.slice(-10) 
            : [];

        // 1. Add User Message
        const userMsg = window.historyManager.addMessageToActiveSession("user", text);
        this.appendMessageElement("user", text, userMsg.id, null, true);

        // 2. Show JARVIS Thinking Indicator
        if (window.uiController) window.uiController.setOrbState("thinking");
        const thinkingId = this.appendThinkingIndicator();

        try {
            // 3. Dispatch to API Backend
            const userId = (window.firebaseService && window.firebaseService.userId) ? window.firebaseService.userId : null;
            const payload = {
                message: text,
                session_id: activeSession.id,
                doc_id: window.documentsManager ? window.documentsManager.activeDocId : null,
                savage_mode: window.settingsManager ? window.settingsManager.savageMode : false,
                input_mode: inputMode,
                history: historyContext,
                user_id: userId,
                stream: true
            };

            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Accept": "text/event-stream"
                },
                body: JSON.stringify(payload)
            });

            const contentType = response.headers.get("content-type") || "";

            if (response.ok && contentType.includes("text/event-stream")) {
                const botMsgId = `msg_${Date.now()}`;
                let accumulatedText = "";
                let finalSourceLabel = "✨ AI Answer";
                let wrapperCreated = false;
                let wrapper, bodyInner, sourceTagHolder;

                const ensureWrapper = () => {
                    if (!wrapperCreated) {
                        this.removeThinkingIndicator(thinkingId);
                        wrapperCreated = true;
                        wrapper = document.createElement("div");
                        wrapper.className = "message-wrapper jarvis";
                        wrapper.id = botMsgId;
                        wrapper.innerHTML = `
                            <div class="message-header">
                                <span class="message-sender-jarvis">✦ JARVIS</span>
                                <span class="message-source-tag-holder"></span>
                                <span class="message-timestamp">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div class="message-body">
                                <div class="message-body-inner"></div>
                            </div>
                        `;
                        this.messagesList.appendChild(wrapper);
                        this.scrollToBottom(false);
                        bodyInner = wrapper.querySelector(".message-body-inner");
                        sourceTagHolder = wrapper.querySelector(".message-source-tag-holder");
                    }
                };

                const reader = response.body.getReader();
                const decoder = new TextDecoder("utf-8");
                let buffer = "";

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });

                    const lines = buffer.split("\n\n");
                    buffer = lines.pop(); // keep last incomplete chunk

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed.startsWith("data:")) continue;
                        const jsonStr = trimmed.replace(/^data:\s*/, "");
                        try {
                            const eventData = JSON.parse(jsonStr);
                            if (eventData.token) {
                                ensureWrapper();
                                accumulatedText += eventData.token;
                                bodyInner.innerHTML = this.parseMarkdown(accumulatedText);
                                this.scrollToBottom(false);
                            }
                            if (eventData.done) {
                                ensureWrapper();
                                finalSourceLabel = eventData.source_label || finalSourceLabel;
                                sourceTagHolder.innerHTML = `<span class="message-source-tag" style="font-size: 0.73rem; color: #00D4FF; background: rgba(0, 212, 255, 0.08); padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(0, 212, 255, 0.2); margin-left: 6px; font-weight: 600; vertical-align: middle;">${this.escapeHtml(finalSourceLabel)}</span>`;
                            }
                        } catch (e) {
                            console.error("Error parsing SSE chunk:", e);
                        }
                    }
                }

                if (wrapperCreated) {
                    // Finalize stream message
                    const botMsg = window.historyManager.addMessageToActiveSession("jarvis", accumulatedText);
                    this.attachCodeCopyHandlers(wrapper);
                    this.attachMessageActionHandlers(wrapper, accumulatedText);

                    if (window.firebaseService) {
                        window.firebaseService.saveChatMessage(text, accumulatedText, inputMode, activeSession.id);
                    }

                    if (window.audioEngine) window.audioEngine.playChime("receive");

                    const isVoiceInput = (inputMode === "voice");
                    if (isVoiceInput && window.speechEngine) {
                        window.speechEngine.speak(accumulatedText);
                    }
                } else {
                    this.removeThinkingIndicator(thinkingId);
                }
            } else {
                // Non-streaming fallback path
                const data = await response.json();
                this.removeThinkingIndicator(thinkingId);
                if (response.ok && data.response) {
                    const sourceLabel = data.source_label || "✨ AI Answer";
                    const botMsg = window.historyManager.addMessageToActiveSession("jarvis", data.response);
                    this.appendMessageElement("jarvis", data.response, botMsg.id, sourceLabel);

                    if (window.firebaseService) {
                        window.firebaseService.saveChatMessage(text, data.response, inputMode, activeSession.id);
                    }

                    if (window.audioEngine) window.audioEngine.playChime("receive");

                    const isVoiceInput = (inputMode === "voice" || data.input_mode === "voice");
                    if (isVoiceInput && window.speechEngine) {
                        window.speechEngine.speak(data.response);
                    }
                } else {
                    const errMsg = data.message || "An error occurred while communicating with the AI service.";
                    this.appendErrorElement(errMsg);
                }
            }
        } catch (error) {
            console.error("Chat API network error:", error);
            this.removeThinkingIndicator(thinkingId);
            this.appendErrorElement("JARVIS could not connect to the backend server. Please verify the Python server is running.");
        } finally {
            this.isProcessing = false;
            this.sendBtn.disabled = false;
            if (window.uiController) window.uiController.setOrbState("idle");
        }
    }

    appendErrorElement(errorText) {
        const wrapper = document.createElement("div");
        wrapper.className = "message-wrapper jarvis-error";
        wrapper.innerHTML = `
            <div class="message-header">
                <span style="color: var(--danger); font-weight: 700;">⚠️ JARVIS SYSTEM ALERT</span>
                <span>•</span>
                <span>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div class="message-body">
                <div class="message-body-inner" style="background-color: var(--danger-soft); border: 1px solid var(--danger); padding: 14px 18px; border-radius: var(--radius-md); color: #FFD1D1;">
                    <p style="margin: 0; font-weight: 500; font-size: 0.92rem;">${this.escapeHtml(errorText)}</p>
                </div>
            </div>
        `;
        this.messagesList.appendChild(wrapper);
        this.scrollToBottom();
    }

    showMessagesArea() {
        if (this.emptyState) this.emptyState.style.display = "none";
        if (this.messagesList) this.messagesList.style.display = "flex";
    }

    resetToEmptyState() {
        if (this.messagesList) {
            this.messagesList.innerHTML = "";
            this.messagesList.style.display = "none";
        }
        if (this.emptyState) this.emptyState.style.display = "flex";
    }

    loadSessionMessages(session) {
        if (!session.messages || session.messages.length === 0) {
            this.resetToEmptyState();
            return;
        }

        this.showMessagesArea();
        this.messagesList.innerHTML = "";
        session.messages.forEach(msg => {
            this.appendMessageElement(msg.sender, msg.text, msg.id, null, false);
        });
        this.scrollToBottom(true);
    }

    appendMessageElement(sender, text, id, sourceLabel = null, forceScroll = false) {
        const wrapper = document.createElement("div");
        wrapper.className = `message-wrapper ${sender}`;
        wrapper.id = id || `msg_${Date.now()}`;

        const isUser = sender === "user";
        const senderBadge = isUser 
            ? `<span class="message-sender-user">YOU</span>` 
            : `<span class="message-sender-jarvis">✦ JARVIS</span>`;

        const sourceTagHtml = (!isUser && sourceLabel)
            ? `<span class="message-source-tag" style="font-size: 0.73rem; color: #00D4FF; background: rgba(0, 212, 255, 0.08); padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(0, 212, 255, 0.2); margin-left: 6px; font-weight: 600; vertical-align: middle;">${this.escapeHtml(sourceLabel)}</span>`
            : "";

        const parsedContent = isUser ? this.escapeHtml(text) : this.parseMarkdown(text);
        const actionControls = isUser ? "" : `
            <div class="message-action-bar">
                <button class="action-btn copy-msg-btn" title="Copy response">
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                    <span>Copy</span>
                </button>
                <button class="action-btn regen-btn" title="Regenerate response">
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
                    <span>Regenerate</span>
                </button>
                <button class="action-btn rate-btn" title="Helpful">👍</button>
                <button class="action-btn rate-btn" title="Not helpful">👎</button>
            </div>
        `;

        wrapper.innerHTML = `
            <div class="message-header">
                ${senderBadge}
                ${sourceTagHtml}
                <span class="message-timestamp">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div class="message-body">
                <div class="message-body-inner">${parsedContent}</div>
                ${actionControls}
            </div>
        `;

        this.messagesList.appendChild(wrapper);
        this.scrollToBottom(forceScroll);
        this.attachCodeCopyHandlers(wrapper);
        this.attachMessageActionHandlers(wrapper, text);
    }

    appendThinkingIndicator() {
        const id = `thinking_${Date.now()}`;
        const wrapper = document.createElement("div");
        wrapper.className = "message-wrapper jarvis";
        wrapper.id = id;
        wrapper.innerHTML = `
            <div class="message-header">
                <span class="message-sender-jarvis">✦ JARVIS</span>
            </div>
            <div class="message-body">
                <div class="message-body-inner" style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 0.88rem; color: var(--text-secondary);">Thinking</span>
                    <span class="thinking-dot"></span>
                    <span class="thinking-dot"></span>
                    <span class="thinking-dot"></span>
                </div>
            </div>
        `;
        this.messagesList.appendChild(wrapper);
        this.scrollToBottom(false);
        return id;
    }

    removeThinkingIndicator(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    scrollToBottom(force = false) {
        const viewport = document.getElementById("chat-viewport");
        if (!viewport) return;

        // Threshold check: scroll only if forced OR if user is already near bottom (within 120px)
        const threshold = 120;
        const isNearBottom = (viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight) <= threshold;

        if (force || isNearBottom) {
            viewport.scrollTo({
                top: viewport.scrollHeight,
                behavior: "smooth"
            });
        }
    }

    parseMarkdown(text) {
        if (!text) return "";
        let html = text;

        // Clean up orphan or empty bullet dashes ("- \n" or "^\s*-\s*$")
        html = html.replace(/^\s*-\s*$/gim, '');

        // Preserve Code Blocks and Inline Code with placeholders so URLs inside code are NOT converted into links
        const codePlaceholders = [];
        html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
            const l = (lang || 'code').toUpperCase();
            const placeholder = `___CODE_BLOCK_${codePlaceholders.length}___`;
            codePlaceholders.push(`
                <div class="code-block-container">
                    <div class="code-block-header">
                        <span class="code-lang-label">${l}</span>
                        <button class="code-copy-btn" data-code="${encodeURIComponent(code)}">
                            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                            <span>Copy</span>
                        </button>
                    </div>
                    <pre><code>${this.escapeHtml(code.trim())}</code></pre>
                </div>
            `);
            return placeholder;
        });

        const inlineCodePlaceholders = [];
        html = html.replace(/`([^`]+)`/g, (match, code) => {
            const placeholder = `___INLINE_CODE_${inlineCodePlaceholders.length}___`;
            inlineCodePlaceholders.push(`<code class="inline-code">${this.escapeHtml(code)}</code>`);
            return placeholder;
        });

        // 1. Explicit Markdown Links: [Label](https://url)
        const linkPlaceholders = [];
        html = html.replace(/\[([^\]]+)\]\(((?:https?:\/\/|www\.)[^\s\)]+)\)/gi, (match, linkText, url) => {
            let href = url.startsWith('www.') ? 'https://' + url : url;
            const ph = `___LINK_${linkPlaceholders.length}___`;
            linkPlaceholders.push(`<a href="${this.escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="markdown-link" style="color: #00D4FF; text-decoration: underline; font-weight: 500;">${this.escapeHtml(linkText)}</a>`);
            return ph;
        });

        // 2. Standalone Plain URLs: https://... or http://... or www....
        html = html.replace(/(^|[^"'>\/\w])((?:https?:\/\/|www\.)[^\s<]+)/gi, (match, prefix, url) => {
            let cleanUrl = url.replace(/[\.,\)\;\:]+$/, '');
            let trailing = url.slice(cleanUrl.length);
            let href = cleanUrl.startsWith('www.') ? 'https://' + cleanUrl : cleanUrl;
            return `${prefix}<a href="${this.escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="markdown-link" style="color: #00D4FF; text-decoration: underline; font-weight: 500;">${this.escapeHtml(cleanUrl)}</a>${trailing}`;
        });

        // Restore Explicit Markdown Links
        linkPlaceholders.forEach((ph, i) => {
            html = html.replace(`___LINK_${i}___`, ph);
        });

        // Horizontal Rules
        html = html.replace(/^---$/gim, '<hr class="markdown-hr">');

        // Blockquotes
        html = html.replace(/^>\s+(.*$)/gim, '<blockquote class="markdown-quote">$1</blockquote>');

        // Wrap Markdown Tables
        html = html.replace(/(<table[\s\S]*?<\/table>)/gim, '<div class="table-wrapper">$1</div>');

        // Bold & Italics
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

        // Headings H1, H2, H3
        html = html.replace(/^### (.*$)/gim, '<h3 class="markdown-h3" style="margin-top: 14px; margin-bottom: 6px; font-weight: 700;">$1</h3>');
        html = html.replace(/^## (.*$)/gim, '<h2 class="markdown-h2" style="margin-top: 16px; margin-bottom: 8px; font-weight: 700; color: #00D4FF;">$1</h2>');
        html = html.replace(/^# (.*$)/gim, '<h1 class="markdown-h1" style="margin-top: 18px; margin-bottom: 10px; font-weight: 700;">$1</h1>');

        // Lists: convert list items cleanly
        html = html.replace(/^\s*-\s+(.+)$/gim, '<li>$1</li>');
        html = html.replace(/(?:<li>[\s\S]*?<\/li>\s*)+/gim, (match) => {
            return `<ul class="markdown-list" style="margin: 8px 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px;">${match}</ul>`;
        });

        // Restore Inline Code Placeholders
        inlineCodePlaceholders.forEach((ph, i) => {
            html = html.replace(`___INLINE_CODE_${i}___`, ph);
        });

        // Restore Code Block Placeholders
        codePlaceholders.forEach((ph, i) => {
            html = html.replace(`___CODE_BLOCK_${i}___`, ph);
        });

        // Paragraphs
        const paragraphs = html.split(/\n\n+/);
        return paragraphs.map(p => {
            const trimmed = p.trim();
            if (!trimmed) return '';
            if (trimmed.startsWith('<h') || trimmed.startsWith('<ul') || trimmed.startsWith('<div') || trimmed.startsWith('<blockquote') || trimmed.startsWith('<hr')) return trimmed;
            return `<p class="markdown-p" style="margin-bottom: 10px; line-height: 1.6;">${trimmed.replace(/\n/g, '<br>')}</p>`;
        }).join('');
    }

    attachCodeCopyHandlers(element) {
        element.querySelectorAll(".code-copy-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const rawCode = decodeURIComponent(btn.getAttribute("data-code"));
                navigator.clipboard.writeText(rawCode).then(() => {
                    const span = btn.querySelector("span");
                    if (span) {
                        span.innerText = "Copied!";
                        setTimeout(() => { span.innerText = "Copy"; }, 2000);
                    }
                });
            });
        });
    }

    attachMessageActionHandlers(element, rawText) {
        const copyBtn = element.querySelector(".copy-msg-btn");
        if (copyBtn) {
            copyBtn.addEventListener("click", () => {
                navigator.clipboard.writeText(rawText).then(() => {
                    const span = copyBtn.querySelector("span");
                    if (span) {
                        span.innerText = "Copied!";
                        setTimeout(() => { span.innerText = "Copy"; }, 2000);
                    }
                });
            });
        }

        const regenBtn = element.querySelector(".regen-btn");
        if (regenBtn) {
            regenBtn.addEventListener("click", () => {
                const activeSession = window.historyManager ? window.historyManager.getActiveSession() : null;
                if (activeSession && activeSession.messages && activeSession.messages.length >= 2) {
                    const lastUserMsg = [...activeSession.messages].reverse().find(m => m.sender === "user");
                    if (lastUserMsg && lastUserMsg.text) {
                        this.handleSendMessage(lastUserMsg.text);
                    }
                }
            });
        }
    }

    escapeHtml(str) {
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
}

window.chatManager = new ChatManager();
