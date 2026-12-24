"""Smart Student дизайн-жүйесі.

main.py `ctk.CTkButton(...)` сияқты стандартты шақыруларды өзгертпей қолдана береді,
ал бұл модуль сол виджеттерге бірыңғай заманауи стиль береді:

* шрифттер — тақырыптар Montserrat, мәтін Segoe UI Variable (жоқ болса Segoe UI);
* батырмалар — «таблетка» пішінді дөңгелек бұрыштар, қолды курсор, бос түстер палитрадан;
* өрістер мен тізімдер — жұмсақ бұрыштар және фокус кезінде түсті жиек;
* карточкалар — жіңішке жиек (тереңдік үшін), жұқа дөңгелек айналдыру жолағы.

Палитраны main.py `use_palette(self.color)` арқылы береді.
"""

import tkinter as tk
import tkinter.font as tkfont
import types

import customtkinter as _ctk

BASE_FONT = "Segoe UI"  # main.py ішіндегі FONT мәні — осы атпен келген шрифттер ауыстырылады
HEADING_CANDIDATES = ("Montserrat", "Segoe UI Variable Display", "Segoe UI")
DISPLAY_CANDIDATES = ("Segoe UI Variable Display", "Segoe UI")
BODY_CANDIDATES = ("Segoe UI Variable Text", "Segoe UI")

_families = {}
_color = None


def use_palette(resolver):
    """Ағымдағы тақырыптың түсін қайтаратын функцияны тіркейді (key → "#RRGGBB")."""
    global _color
    _color = resolver


def color(key, fallback):
    if _color is None:
        return fallback
    try:
        return _color(key)
    except Exception:
        return fallback


def _pick(candidates):
    key = candidates
    if key not in _families:
        try:
            installed = set(tkfont.families())
        except tk.TclError:
            return candidates[-1]
        _families[key] = next((name for name in candidates if name in installed), candidates[-1])
    return _families[key]


def heading_family():
    return _pick(HEADING_CANDIDATES)


def display_family():
    return _pick(DISPLAY_CANDIDATES)


def body_family():
    return _pick(BODY_CANDIDATES)


def modern_font(font, role="text"):
    """(FONT, өлшем, салмақ) кортежін рөліне қарай заманауи шрифтке ауыстырады."""
    if not isinstance(font, tuple) or not font or font[0] != BASE_FONT:
        return font
    size = font[1] if len(font) > 1 else 13
    weight = font[2] if len(font) > 2 else "normal"
    bold = "bold" in str(weight)
    if role == "button":
        family = display_family()
    elif bold and size >= 18:
        family = heading_family()      # бет тақырыптары, үлкен сандар
    elif bold and size >= 14:
        family = display_family()      # карточка тақырыптары
    else:
        family = body_family()
    return (family, size, *font[2:]) if len(font) > 2 else (family, size)


def _opaque(value):
    return value not in (None, "transparent")


# ----------------------------- виджеттер -----------------------------

class Label(_ctk.CTkLabel):
    def __init__(self, master, **kwargs):
        if "font" in kwargs:
            kwargs["font"] = modern_font(kwargs["font"])
        super().__init__(master, **kwargs)

    def configure(self, require_redraw=False, **kwargs):
        if "font" in kwargs:
            kwargs["font"] = modern_font(kwargs["font"])
        super().configure(require_redraw, **kwargs)


class Button(_ctk.CTkButton):
    """Таблетка пішінді батырма: биіктіктің жартысына дейін дөңгелек бұрыш."""

    def __init__(self, master, **kwargs):
        height = kwargs.get("height", 36)
        kwargs["height"] = height
        kwargs["corner_radius"] = max(kwargs.get("corner_radius") or 0, min(height // 2, 22))
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 13, "bold")), "button")
        kwargs.setdefault("cursor", "hand2")
        kwargs.setdefault("border_spacing", 4)
        if "fg_color" not in kwargs:
            kwargs["fg_color"] = color("primary", "#6857E8")
            kwargs.setdefault("hover_color", color("primary_dark", "#5543D6"))
        elif kwargs["fg_color"] == "transparent":
            kwargs.setdefault("hover_color", color("hover", "#EFEDFD"))
        kwargs.setdefault("text_color_disabled", color("secondary", "#9AA3BC"))
        super().__init__(master, **kwargs)

    def configure(self, require_redraw=False, **kwargs):
        if "font" in kwargs:
            kwargs["font"] = modern_font(kwargs["font"], "button")
        super().configure(require_redraw, **kwargs)


def _focus_ring(entry, border_color):
    """Өріс фокусқа түскенде жиегі негізгі түске боялады."""
    def focus_in(_event):
        try:
            if entry.cget("border_width"):
                entry._ring_restore = entry.cget("border_color")
                _ctk.CTkEntry.configure(entry, border_color=color("primary", "#6857E8"))
        except (tk.TclError, ValueError):
            pass

    def focus_out(_event):
        try:
            restore = getattr(entry, "_ring_restore", None)
            if restore is not None and entry.cget("border_width"):
                _ctk.CTkEntry.configure(entry, border_color=restore)
        except (tk.TclError, ValueError):
            pass

    entry.bind("<FocusIn>", focus_in, add="+")
    entry.bind("<FocusOut>", focus_out, add="+")


class Entry(_ctk.CTkEntry):
    def __init__(self, master, **kwargs):
        kwargs.setdefault("height", 38)
        kwargs.setdefault("corner_radius", 12)
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 13)))
        kwargs.setdefault("border_width", 1)
        kwargs.setdefault("fg_color", color("bg", "#F4F5FB"))
        kwargs.setdefault("border_color", color("track", "#E4E6F2"))
        kwargs.setdefault("text_color", color("text", "#1E2440"))
        kwargs.setdefault("placeholder_text_color", color("secondary", "#8A90AA"))
        super().__init__(master, **kwargs)
        _focus_ring(self, kwargs["border_color"])


class ComboBox(_ctk.CTkComboBox):
    def __init__(self, master, **kwargs):
        kwargs.setdefault("corner_radius", 12)
        kwargs.setdefault("border_width", 1)
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 13)))
        kwargs["dropdown_font"] = modern_font(kwargs.get("dropdown_font", (BASE_FONT, 12)))
        super().__init__(master, **kwargs)


class OptionMenu(_ctk.CTkOptionMenu):
    def __init__(self, master, **kwargs):
        kwargs.setdefault("corner_radius", 12)
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 13)), "button")
        kwargs["dropdown_font"] = modern_font(kwargs.get("dropdown_font", (BASE_FONT, 12)))
        kwargs.setdefault("cursor", "hand2")
        super().__init__(master, **kwargs)


class SegmentedButton(_ctk.CTkSegmentedButton):
    def __init__(self, master, **kwargs):
        height = kwargs.get("height", 34)
        kwargs.setdefault("corner_radius", min(height // 2, 18))
        kwargs.setdefault("border_width", 3)
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 12)), "button")
        super().__init__(master, **kwargs)


class Frame(_ctk.CTkFrame):
    """Түсті карточкаларға жіңішке жиек қосады — жалпақ беттерге тереңдік береді."""

    def __init__(self, master, **kwargs):
        radius = kwargs.get("corner_radius") or 0
        width, height = kwargs.get("width"), kwargs.get("height")
        is_circle = width is not None and width == height
        if (_opaque(kwargs.get("fg_color")) and "border_width" not in kwargs
                and radius >= 12 and not is_circle):
            kwargs["border_width"] = 1
            kwargs["border_color"] = color("border", "#E7E6F4")
        super().__init__(master, **kwargs)


class ScrollableFrame(_ctk.CTkScrollableFrame):
    """Жұқа, жұмсақ түсті айналдыру жолағы."""

    def __init__(self, master, **kwargs):
        kwargs.setdefault("scrollbar_button_color", color("track", "#DCDDEB"))
        kwargs.setdefault("scrollbar_button_hover_color", color("secondary", "#A3A8C3"))
        super().__init__(master, **kwargs)
        try:
            self._scrollbar.configure(width=10, corner_radius=5)
        except (AttributeError, ValueError, tk.TclError):
            pass


class Switch(_ctk.CTkSwitch):
    def __init__(self, master, **kwargs):
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 12)))
        kwargs.setdefault("progress_color", color("primary", "#6857E8"))
        kwargs.setdefault("fg_color", color("track", "#DCDDEB"))
        kwargs.setdefault("button_color", "#FFFFFF")
        kwargs.setdefault("button_hover_color", "#F3F1FF")
        kwargs.setdefault("cursor", "hand2")
        super().__init__(master, **kwargs)


class CheckBox(_ctk.CTkCheckBox):
    def __init__(self, master, **kwargs):
        kwargs["font"] = modern_font(kwargs.get("font", (BASE_FONT, 12)))
        kwargs.setdefault("corner_radius", 7)
        kwargs.setdefault("border_width", 2)
        kwargs.setdefault("fg_color", color("primary", "#6857E8"))
        kwargs.setdefault("hover_color", color("primary_dark", "#5543D6"))
        kwargs.setdefault("border_color", color("secondary", "#A3A8C3"))
        kwargs.setdefault("cursor", "hand2")
        super().__init__(master, **kwargs)


class Slider(_ctk.CTkSlider):
    def __init__(self, master, **kwargs):
        kwargs.setdefault("height", 18)
        kwargs.setdefault("button_length", 0)
        kwargs.setdefault("cursor", "hand2")
        super().__init__(master, **kwargs)


class Tabview(_ctk.CTkTabview):
    def __init__(self, master, **kwargs):
        super().__init__(master, **kwargs)
        try:
            self._segmented_button.configure(corner_radius=18, border_width=4,
                                             font=modern_font((BASE_FONT, 13, "bold"), "button"))
        except (AttributeError, ValueError, tk.TclError):
            pass


# main.py `ctk.` арқылы шақыратын атаулар: стильденген нұсқалар + қалғаны customtkinter-ден
ctk = types.ModuleType("smartstudent_ctk")
ctk.__dict__.update({name: getattr(_ctk, name) for name in dir(_ctk) if not name.startswith("__")})
ctk.CTkLabel = Label
ctk.CTkButton = Button
ctk.CTkEntry = Entry
ctk.CTkComboBox = ComboBox
ctk.CTkOptionMenu = OptionMenu
ctk.CTkSegmentedButton = SegmentedButton
ctk.CTkFrame = Frame
ctk.CTkScrollableFrame = ScrollableFrame
ctk.CTkSwitch = Switch
ctk.CTkCheckBox = CheckBox
ctk.CTkSlider = Slider
ctk.CTkTabview = Tabview
