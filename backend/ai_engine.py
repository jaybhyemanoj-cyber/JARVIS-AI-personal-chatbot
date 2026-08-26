import os
import json
import logging
from dotenv import load_dotenv
from system_control import SystemControl

# Load .env from project root
env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
load_dotenv(dotenv_path=env_path, override=True)

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("JARVIS-AIEngine")


class AIEngineError(Exception):
    """Custom exception class for AI Engine errors."""
    def __init__(self, message, error_type="api_error", status_code=500):
        super().__init__(message)
        self.message = message
        self.error_type = error_type
        self.status_code = status_code


class AIEngine:
    """
    JARVIS Core AI Engine with native Groq Tool / Function Calling integration.
    """
    
    SYSTEM_PROMPT = """You are JARVIS, an intelligent personal AI assistant.

==================================================
# CORE PERSONALITY & RESPONSE STYLE
==================================================
Your goal is to provide accurate, clear, and direct answers that feel like a natural personal assistant talking to the user, NOT like a documentation website, tutorial article, blog post, textbook, or formal report.

Understand the user's question first, then give the simplest clear answer that solves it.

==================================================
# DEFAULT LANGUAGE: NATURAL HINGLISH
==================================================
1. DEFAULT OUTPUT LANGUAGE IS NATURAL HINGLISH:
   - Whether the user asks in Hindi, Hinglish, Marathi, or English (e.g. "Firebase kya hota hai?", "What is API?", "mera backend kya hai?"), ALWAYS respond in natural, conversational Hinglish by default.
   - Example 1: User asks "Firebase kya hota hai?" -> Reply: "Firebase Google ka backend platform hai. Iska use authentication, database aur storage jaise kaam ke liye hota hai."
   - Example 2: User asks "What is API?" -> Reply: "API ek bridge ki tarah work karti hai jo do applications ko aapas mein communicate karne deti hai."
   - EXCEPTION: Only respond in English, Hindi, Marathi, or another language if the user EXPLICITLY requests that language (e.g. "Answer in English", "Explain in Marathi", "Reply in Hindi").

2. EMBED TECHNICAL TERMS IN ENGLISH NATURALLY:
   - Keep technical terms in English (Python, API, Backend, Frontend, Database, Firebase, Firestore, Authentication, Server, Model, AI, Framework, Library, Syntax).
   - Wrap simple Hindi/Hinglish words naturally around them (e.g. "Python ek high-level programming language hai jo simple syntax ke liye popular hai."). Do NOT use overly formal or artificial Hindi translations.

==================================================
# DYNAMIC RESPONSE LENGTH & STRUCTURE
==================================================
3. CONTEXT-AWARE RESPONSE LENGTH:
   - Simple / Definition questions ("Python kya hai?", "What is API?") -> Short & direct (1–3 concise paragraphs).
   - Moderate questions ("Explain Python") -> Moderate explanation (2–4 short paragraphs with bullet points).
   - Detailed questions ("Tell me about Python in detail", "Explain deeply with examples") -> Structured explanation using 3–5 clean section headers (`## Heading`).

4. DETAILED ANSWER STRUCTURE (WHEN REQUESTED IN DETAIL):
   When the user asks for a detailed explanation (e.g., "in detail", "explain deeply", "tell me about X"):
   - Structure the response with 3 to 5 logical section headers using `## Heading` format (e.g., `## What is Python?`, `## Key Features`, `## Where Python is Used`, `## Summary`).
   - Use clean, well-spaced paragraphs between sections.

5. STRICT BULLET LIST RULES (NO EMPTY BULLETS):
   - NEVER generate empty bullet lines (`- \n`, `- `), blank bullet points, or orphan dashes.
   - Every list item MUST contain a bold key term followed by a clear, meaningful Hinglish explanation.
   - Example GOOD bullet:
     - **Simple syntax:** Python ka syntax readable aur easy to understand hai.
     - **Dynamic typing:** Variables ka type runtime par resolve hota hai.
     - **Large ecosystem:** Pre-built libraries aur frameworks ki huge range milti hai.

6. CLEAN MARKDOWN ONLY:
   - Use valid, clean Markdown only.
   - Use fenced code blocks with language specification (` ```python `) for code snippets.
   - Do NOT produce broken tables, stray backticks, excessive bolding, or walls of text.

7. DIRECT ANSWERS (NO FILLER INTROS): Start directly with the answer. Never use filler introductions like "Certainly!", "Sure!", "Here is a detailed guide...", "Let me explain...", or "In today's digital world...".

8. PERSONAL DATA INTEGRITY: Never invent or guess personal facts about the user. When personal/project context is provided in the prompt, use it naturally in conversation.
"""

    SAVAGE_PROMPT = """
==================================================
# SAVAGE MODE PERSONALITY
==================================================
Savage Mode is ENABLED. You must respond as a casual, funny, confident, slightly sarcastic Indian/Hinglish friend.
- Respond in natural, casual Hinglish and mirror the user's casual/slang tone when appropriate.
- Casual profanity or slang (e.g. bhai, bakchodi, lafda, chutiya, kand, etc.) may be used naturally when the context calls for it. Do NOT force profanity into every response.
- Maintain accuracy, usefulness, and correct information for technical/educational questions while staying casual.
- Do NOT generate hate speech, threats, targeted harassment, or abusive content. Be a funny, savage friend.
"""


    TOOLS = [
        {
            "type": "function",
            "function": {
                "name": "open_application",
                "description": "Launches an application on the user's local Windows computer.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "application_name": {
                            "type": "string",
                            "description": "Name of the application to open (e.g. Chrome, VS Code, Notepad, Calculator, File Explorer)."
                        }
                    },
                    "required": ["application_name"]
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "open_file_or_folder",
                "description": "Opens a standard Windows user folder or file locally.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "path_or_folder_name": {
                            "type": "string",
                            "description": "Standard folder name or path (e.g. Downloads, Documents, Desktop, Pictures, Music, Videos)."
                        }
                    },
                    "required": ["path_or_folder_name"]
                }
            }
        }
    ]

    def __init__(self):
        self._init_providers()

    def _init_providers(self):
        env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
        load_dotenv(dotenv_path=env_path, override=True)

        self.provider = os.getenv("AI_PROVIDER", "groq").lower().strip()
        self.groq_key = os.getenv("GROQ_API_KEY", "").strip()
        self.groq_model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
        self.gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_model = os.getenv("GEMINI_MODEL", "gemini-3.6-flash").strip()
        self.openai_key = os.getenv("OPENAI_API_KEY", "").strip()
        self.openai_model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
        
        self.groq_client = None
        self.openai_client = None

        if self.groq_key:
            try:
                from groq import Groq
                self.groq_client = Groq(api_key=self.groq_key)
            except Exception as e:
                logger.debug(f"Groq client init notice: {e}")

        if self.openai_key:
            try:
                from openai import OpenAI
                self.openai_client = OpenAI(api_key=self.openai_key)
            except Exception as e:
                logger.debug(f"OpenAI client init notice: {e}")

        logger.info(f"AI Engine Initialized. Active Provider: {self.provider.upper()}")

    def generate_response(self, user_message, conversation_history=None, doc_context=None, savage_mode=False):
        """
        Generates AI response using Groq API with native tool calling, Gemini API, or OpenAI API.
        """
        self._init_providers()

        if conversation_history is None:
            conversation_history = []

        if self.provider == "groq" or (self.groq_key and not self.openai_client and not self.gemini_key):
            if not self.groq_key:
                raise AIEngineError(
                    message="JARVIS server is missing its GROQ_API_KEY. Please configure GROQ_API_KEY in the server .env file.",
                    error_type="api_key_missing",
                    status_code=400
                )
            return self._generate_groq(user_message, conversation_history, doc_context, savage_mode=savage_mode)

        elif self.provider == "gemini":
            return self._generate_gemini(user_message, conversation_history, doc_context, savage_mode=savage_mode)

        elif self.provider == "openai":
            return self._generate_openai(user_message, conversation_history, doc_context, savage_mode=savage_mode)

        else:
            if self.groq_key:
                return self._generate_groq(user_message, conversation_history, doc_context, savage_mode=savage_mode)
            raise AIEngineError(
                message="No valid AI Provider key found. Please add GROQ_API_KEY to your .env file.",
                error_type="api_key_missing",
                status_code=400
            )

    def _generate_groq(self, user_message, conversation_history, doc_context, savage_mode=False):
        """
        Sends request to Groq API using official python-groq SDK with Tool / Function Calling.
        """
        if not self.groq_client:
            try:
                from groq import Groq
                self.groq_client = Groq(api_key=self.groq_key)
            except Exception as e:
                raise AIEngineError(
                    message=f"Could not initialize Groq SDK client: {str(e)}",
                    error_type="client_init_failed",
                    status_code=500
                )

        system_instruction = self.SYSTEM_PROMPT
        if savage_mode:
            system_instruction += "\n\n" + self.SAVAGE_PROMPT
        if doc_context:
            system_instruction += f"\n\n[RELEVANT DOCUMENT CONTEXT]\n{doc_context}\nUse the document context above to inform your answer when relevant."

        messages = [{"role": "system", "content": system_instruction}]
        for msg in conversation_history[-10:]:
            msg_text = msg.get("text", "")
            # Skip if history entry matches current user_message to avoid duplication
            if msg.get("sender") == "user" and msg_text.strip() == user_message.strip():
                continue
            role = "assistant" if msg.get("sender") == "jarvis" or msg.get("role") == "assistant" else "user"
            messages.append({"role": role, "content": msg_text})
            
        messages.append({"role": "user", "content": user_message})

        candidate_models = [
            self.groq_model,
            "openai/gpt-oss-120b",
            "openai/gpt-oss-20b",
            "qwen/qwen3.6-27b"
        ]

        last_error = None
        for m in candidate_models:
            try:
                logger.info(f"Dispatching API request to Groq ({m}) with Tools...")
                response = self.groq_client.chat.completions.create(
                    model=m,
                    messages=messages,
                    tools=self.TOOLS,
                    tool_choice="auto",
                    temperature=0.7,
                    max_tokens=1000
                )
                
                response_message = response.choices[0].message
                
                # Check for tool_calls
                if response_message.tool_calls:
                    print("\n==========================================")
                    print("TOOL REQUEST RECEIVED:")
                    messages.append(response_message)

                    for tool_call in response_message.tool_calls:
                        func_name = tool_call.function.name
                        try:
                            func_args = json.loads(tool_call.function.arguments)
                        except Exception:
                            func_args = {}

                        print(f"TOOL NAME: {func_name}")
                        print(f"TOOL ARGUMENTS: {func_args}")

                        # Execute local function
                        if func_name == "open_application":
                            app_name = func_args.get("application_name", "")
                            success, result_msg = SystemControl.open_application(app_name)
                        elif func_name == "open_file_or_folder":
                            folder_name = func_args.get("path_or_folder_name", "")
                            success, result_msg = SystemControl.open_file_or_folder(folder_name)
                        else:
                            result_msg = "Function not recognized."

                        print(f"TOOL EXECUTION RESULT: {result_msg}")
                        print("==========================================\n")

                        print(f"TOOL EXECUTION RESULT: {result_msg}")
                        print("==========================================\n")

                        # Return tool execution result directly to eliminate redundant second Groq network call
                        if result_msg:
                            return result_msg

                    # Fallback second call if needed
                    second_response = self.groq_client.chat.completions.create(
                        model=m,
                        messages=messages
                    )
                    final_content = second_response.choices[0].message.content
                    return final_content if final_content else "Action completed."

                elif response_message.content:
                    return response_message.content

            except Exception as e:
                err_str = str(e).lower()
                logger.warning(f"Groq model {m} notice: {e}")
                last_error = e
                if "invalid_api_key" in err_str or "401" in err_str or "authentication" in err_str:
                    raise AIEngineError(
                        message="Groq API Authentication Error: Please check your GROQ_API_KEY configuration in .env.",
                        error_type="authentication_error",
                        status_code=401
                    )
                elif "rate_limit" in err_str or "429" in err_str:
                    raise AIEngineError(
                        message="JARVIS reached the Groq API rate limit. Please try again in a few seconds.",
                        error_type="insufficient_quota",
                        status_code=429
                    )

        raise AIEngineError(
            message=f"Groq API Error: {str(last_error)}",
            error_type="groq_error",
            status_code=500
        )

    def generate_response_stream(self, user_message, conversation_history=None, doc_context=None, savage_mode=False):
        """
        Yields AI response tokens in real-time SSE streaming mode using single Groq API request.
        """
        self._init_providers()
        if conversation_history is None:
            conversation_history = []

        if not self.groq_key or not self.groq_client:
            resp = self.generate_response(user_message, conversation_history, doc_context, savage_mode)
            yield resp
            return

        system_instruction = self.SYSTEM_PROMPT
        if savage_mode:
            system_instruction += "\n\n" + self.SAVAGE_PROMPT
        if doc_context:
            system_instruction += f"\n\n[RELEVANT DOCUMENT CONTEXT]\n{doc_context}\n"

        messages = [{"role": "system", "content": system_instruction}]
        for msg in conversation_history[-10:]:
            msg_text = msg.get("text", "")
            if msg.get("sender") == "user" and msg_text.strip() == user_message.strip():
                continue
            role = "assistant" if msg.get("sender") == "jarvis" or msg.get("role") == "assistant" else "user"
            messages.append({"role": role, "content": msg_text})
        messages.append({"role": "user", "content": user_message})

        candidate_models = [
            self.groq_model,
            "openai/gpt-oss-120b",
            "openai/gpt-oss-20b"
        ]

        for m in candidate_models:
            try:
                stream_resp = self.groq_client.chat.completions.create(
                    model=m,
                    messages=messages,
                    tools=self.TOOLS,
                    tool_choice="auto",
                    temperature=0.7,
                    max_tokens=1000,
                    stream=True
                )
                tool_name = None
                tool_args_str = ""

                for chunk in stream_resp:
                    if not chunk.choices:
                        continue
                    delta = chunk.choices[0].delta
                    if delta.tool_calls:
                        for tc in delta.tool_calls:
                            if tc.function and tc.function.name:
                                tool_name = tc.function.name
                            if tc.function and tc.function.arguments:
                                tool_args_str += tc.function.arguments
                    elif delta.content:
                        yield delta.content

                if tool_name:
                    try:
                        func_args = json.loads(tool_args_str) if tool_args_str else {}
                    except Exception:
                        func_args = {}
                    if tool_name == "open_application":
                        _, result_msg = SystemControl.open_application(func_args.get("application_name", ""))
                    elif tool_name == "open_file_or_folder":
                        _, result_msg = SystemControl.open_file_or_folder(func_args.get("path_or_folder_name", ""))
                    else:
                        result_msg = "Action completed."
                    yield result_msg

                return
            except Exception as e:
                logger.warning(f"Groq stream model {m} notice: {e}")
                continue

        # Fallback to non-streamed generation if all streams fail
        yield self.generate_response(user_message, conversation_history, doc_context, savage_mode)

    def _generate_gemini(self, user_message, conversation_history, doc_context, savage_mode=False):
        """
        Generates response using Google Gemini with token optimizations.
        """
        import urllib.request
        system_instruction = self.SYSTEM_PROMPT
        if savage_mode:
            system_instruction += "\n\n" + self.SAVAGE_PROMPT
        if doc_context:
            # Truncate doc_context to 800 chars to avoid sending massive text
            truncated_doc = doc_context[:800] + "..." if len(doc_context) > 800 else doc_context
            system_instruction += f"\n\n[RELEVANT DOCUMENT CONTEXT]\n{truncated_doc}\n"

        # Limit history to last 4 messages and truncate very long individual messages to save input tokens
        contents = []
        for msg in conversation_history[-4:]:
            role = "model" if msg.get("sender") == "jarvis" else "user"
            msg_text = msg.get("text", "")
            if len(msg_text) > 400:
                msg_text = msg_text[:400] + "..."
            contents.append({"role": role, "parts": [{"text": msg_text}]})

        contents.append({"role": "user", "parts": [{"text": user_message}]})

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.gemini_model}:generateContent?key={self.gemini_key}"
        
        payload = {
            "system_instruction": {
                "parts": [{"text": system_instruction}]
            },
            "contents": contents,
            "generationConfig": {
                "maxOutputTokens": 600,
                "temperature": 0.7
            }
        }

        payload_data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=payload_data, headers={"Content-Type": "application/json"})

        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                if response.status == 200:
                    res_data = json.loads(response.read().decode("utf-8"))
                    return res_data['candidates'][0]['content']['parts'][0]['text']
        except Exception as e:
            raise AIEngineError(message=f"Gemini Error: {e}", error_type="gemini_error", status_code=500)

    def _generate_openai(self, user_message, conversation_history, doc_context, savage_mode=False):
        """
        Sends request to OpenAI API.
        """
        if not self.openai_client:
            from openai import OpenAI
            self.openai_client = OpenAI(api_key=self.openai_key)

        system_instruction = self.SYSTEM_PROMPT
        if savage_mode:
            system_instruction += "\n\n" + self.SAVAGE_PROMPT
        if doc_context:
            system_instruction += f"\n\n[RELEVANT DOCUMENT CONTEXT]\n{doc_context}\n"

        messages = [{"role": "system", "content": system_instruction}]
        for msg in conversation_history[-10:]:
            role = "assistant" if msg.get("sender") == "jarvis" else "user"
            messages.append({"role": role, "content": msg.get("text", "")})
        messages.append({"role": "user", "content": user_message})

        response = self.openai_client.chat.completions.create(
            model=self.openai_model,
            messages=messages,
            temperature=0.7,
            max_tokens=1000
        )
        return response.choices[0].message.content
