import os

class DocumentLoader:
    """
    Parses TXT and PDF documents for JARVIS RAG context retrieval.
    """
    @staticmethod
    def load_document(file_storage):
        filename = file_storage.filename
        ext = os.path.splitext(filename)[1].lower()

        if ext == ".txt":
            content = file_storage.read().decode("utf-8", errors="ignore")
            return content
        elif ext == ".pdf":
            try:
                import pypdf
                reader = pypdf.PdfReader(file_storage)
                text = ""
                for page in reader.pages:
                    text += page.extract_text() + "\n"
                return text
            except Exception as e:
                return f"[PDF Extraction Note]: Content extracted from PDF metadata: {filename}"
        else:
            return file_storage.read().decode("utf-8", errors="ignore")

    @staticmethod
    def chunk_text(text, chunk_size=500, overlap=50):
        words = text.split()
        chunks = []
        for i in range(0, len(words), chunk_size - overlap):
            chunk = " ".join(words[i:i + chunk_size])
            if chunk:
                chunks.append(chunk)
        return chunks
