from .embeddings import Embeddings
from .document_loader import DocumentLoader

class Retriever:
    """
    RAG retriever to find top matching chunks for user prompts from uploaded documents.
    """
    def __init__(self):
        self.doc_chunks = {}

    def index_document(self, doc_id, full_text):
        chunks = DocumentLoader.chunk_text(full_text)
        self.doc_chunks[doc_id] = chunks

    def retrieve_context(self, doc_id, query, top_k=2):
        chunks = self.doc_chunks.get(doc_id, [])
        if not chunks:
            return ""
        
        scored = []
        for chunk in chunks:
            score = Embeddings.similarity(query, chunk)
            scored.append((score, chunk))
            
        scored.sort(key=lambda x: x[0], reverse=True)
        top_chunks = [item[1] for item in scored[:top_k] if item[0] > 0.05]
        return "\n---\n".join(top_chunks) if top_chunks else chunks[0][:600]
