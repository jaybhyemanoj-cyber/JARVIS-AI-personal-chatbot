class VoiceService:
    """
    Voice configuration & parameters service.
    """
    DEFAULT_VOICE_CONFIG = {
        "engine": "BrowserSpeechEngine",
        "voice_name": "JARVIS Male",
        "speed": 1.0,
        "pitch": 1.0,
        "volume": 1.0,
        "auto_speak": True,
        "continuous_mode": False,
        "wake_word_enabled": True
    }

    @classmethod
    def get_config(cls):
        return cls.DEFAULT_VOICE_CONFIG
