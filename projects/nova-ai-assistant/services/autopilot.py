"""App Autopilot: find an app window, bring it to the front, type text or press keys in it, and do exact math.

Typing uses SendInput with KEYEVENTF_UNICODE, so any language (English, Russian, Kazakh) and symbols work in
any app (Calculator, Notepad, Word, VS Code, a browser field)."""
from __future__ import annotations

import ast
import ctypes
import math
import operator
import os
import re
import time
from ctypes import wintypes

WIN = os.name == "nt"
if WIN:
    user32 = ctypes.WinDLL("user32", use_last_error=True)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

# Known apps: words in the request -> words in the window title / process name
WINDOW_HINTS = {
    "calculator": (["calculator", "калькулятор"], ["calculatorapp", "calc"]),
    "notepad": (["notepad", "блокнот"], ["notepad"]),
    "visual studio code": (["visual studio code"], ["code"]),
    "word": (["word"], ["winword"]),
    "excel": (["excel"], ["excel"]),
    "chrome": (["google chrome"], ["chrome"]),
    "edge": (["edge"], ["msedge"]),
    "paint": (["paint"], ["mspaint"]),
}
ALIASES = {"калькулятор": "calculator", "calc": "calculator", "блокнот": "notepad", "vs code": "visual studio code",
           "vscode": "visual studio code", "code": "visual studio code", "ворд": "word", "эксель": "excel",
           "хром": "chrome", "google chrome": "chrome", "microsoft edge": "edge"}

VK = {"enter": 0x0D, "return": 0x0D, "tab": 0x09, "esc": 0x1B, "escape": 0x1B, "space": 0x20, "backspace": 0x08,
      "delete": 0x2E, "del": 0x2E, "home": 0x24, "end": 0x23, "pageup": 0x21, "pagedown": 0x22, "up": 0x26,
      "down": 0x28, "left": 0x25, "right": 0x27, "ctrl": 0x11, "control": 0x11, "shift": 0x10, "alt": 0x12,
      "win": 0x5B, "f1": 0x70, "f2": 0x71, "f3": 0x72, "f4": 0x73, "f5": 0x74, "f6": 0x75, "f7": 0x76,
      "f8": 0x77, "f9": 0x78, "f10": 0x79, "f11": 0x7A, "f12": 0x7B}
BLOCKED_COMBOS = {"ctrl+alt+delete", "ctrl+alt+del", "alt+f4+win"}

# ---------------- SendInput structures ----------------
if WIN:
    ULONG_PTR = ctypes.c_size_t

    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                    ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                    ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

    class _U(ctypes.Union):
        _fields_ = [("ki", KEYBDINPUT), ("mi", MOUSEINPUT)]

    class INPUT(ctypes.Structure):
        _anonymous_ = ("u",)
        _fields_ = [("type", wintypes.DWORD), ("u", _U)]

    KEYUP, UNICODE = 0x0002, 0x0004


def _send(inputs):
    arr = (INPUT * len(inputs))(*inputs)
    user32.SendInput(len(inputs), arr, ctypes.sizeof(INPUT))


def _key(vk, up=False):
    return INPUT(type=1, ki=KEYBDINPUT(wVk=vk, wScan=0, dwFlags=KEYUP if up else 0, time=0, dwExtraInfo=0))


def _char(ch, up=False):
    return INPUT(type=1, ki=KEYBDINPUT(wVk=0, wScan=ord(ch), dwFlags=UNICODE | (KEYUP if up else 0), time=0,
                                       dwExtraInfo=0))


# ---------------- windows ----------------
def _windows():
    """Visible top-level windows: [(hwnd, title, process_name)]."""
    import psutil
    out = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _):
        if user32.IsWindowVisible(hwnd):
            n = user32.GetWindowTextLengthW(hwnd)
            if n:
                buf = ctypes.create_unicode_buffer(n + 1)
                user32.GetWindowTextW(hwnd, buf, n + 1)
                pid = wintypes.DWORD()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                try:
                    pname = psutil.Process(pid.value).name().lower().removesuffix(".exe")
                except Exception:
                    pname = ""
                out.append((hwnd, buf.value, pname))
        return True

    user32.EnumWindows(cb, 0)
    return out


def _uwp_owner(hwnd):
    """Calculator and other Store apps live inside ApplicationFrameHost: look at the child window's process."""
    import psutil
    found = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(child, _):
        pid = wintypes.DWORD()
        user32.GetWindowThreadProcessId(child, ctypes.byref(pid))
        try:
            found.append(psutil.Process(pid.value).name().lower().removesuffix(".exe"))
        except Exception:
            pass
        return True

    user32.EnumChildWindows(hwnd, cb, 0)
    return found


def find_window(app: str | None):
    if not app:
        return user32.GetForegroundWindow(), ""
    key = app.strip().lower()
    key = ALIASES.get(key, key)
    titles, procs = WINDOW_HINTS.get(key, ([key], [key.replace(" ", "")]))
    best = None
    for hwnd, title, pname in _windows():
        low = title.lower()
        if "nova" == low.strip():
            continue
        owners = [pname] + (_uwp_owner(hwnd) if pname == "applicationframehost" else [])
        if any(p in owners for p in procs) or any(t in low for t in titles):
            best = (hwnd, title)
            break
    return best if best else (None, "")


def focus(hwnd) -> bool:
    if not hwnd:
        return False
    if user32.IsIconic(hwnd):
        user32.ShowWindow(hwnd, 9)  # SW_RESTORE
    fg = user32.GetForegroundWindow()
    cur = kernel32.GetCurrentThreadId()
    fg_thread = user32.GetWindowThreadProcessId(fg, None)
    user32.AttachThreadInput(fg_thread, cur, True)
    _send([_key(0x12), _key(0x12, True)])  # an Alt tap lets us take the foreground
    user32.BringWindowToTop(hwnd)
    ok = bool(user32.SetForegroundWindow(hwnd))
    user32.AttachThreadInput(fg_thread, cur, False)
    time.sleep(0.25)
    return ok or user32.GetForegroundWindow() == hwnd


def wait_and_focus(app, timeout=8.0):
    end = time.time() + timeout
    while time.time() < end:
        hwnd, title = find_window(app)
        if hwnd and focus(hwnd):
            return hwnd, title
        time.sleep(0.4)
    return None, ""


def type_text(text: str, app: str | None = None, press_enter=False, delay=0.012) -> dict:
    if not WIN:
        return {"ok": False, "error": "Typing works only on Windows"}
    text = str(text)[:5000]
    hwnd, title = wait_and_focus(app) if app else (user32.GetForegroundWindow(), "")
    if app and not hwnd:
        return {"ok": False, "error": f"No open window for '{app}'. Open it first with open_app."}
    for ch in text:
        if ch == "\n":
            _send([_key(0x0D), _key(0x0D, True)])
        elif ch == "\t":
            _send([_key(0x09), _key(0x09, True)])
        else:
            _send([_char(ch), _char(ch, True)])
        time.sleep(delay)
    if press_enter:
        _send([_key(0x0D), _key(0x0D, True)])
    return {"ok": True, "result": f"Typed {len(text)} characters" + (f" into {title}" if title else "")}


def press_keys(keys: str, app: str | None = None) -> dict:
    if not WIN:
        return {"ok": False, "error": "Keys work only on Windows"}
    combo = re.sub(r"\s+", "", str(keys).lower())
    if combo in BLOCKED_COMBOS:
        return {"ok": False, "error": "That key combination is not allowed"}
    parts = combo.split("+")
    codes = []
    for p in parts:
        if p in VK:
            codes.append(VK[p])
        elif len(p) == 1 and p.isalnum():
            codes.append(ord(p.upper()))
        else:
            return {"ok": False, "error": f"Unknown key '{p}'"}
    if app:
        hwnd, _ = wait_and_focus(app)
        if not hwnd:
            return {"ok": False, "error": f"No open window for '{app}'"}
    _send([_key(c) for c in codes] + [_key(c, True) for c in reversed(codes)])
    time.sleep(0.1)
    return {"ok": True, "result": f"Pressed {keys}"}


# ---------------- exact math ----------------
_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod, ast.Pow: operator.pow}
_FUNCS = {"sqrt": math.sqrt, "sin": lambda x: math.sin(math.radians(x)), "cos": lambda x: math.cos(math.radians(x)),
          "tan": lambda x: math.tan(math.radians(x)), "log": math.log10, "ln": math.log, "abs": abs,
          "round": round, "factorial": math.factorial, "exp": math.exp}
_CONST = {"pi": math.pi, "e": math.e}


def calculate(expression: str) -> dict:
    expr = str(expression).strip()
    expr = (expr.replace("×", "*").replace("÷", "/").replace("^", "**").replace(",", ".").replace("−", "-")
            .replace("√", "sqrt").rstrip("="))
    expr = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", expr)
    if len(expr) > 200:
        return {"ok": False, "error": "Expression too long"}

    def walk(node, depth=0):
        if depth > 40:
            raise ValueError("too complex")
        if isinstance(node, ast.Expression):
            return walk(node.body, depth + 1)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.Name) and node.id in _CONST:
            return _CONST[node.id]
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            v = walk(node.operand, depth + 1)
            return v if isinstance(node.op, ast.UAdd) else -v
        if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
            a, b = walk(node.left, depth + 1), walk(node.right, depth + 1)
            if isinstance(node.op, ast.Pow) and abs(b) > 1000:
                raise ValueError("exponent too large")
            return _OPS[type(node.op)](a, b)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in _FUNCS:
            args = [walk(a, depth + 1) for a in node.args]
            if node.func.id == "factorial" and (args[0] > 500 or args[0] != int(args[0])):
                raise ValueError("factorial needs a whole number up to 500")
            return _FUNCS[node.func.id](*[int(a) if node.func.id == "factorial" else a for a in args])
        raise ValueError("not allowed in a math expression")

    try:
        value = walk(ast.parse(expr, mode="eval"))
    except ZeroDivisionError:
        return {"ok": False, "error": "Division by zero"}
    except Exception as err:
        return {"ok": False, "error": f"Cannot calculate: {err}"}
    if isinstance(value, float) and value.is_integer() and abs(value) < 1e15:
        value = int(value)
    if isinstance(value, float):
        value = round(value, 10)
    return {"ok": True, "expression": expr, "result": value}
