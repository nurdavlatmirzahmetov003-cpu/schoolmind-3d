"""Global hotkey Ctrl+Alt+N (works while NOVA is in the background) via the Win32 RegisterHotKey API."""
from __future__ import annotations

import os
import threading

MOD_ALT, MOD_CONTROL, MOD_NOREPEAT = 0x0001, 0x0002, 0x4000
VK_N = 0x4E
WM_HOTKEY = 0x0312


def start_hotkey(callback):
    if os.name != "nt":
        return False

    def loop():
        import ctypes
        from ctypes import wintypes
        user32 = ctypes.windll.user32
        if not user32.RegisterHotKey(None, 1, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, VK_N):
            return  # already taken by another app
        msg = wintypes.MSG()
        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) != 0:
            if msg.message == WM_HOTKEY:
                try:
                    callback()
                except Exception:
                    pass

    threading.Thread(target=loop, daemon=True, name="nova-hotkey").start()
    return True
