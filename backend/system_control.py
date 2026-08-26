import os
import sys
import subprocess
import logging

logger = logging.getLogger("JARVIS-SystemControl")

class SystemControl:
    """
    JARVIS Safe Windows Computer Control Module.
    Supports ONLY 2 functions:
    1. open_application(app_name)
    2. open_file_or_folder(target_path)
    """

    ALLOWED_APPS = {
        "chrome": ["chrome.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"],
        "google chrome": ["chrome.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"],
        "notepad": ["notepad.exe"],
        "calculator": ["calc.exe"],
        "calc": ["calc.exe"],
        "vs code": ["code.cmd", "code.exe", os.path.expanduser(r"~\AppData\Local\Programs\Microsoft VS Code\Code.exe")],
        "vscode": ["code.cmd", "code.exe", os.path.expanduser(r"~\AppData\Local\Programs\Microsoft VS Code\Code.exe")],
        "code": ["code.cmd", "code.exe", os.path.expanduser(r"~\AppData\Local\Programs\Microsoft VS Code\Code.exe")],
        "file explorer": ["explorer.exe"],
        "explorer": ["explorer.exe"],
        "my computer": ["explorer.exe"],
        "this pc": ["explorer.exe"],
        "paint": ["mspaint.exe"],
        "mspaint": ["mspaint.exe"],
        "edge": ["msedge.exe"],
        "microsoft edge": ["msedge.exe"]
    }

    @classmethod
    def open_application(cls, app_name):
        """
        Launches an application from the explicit ALLOWED_APPS list on the local Windows PC.
        """
        clean_name = app_name.lower().strip()
        
        # Check permission allowlist
        if clean_name not in cls.ALLOWED_APPS:
            logger.warning(f"Application '{app_name}' not in permission allowlist.")
            return False, "I don't have permission to open that application yet."

        executables = cls.ALLOWED_APPS[clean_name]
        display_title = app_name.title()
        if "vs code" in clean_name or "vscode" in clean_name or clean_name == "code":
            display_title = "VS Code"

        for exe in executables:
            try:
                if sys.platform == "win32":
                    os.startfile(exe)
                    logger.info(f"Successfully launched application: {exe}")
                    return True, f"Opening {display_title}."
                else:
                    subprocess.Popen([exe])
                    return True, f"Opening {display_title}."
            except Exception as e:
                logger.debug(f"Could not start exe '{exe}': {e}")
                continue

        # Try fallback via Windows 'start' shell command
        try:
            if sys.platform == "win32":
                subprocess.Popen(f'start "" "{executables[0]}"', shell=True)
                return True, f"Opening {display_title}."
        except Exception as e:
            logger.error(f"Fallback launch failed for {app_name}: {e}")

        return False, f"I couldn't find {display_title} on this computer."

    @classmethod
    def open_file_or_folder(cls, target_name):
        """
        Opens a standard Windows user folder or project directory safely.
        Resolves standard home, OneDrive, and nested user directories.
        """
        user_home = os.path.expanduser("~")
        onedrive = os.path.join(user_home, "OneDrive")
        clean_target = target_name.lower().strip()

        # Dynamic folder candidate paths
        desktop_candidates = [
            os.path.join(onedrive, "Pictures", "Desktop"),
            os.path.join(onedrive, "Desktop"),
            os.path.join(user_home, "Desktop"),
            os.path.abspath(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".."))
        ]

        folder_candidates = {
            "desktop": desktop_candidates,
            "downloads": [os.path.join(user_home, "Downloads"), os.path.join(onedrive, "Downloads")],
            "download": [os.path.join(user_home, "Downloads"), os.path.join(onedrive, "Downloads")],
            "documents": [os.path.join(onedrive, "Documents"), os.path.join(user_home, "Documents")],
            "document": [os.path.join(onedrive, "Documents"), os.path.join(user_home, "Documents")],
            "pictures": [os.path.join(onedrive, "Pictures"), os.path.join(user_home, "Pictures")],
            "photos": [os.path.join(onedrive, "Pictures"), os.path.join(user_home, "Pictures")],
            "photos folder": [os.path.join(onedrive, "Pictures"), os.path.join(user_home, "Pictures")],
            "pictures folder": [os.path.join(onedrive, "Pictures"), os.path.join(user_home, "Pictures")],
            "images": [os.path.join(onedrive, "Pictures"), os.path.join(user_home, "Pictures")],
            "music": [os.path.join(user_home, "Music"), os.path.join(onedrive, "Music")],
            "videos": [os.path.join(user_home, "Videos"), os.path.join(onedrive, "Videos")],
            "movies": [os.path.join(user_home, "Videos"), os.path.join(onedrive, "Videos")],
            "project": [os.path.abspath(os.path.dirname(os.path.dirname(__file__)))],
            "project folder": [os.path.abspath(os.path.dirname(os.path.dirname(__file__)))],
            "jarvis": [os.path.abspath(os.path.dirname(os.path.dirname(__file__)))]
        }

        # Direct check for existing absolute path or drive letter
        if os.path.exists(target_name) or os.path.exists(clean_target):
            valid_path = target_name if os.path.exists(target_name) else clean_target
            try:
                if sys.platform == "win32":
                    os.startfile(valid_path)
                else:
                    subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", valid_path])
                return True, f"Opening your {valid_path} folder."
            except Exception as e:
                logger.error(f"Failed to open direct path {valid_path}: {e}")
                return False, f"Could not open {valid_path}."

        # Find matching valid path
        target_path = None
        display_name = clean_target.replace(" folder", "").replace("my ", "").title()

        for key, candidate_paths in folder_candidates.items():
            if key in clean_target:
                for candidate in candidate_paths:
                    if candidate and os.path.exists(candidate):
                        target_path = candidate
                        display_name = key.replace(" folder", "").title()
                        break
                if target_path:
                    break

        if not target_path:
            if os.path.isabs(clean_target) or os.path.exists(clean_target):
                target_path = clean_target
            else:
                for base in [user_home, onedrive, os.path.join(onedrive, "Pictures")]:
                    candidate = os.path.join(base, clean_target)
                    if os.path.exists(candidate):
                        target_path = candidate
                        break

        if target_path and os.path.exists(target_path):
            try:
                if sys.platform == "win32":
                    os.startfile(target_path)
                else:
                    subprocess.Popen(["xdg-open", target_path])
                logger.info(f"Opened folder/file: {target_path}")
                return True, f"Opening your {display_name} folder."
            except Exception as e:
                logger.error(f"Failed to open path '{target_path}': {e}")
                return False, "I couldn't open that file or folder."

        return False, "I couldn't find that file or folder."
