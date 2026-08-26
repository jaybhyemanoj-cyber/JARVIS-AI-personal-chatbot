import os
import csv
import json
import re
import time
import logging

logger = logging.getLogger("JARVIS-KnowledgeManager")

class KnowledgeManager:
    """
    Manages CSV Initial Knowledge, Self-Learning Long-Term Memory, and Knowledge Routing.
    """
    def __init__(self, csv_filename="Manoj_Full_Data.csv"):
        self.base_dir = os.path.dirname(os.path.abspath(__file__))
        self.csv_path = os.path.join(self.base_dir, csv_filename)
        self.csv_records = []
        self.user_memories = {}  # { user_id: [ { key, value, category, timestamp } ] }
        self.memory_file = os.path.join(self.base_dir, "user_memories.json")

        self._load_csv_knowledge()
        self._load_persistent_memories()

    def _load_csv_knowledge(self):
        if not os.path.exists(self.csv_path):
            logger.warning(f"CSV Knowledge file not found at {self.csv_path}")
            return

        try:
            with open(self.csv_path, mode="r", encoding="utf-8") as f:
                reader = csv.reader(f)
                header = None
                for row in reader:
                    if not row or not any(row):
                        continue
                    if row[0].startswith("---") or "PERSONAL INFORMATION" in row[0] or "TIMETABLE" in row[0]:
                        continue
                    if row[0].strip().lower() == "type":
                        header = [c.strip().lower() for c in row]
                        continue
                    
                    if len(row) >= 4:
                        rec_type = row[0].strip()
                        category = row[1].strip()
                        field = row[2].strip()
                        details = row[3].strip()
                        time_slot = row[4].strip() if len(row) > 4 else ""
                        room = row[5].strip() if len(row) > 5 else ""

                        if field or details:
                            self.csv_records.append({
                                "type": rec_type,
                                "category": category,
                                "field": field,
                                "details": details,
                                "time_slot": time_slot,
                                "room": room
                            })
            logger.info(f"Loaded {len(self.csv_records)} CSV knowledge records successfully.")
        except Exception as e:
            logger.error(f"Error loading CSV knowledge file: {e}")

    def _load_persistent_memories(self):
        if os.path.exists(self.memory_file):
            try:
                with open(self.memory_file, "r", encoding="utf-8") as f:
                    self.user_memories = json.load(f)
                logger.info(f"Loaded persistent memories for {len(self.user_memories)} users.")
            except Exception as e:
                logger.error(f"Error reading persistent memory file: {e}")

    def _save_persistent_memories(self):
        try:
            with open(self.memory_file, "w", encoding="utf-8") as f:
                json.dump(self.user_memories, f, indent=2, ensure_ascii=False)
        except Exception as e:
            logger.error(f"Error saving persistent memory file: {e}")

    # ==================================================
    # SELF-LEARNING LONG-TERM MEMORY
    # ==================================================

    def extract_and_save_memory(self, user_id, message):
        """
        Detects statements of long-term facts/preferences and updates user memory.
        Ignores trivial greetings, general questions, and temporary chat.
        """
        if not message or not user_id:
            return None

        clean = message.strip()
        lower = clean.lower()

        # Filter out trivial/common questions or greetings
        if re.match(r'^(hi|hello|hey|greetings|howdy|good morning|good evening|good night|thanks|thank you|ok|okay|bye|cool|super)\b', lower):
            return None

        if lower.startswith("what is") or lower.startswith("who is") or lower.startswith("explain") or lower.startswith("how to") or lower.startswith("tell me about"):
            if not ("my " in lower or "remember" in lower or "i changed" in lower or "i use" in lower):
                return None

        # Pattern 1: Explicit "remember that..." or "remember ..."
        rem_match = re.search(r'remember\s+(?:that\s+)?(.+)', clean, re.IGNORECASE)
        
        # Pattern 2: "I changed my [key] to [value]" or "my [key] is changed to [value]"
        change_match = re.search(r'(?:i|we)\s+changed\s+(?:my\s+|our\s+)?(.+?)\s+to\s+(.+)', clean, re.IGNORECASE)

        # Pattern 3: "My [key] is/uses/has [value]" or "I am using [value] for [key]"
        my_match = re.search(r'my\s+(.+?)\s+(?:is|uses|has|uses)\s+(.+)', clean, re.IGNORECASE)
        using_match = re.search(r'(?:i|we)\s+(?:am|are)?\s*using\s+(.+?)\s+(?:for|as)\s+(?:my\s+|our\s+)?(.+)', clean, re.IGNORECASE)

        key, value = None, None

        if change_match:
            key = change_match.group(1).strip().lower()
            value = change_match.group(2).strip()
        elif rem_match:
            statement = rem_match.group(1).strip()
            # Check if statement contains IS/USES/TO
            sub_change = re.search(r'(.+?)\s+(?:is|uses|to|uses)\s+(.+)', statement, re.IGNORECASE)
            if sub_change:
                key = sub_change.group(1).strip().lower()
                value = sub_change.group(2).strip()
            else:
                key = statement.lower()
                value = statement
        elif my_match:
            key = my_match.group(1).strip().lower()
            value = my_match.group(2).strip()
        elif using_match:
            key = using_match.group(2).strip().lower()
            value = using_match.group(1).strip()

        if key and value:
            # Clean key
            key = re.sub(r'^(my|the|our|current)\s+', '', key).strip()
            if len(key) < 2 or len(value) < 2:
                return None

            memories = self.user_memories.get(user_id, [])
            
            # Check if updating an existing key (e.g. backend from Flask to FastAPI)
            updated = False
            for mem in memories:
                if mem["key"] == key or key in mem["key"] or mem["key"] in key:
                    mem["value"] = value
                    mem["updated_at"] = time.time()
                    updated = True
                    logger.info(f"Updated memory for user {user_id}: {key} -> {value}")
                    break

            if not updated:
                memories.append({
                    "id": f"mem_{int(time.time()*1000)}",
                    "key": key,
                    "value": value,
                    "created_at": time.time(),
                    "updated_at": time.time()
                })
                logger.info(f"Saved new memory for user {user_id}: {key} = {value}")

            self.user_memories[user_id] = memories
            self._save_persistent_memories()
            return {"key": key, "value": value}

        return None

    def get_user_memories(self, user_id):
        return self.user_memories.get(user_id, [])

    # ==================================================
    # KNOWLEDGE SEARCH & ROUTING
    # ==================================================

    def search_csv(self, query):
        """
        Searches Manoj_Full_Data.csv records for matching query concepts.
        """
        query_lower = query.lower()
        tokens = [t for t in re.split(r'\W+', query_lower) if len(t) > 2 and t not in ["what", "who", "where", "when", "how", "is", "are", "the", "my", "your", "for", "with", "and", "does", "did", "can"]]
        
        if not tokens:
            return []

        matches = []
        for rec in self.csv_records:
            full_text = f"{rec['type']} {rec['category']} {rec['field']} {rec['details']} {rec['time_slot']} {rec['room']}".lower()
            score = 0
            for t in tokens:
                if t in full_text:
                    score += 1
                    # Give extra weight to field matches
                    if t in rec['field'].lower() or t in rec['category'].lower():
                        score += 1.5

            if score > 0:
                matches.append((score, rec))

        # Sort by relevance score
        matches.sort(key=lambda x: x[0], reverse=True)
        return [m[1] for m in matches[:6]]

    def search_user_memories(self, user_id, query):
        """
        Searches saved user memories for matching query concepts.
        """
        memories = self.user_memories.get(user_id, [])
        if not memories:
            return []

        query_lower = query.lower()
        tokens = [t for t in re.split(r'\W+', query_lower) if len(t) > 2 and t not in ["what", "who", "where", "is", "are", "the", "my", "your", "does"]]

        matched = []
        for mem in memories:
            k = mem["key"].lower()
            v = mem["value"].lower()
            if any(t in k or t in v for t in tokens) or "remember" in query_lower or "memory" in query_lower:
                matched.append(mem)

        return matched

    def evaluate_and_route(self, user_id, message, conversation_history=None, doc_context=None):
        """
        Evaluates query and returns (response_text, source_label, jarvis_facts_context).
        Source Labels:
        - "🧠 JARVIS Data" (Direct answer strictly from CSV/Memory)
        - "🧠 JARVIS Data + ✨ AI" (Personal/Project facts + AI explanation)
        - "✨ AI Answer" (No JARVIS facts, full AI fallback)
        """
        if conversation_history is None:
            conversation_history = []

        query = message.strip()
        query_lower = query.lower()

        # 1. Search User Memory & CSV
        user_mems = self.search_user_memories(user_id, query)
        csv_matches = self.search_csv(query)

        # Build combined facts string
        facts = []
        if user_mems:
            for m in user_mems:
                facts.append(f"User Saved Memory -> {m['key'].capitalize()}: {m['value']}")

        if csv_matches:
            for c in csv_matches:
                row_str = f"JARVIS Knowledge -> {c['category']} ({c['field']}): {c['details']}"
                if c.get('time_slot'):
                    row_str += f" | Time: {c['time_slot']}"
                if c.get('room'):
                    row_str += f" | Room: {c['room']}"
                facts.append(row_str)

        combined_facts_str = "\n".join(facts)

        # 2. Check if query is explicitly personal/project-related vs general technical/code inquiry
        is_personal_query = any(w in query_lower for w in [
            "my ", "mine", "manoj", "jarvis", "who am i", "what is my", "which backend", "which framework",
            "what app", "what project", "what college", "what degree", "my name", "my class", "my timetable", "remember"
        ]) or bool(user_mems)

        is_code_or_general_explanation = any(w in query_lower for w in [
            "how to", "how can", "how do", "code", "script", "function", "program", "write", "explain", "why ", "compare", "tutorial"
        ])

        # 3. Decision Tree
        if user_mems and not is_code_or_general_explanation:
            direct_answer = self._format_direct_answer(query, user_mems, csv_matches)
            return {
                "direct_response": direct_answer,
                "source_label": "🧠 JARVIS Data",
                "jarvis_facts": combined_facts_str,
                "use_groq": False
            }

        elif csv_matches and is_personal_query and not is_code_or_general_explanation:
            direct_answer = self._format_direct_answer(query, user_mems, csv_matches)
            return {
                "direct_response": direct_answer,
                "source_label": "🧠 JARVIS Data",
                "jarvis_facts": combined_facts_str,
                "use_groq": False
            }

        elif facts and (is_personal_query or is_code_or_general_explanation):
            return {
                "direct_response": None,
                "source_label": "🧠 JARVIS Data + ✨ AI",
                "jarvis_facts": combined_facts_str,
                "use_groq": True
            }

        else:
            # Case C: General Knowledge Query -> Full Groq AI fallback
            return {
                "direct_response": None,
                "source_label": "✨ AI Answer",
                "jarvis_facts": "",
                "use_groq": True
            }

    def _format_direct_answer(self, query, user_mems, csv_matches):
        """
        Formats a clean, natural conversational response from JARVIS Data alone.
        """
        lines = []

        if user_mems:
            for m in user_mems:
                lines.append(f"**{m['key'].title()}**: {m['value']}")

        if csv_matches:
            for c in csv_matches:
                if c.get("time_slot"):
                    lines.append(f"**{c['category']} - {c['field']}**: {c['details']} (Time: {c['time_slot']}, Room: {c['room']})")
                else:
                    lines.append(f"**{c['category']} - {c['field']}**: {c['details']}")

        return "\n".join(lines).strip()
