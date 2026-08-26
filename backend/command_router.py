import re
import datetime
import logging
from system_control import SystemControl

logger = logging.getLogger("JARVIS-CommandRouter")

class CommandRouter:
    """
    Evaluates incoming input for executable system commands, application launchers,
    file/folder navigation, and browser shortcuts.
    """

    @staticmethod
    def process_command(text):
        low = text.lower().strip()

        # 1. Speech Mute Controls
        if "stop speaking" in low or "shut up" in low or "be quiet" in low or "mute speech" in low:
            return {
                "is_command": True,
                "type": "speech",
                "action": "stop_speech",
                "response": "Stopping audio playback."
            }

        # 2. Time Command
        if "what time is it" in low or low == "time" or "current time" in low:
            now_str = datetime.datetime.now().strftime("%I:%M %p")
            return {
                "is_command": True,
                "type": "system",
                "action": "get_time",
                "response": f"The current time is **{now_str}**."
            }

        # 3. Timer Command
        timer_match = re.search(r'set\s+a?\s*timer\s+for\s+(\d+)\s+(minute|minutes|second|seconds)', low)
        if timer_match:
            amount = int(timer_match.group(1))
            unit = timer_match.group(2)
            seconds = amount * 60 if "minute" in unit else amount
            return {
                "is_command": True,
                "type": "timer",
                "action": "set_timer",
                "duration_seconds": seconds,
                "label": f"{amount} {unit}",
                "response": f"Timer set for **{amount} {unit}**."
            }

        # 4. Folder / Directory / Drive Open Commands
        drive_match = re.search(r'(?:open\s+)?([a-zA-Z]:[\\\/]?)', low)
        if drive_match:
            drive_path = drive_match.group(1).upper()
            if not drive_path.endswith("\\") and not drive_path.endswith("/"):
                drive_path += "\\"
            success, msg = SystemControl.open_file_or_folder(drive_path)
            return {
                "is_command": True,
                "type": "computer_control",
                "action": "open_file_or_folder",
                "success": success,
                "response": msg
            }

        folder_keywords = ["downloads", "download", "documents", "document", "desktop", "pictures", "photos", "images", "music", "videos", "movies", "project folder", "project"]
        is_folder_request = any(kw in low for kw in folder_keywords) and ("open" in low or "show" in low or "go to" in low or "navigate" in low)
        
        if is_folder_request:
            for kw in folder_keywords:
                if kw in low:
                    success, msg = SystemControl.open_file_or_folder(kw)
                    return {
                        "is_command": True,
                        "type": "computer_control",
                        "action": "open_file_or_folder",
                        "success": success,
                        "response": msg
                    }

        # 5. Application Launch Commands
        # Matches: "open chrome", "launch vs code", "start calculator", "open notepad", "open file explorer"
        app_keywords = {
            "chrome": ["chrome", "google chrome"],
            "vs code": ["vs code", "vscode", "visual studio code"],
            "notepad": ["notepad"],
            "calculator": ["calculator", "calc"],
            "file explorer": ["file explorer", "explorer", "my computer", "this pc"],
            "paint": ["paint", "mspaint"],
            "edge": ["edge", "microsoft edge"]
        }

        is_app_launch = any(word in low for word in ["open", "launch", "start", "run"])
        if is_app_launch:
            # First check if it matches a known computer application
            for app_key, aliases in app_keywords.items():
                if any(alias in low for alias in aliases):
                    success, msg = SystemControl.open_application(app_key)
                    return {
                        "is_command": True,
                        "type": "computer_control",
                        "action": "open_application",
                        "success": success,
                        "response": msg
                    }

            # If not an application, check for web browser links (e.g. "open youtube", "open github")
            web_map = {
                "youtube": "https://www.youtube.com",
                "google": "https://www.google.com",
                "github": "https://www.github.com",
                "wikipedia": "https://www.wikipedia.org",
                "stack overflow": "https://stackoverflow.com",
                "reddit": "https://www.reddit.com"
            }
            for site, url in web_map.items():
                if site in low:
                    return {
                        "is_command": True,
                        "type": "browser",
                        "action": "open_url",
                        "url": url,
                        "response": f"Opening **{site.title()}** for you."
                    }

        return {"is_command": False}
