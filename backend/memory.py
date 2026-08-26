import time
import uuid

class MemoryManager:
    """
    Manages in-memory storage for active conversations, study sessions, and document contexts.
    """
    def __init__(self):
        self.sessions = {}
        self.documents = {}

    def get_or_create_session(self, session_id=None):
        if not session_id or session_id not in self.sessions:
            session_id = str(uuid.uuid4())
            self.sessions[session_id] = {
                "id": session_id,
                "title": "New Conversation",
                "created_at": time.time(),
                "updated_at": time.time(),
                "messages": []
            }
        return session_id, self.sessions[session_id]

    def add_message(self, session_id, sender, text):
        _, session = self.get_or_create_session(session_id)
        msg = {
            "id": str(uuid.uuid4()),
            "sender": sender,
            "text": text,
            "timestamp": time.time()
        }
        session["messages"].append(msg)
        session["updated_at"] = time.time()
        
        # Auto-title on first user message
        if sender == "user" and len(session["messages"]) <= 2:
            clean_title = text[:35] + ("..." if len(text) > 35 else "")
            session["title"] = clean_title.capitalize()

        return msg

    def store_document(self, doc_id, filename, text_content):
        self.documents[doc_id] = {
            "id": doc_id,
            "filename": filename,
            "content": text_content,
            "uploaded_at": time.time()
        }

    def get_document(self, doc_id):
        return self.documents.get(doc_id)
