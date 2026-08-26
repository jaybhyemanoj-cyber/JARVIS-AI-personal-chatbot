import os
import uuid
import json
import logging
from flask import Flask, request, jsonify, send_from_directory, Response, stream_with_context
from flask_cors import CORS

from ai_engine import AIEngine, AIEngineError
from command_router import CommandRouter
from memory import MemoryManager
from voice_service import VoiceService
from rag.document_loader import DocumentLoader
from rag.retriever import Retriever
from knowledge_manager import KnowledgeManager

app = Flask(__name__, static_folder="../frontend", static_url_path="")
CORS(app)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("JARVIS-Server")

# Core Service Instances
ai_engine = AIEngine()
memory = MemoryManager()
retriever = Retriever()
knowledge_mgr = KnowledgeManager()

@app.route("/api/health", methods=["GET"])
def health_check():
    ai_engine._init_providers()
    is_connected = bool(ai_engine.gemini_key or (ai_engine.openai_client and ai_engine.openai_key))
    return jsonify({
        "status": "online",
        "system": "JARVIS AI Assistant Core",
        "version": "2.5.0",
        "ai_provider": ai_engine.provider,
        "openai_connected": is_connected,
        "model": ai_engine.gemini_model if ai_engine.provider == "gemini" else ai_engine.openai_model
    })

@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.json or {}
    message = data.get("message", "").strip()
    session_id = data.get("session_id")
    active_doc_id = data.get("doc_id")
    savage_mode = bool(data.get("savage_mode", False))
    input_mode = data.get("input_mode", "text")
    client_history = data.get("history")
    user_id = data.get("user_id") or "default_user"

    if not message:
        return jsonify({
            "error": True,
            "error_type": "empty_input",
            "message": "Message body cannot be empty."
        }), 400

    session_id, session_data = memory.get_or_create_session(session_id)

    # Sync client conversation history if provided for robust context memory
    if client_history and isinstance(client_history, list):
        formatted_history = []
        for m in client_history:
            if isinstance(m, dict) and m.get("text"):
                sender = m.get("sender") or ("user" if m.get("role") == "user" else "jarvis")
                formatted_history.append({
                    "id": m.get("id", str(uuid.uuid4())),
                    "sender": sender,
                    "text": m.get("text", ""),
                    "timestamp": m.get("timestamp", 0)
                })
        session_data["messages"] = formatted_history

    do_stream = bool(data.get("stream", True)) or "text/event-stream" in request.headers.get("Accept", "")

    # 1. Check for system commands first (time, timer, browser links, stop speech, open app/folder)
    cmd_result = CommandRouter.process_command(message)
    if cmd_result.get("is_command"):
        memory.add_message(session_id, "user", message)
        bot_msg = memory.add_message(session_id, "jarvis", cmd_result["response"])

        if do_stream:
            def generate_cmd_sse():
                yield f"data: {json.dumps({'token': cmd_result['response']})}\n\n"
                done_payload = {
                    "done": True,
                    "session_id": session_id,
                    "message_id": bot_msg["id"],
                    "input_mode": input_mode,
                    "source_label": "🧠 JARVIS Data",
                    "command": cmd_result
                }
                yield f"data: {json.dumps(done_payload)}\n\n"
            return Response(stream_with_context(generate_cmd_sse()), mimetype="text/event-stream")

        return jsonify({
            "session_id": session_id,
            "response": cmd_result["response"],
            "command": cmd_result,
            "message_id": bot_msg["id"],
            "input_mode": input_mode,
            "source_label": "🧠 JARVIS Data"
        })

    # 2. Extract and store any long-term memory statements from user
    knowledge_mgr.extract_and_save_memory(user_id, message)

    # 3. Retrieve document context if active
    doc_context = ""
    if active_doc_id:
        doc_context = retriever.retrieve_context(active_doc_id, message)

    # 4. Evaluate Knowledge Priority & Routing (CSV -> Memory -> Docs -> Groq AI)
    history_snapshot = list(session_data["messages"])
    memory.add_message(session_id, "user", message)

    route_info = knowledge_mgr.evaluate_and_route(user_id, message, history_snapshot, doc_context)
    source_label = route_info["source_label"]
    do_stream = bool(data.get("stream", True)) or "text/event-stream" in request.headers.get("Accept", "")

    try:
        if do_stream:
            def generate_sse():
                full_response_acc = []
                try:
                    if not route_info["use_groq"] and route_info.get("direct_response"):
                        direct_ans = route_info["direct_response"]
                        full_response_acc.append(direct_ans)
                        yield f"data: {json.dumps({'token': direct_ans})}\n\n"
                    else:
                        full_context = doc_context
                        if route_info.get("jarvis_facts"):
                            full_context = f"[JARVIS KNOWLEDGE DATA]\n{route_info['jarvis_facts']}\n\n{doc_context}".strip()

                        token_gen = ai_engine.generate_response_stream(
                            user_message=message,
                            conversation_history=history_snapshot,
                            doc_context=full_context,
                            savage_mode=savage_mode
                        )
                        for token in token_gen:
                            full_response_acc.append(token)
                            yield f"data: {json.dumps({'token': token})}\n\n"

                    final_text = "".join(full_response_acc)
                    bot_msg = memory.add_message(session_id, "jarvis", final_text)
                    done_payload = {
                        "done": True,
                        "session_id": session_id,
                        "message_id": bot_msg["id"],
                        "input_mode": input_mode,
                        "source_label": source_label,
                        "full_response": final_text
                    }
                    yield f"data: {json.dumps(done_payload)}\n\n"
                except Exception as ex:
                    logger.error(f"Stream error: {ex}")
                    yield f"data: {json.dumps({'error': True, 'message': str(ex)})}\n\n"

            return Response(stream_with_context(generate_sse()), mimetype="text/event-stream")

        # Fallback non-streaming path
        if not route_info["use_groq"] and route_info.get("direct_response"):
            response_text = route_info["direct_response"]
            bot_msg = memory.add_message(session_id, "jarvis", response_text)
            return jsonify({
                "session_id": session_id,
                "response": response_text,
                "message_id": bot_msg["id"],
                "input_mode": input_mode,
                "source_label": source_label
            }), 200

        full_context = doc_context
        if route_info.get("jarvis_facts"):
            full_context = f"[JARVIS KNOWLEDGE DATA]\n{route_info['jarvis_facts']}\n\n{doc_context}".strip()

        response_text = ai_engine.generate_response(
            user_message=message,
            conversation_history=history_snapshot,
            doc_context=full_context,
            savage_mode=savage_mode
        )

        bot_msg = memory.add_message(session_id, "jarvis", response_text)

        return jsonify({
            "session_id": session_id,
            "response": response_text,
            "message_id": bot_msg["id"],
            "input_mode": input_mode,
            "source_label": source_label
        }), 200

    except AIEngineError as e:
        logger.warning(f"AIEngineError [{e.error_type}]: {e.message}")
        return jsonify({
            "error": True,
            "error_type": e.error_type,
            "message": e.message
        }), e.status_code
    except Exception as e:
        logger.error(f"Unhandled server error: {e}")
        return jsonify({
            "error": True,
            "error_type": "internal_error",
            "message": f"Server encountered an unexpected error: {str(e)}"
        }), 500

@app.route("/api/study", methods=["POST"])
def study_mode():
    data = request.json or {}
    subject = data.get("subject", "Computer Science")
    topic = data.get("topic", "Data Structures")
    difficulty = data.get("difficulty", "Intermediate")
    mode = data.get("mode", "explain")
    savage_mode = bool(data.get("savage_mode", False))

    prompt = f"Subject: {subject}, Topic: {topic}, Difficulty: {difficulty}."
    if mode == "mcq":
        prompt += " Generate 3 multiple choice questions with answers and explanations."
    elif mode == "notes":
        prompt += " Generate concise revision notes with bullet points and key takeaways."
    elif mode == "summary":
        prompt += " Provide an executive 3-paragraph summary of this topic."
    else:
        prompt += " Provide a comprehensive, highly clear explanation with key concepts and examples."

    try:
        response_text = ai_engine.generate_response(prompt, savage_mode=savage_mode)
        return jsonify({
            "subject": subject,
            "topic": topic,
            "difficulty": difficulty,
            "mode": mode,
            "content": response_text
        }), 200
    except AIEngineError as e:
        return jsonify({
            "error": True,
            "error_type": e.error_type,
            "message": e.message
        }), e.status_code

@app.route("/api/documents/upload", methods=["POST"])
def upload_document():
    if "file" not in request.files:
        return jsonify({"error": True, "message": "No file attached."}), 400
    
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": True, "message": "Selected file is empty."}), 400

    doc_id = str(uuid.uuid4())
    text_content = DocumentLoader.load_document(file)
    
    memory.store_document(doc_id, file.filename, text_content)
    retriever.index_document(doc_id, text_content)

    return jsonify({
        "doc_id": doc_id,
        "filename": file.filename,
        "size": len(text_content),
        "status": "indexed",
        "preview": text_content[:250] + "..." if len(text_content) > 250 else text_content
    })

@app.route("/api/settings", methods=["GET"])
def get_settings():
    return jsonify(VoiceService.get_config())

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))

# Serve static frontend files
@app.route("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/<path:path>")
def serve_static(path):
    full_path = os.path.join(FRONTEND_DIR, path)
    if os.path.exists(full_path):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, "index.html")

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    logger.info(f"Starting JARVIS AI Backend Server on port {port}...")
    app.run(host="0.0.0.0", port=port, debug=True)
