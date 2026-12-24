"""Simultaneous Dual Arduino Uno Manager (Standard USB-A/B + USB Type-C).

Handles two physical Arduino Uno boards plugged into the same Windows laptop at the same time:
- Board #1 (`Smart School`): streams JSON telemetry @ `9600 baud` (`{"distance":...,"moisture":...}`)
- Board #2 (`Smart Garage`): runs `StandardFirmata` @ `57600 baud` (Pin D3 Servo) OR `Serial v2.0` @ `9600 baud` (`S:01101001`)

Key Capabilities:
1. Rich USB & Type-C chip classification (`CH340/CH9102 Type-C`, `ATmega16U2 USB-B`, `CP210x`, `FTDI`) while filtering out Bluetooth ghost COM ports.
2. Parallel protocol fingerprinting (`ThreadPoolExecutor`) — identifies which COM port is Uno #1 and which is Uno #2 in ~2.5s regardless of which USB/Type-C socket is used.
3. True simultaneous parallel connection & independent thread execution (zero cross-board blocking).
4. Background USB + Type-C Hot-Plug Auto-Connect watcher (respects manual disconnects so Arduino IDE is never blocked).
"""
from __future__ import annotations

import concurrent.futures
import threading
import time
from typing import Any, Callable, Optional

try:
    import serial
    import serial.tools.list_ports
except ImportError:  # pragma: no cover
    serial = None  # type: ignore


KNOWN_ARDUINO_VIDS = {0x2341, 0x2A03, 0x1A86, 0x0403, 0x10C4}
ARDUINO_KEYWORDS = ("arduino", "ch340", "ch341", "ch9102", "usb-serial", "usb serial", "ftdi", "cp210")
BLUETOOTH_KEYWORDS = ("bluetooth", "bthenum", " стандартный последовательный порт по соединению bluetooth")


def classify_usb_port(p: Any) -> dict[str, Any]:
    """Classify a `ListPortInfo` object with USB vs Type-C bridge hints and Bluetooth filtering."""
    desc = f"{p.description or ''} {p.manufacturer or ''}".strip()
    hwid = str(getattr(p, "hwid", "") or "")
    combined_low = f"{desc} {hwid}".lower()

    is_bt = any(k in combined_low for k in BLUETOOTH_KEYWORDS)
    vid = getattr(p, "vid", None)
    pid = getattr(p, "pid", None)

    is_arduino = (not is_bt) and (
        (vid in KNOWN_ARDUINO_VIDS) or any(k in combined_low for k in ARDUINO_KEYWORDS)
    )

    if is_bt:
        cable_hint = "Bluetooth (Елемеу)"
    elif vid == 0x1A86:
        # CH340 / CH340C / CH340K / CH9102 — standard on USB Type-C & SMD Arduino Uno R3 boards
        cable_hint = "Type-C / USB (CH340)"
    elif vid in (0x2341, 0x2A03):
        cable_hint = "USB-B (Arduino Uno)"
    elif vid == 0x10C4:
        cable_hint = "Type-C / USB (CP210x)"
    elif vid == 0x0403:
        cable_hint = "USB (FTDI)"
    elif is_arduino:
        cable_hint = "USB / Type-C Serial"
    else:
        cable_hint = "COM порт"

    return {
        "device": p.device,
        "description": p.description or p.device,
        "manufacturer": p.manufacturer or "",
        "vid": f"0x{vid:04X}" if isinstance(vid, int) else None,
        "pid": f"0x{pid:04X}" if isinstance(pid, int) else None,
        "serial_number": getattr(p, "serial_number", None) or "",
        "cable_hint": cable_hint,
        "is_bluetooth": bool(is_bt),
        "is_arduino": bool(is_arduino),
    }


def open_probe_port(port: str, baud: int) -> Any:
    """Avoid asserting the Arduino reset lines while identifying a board."""
    conn = serial.Serial(baudrate=baud, timeout=0.35)
    conn.dtr = False
    conn.rts = False
    conn.port = port
    conn.open()
    return conn


def probe_arduino_protocol(port: str) -> dict[str, Any]:
    """Safely fingerprint a free COM port to determine whether it is Uno #1 (School JSON) or Uno #2 (Garage Firmata/Serial)."""
    if serial is None:
        return {"port": port, "role": "unknown", "protocol": None, "reason": "pyserial жоқ"}

    # Both 9600 baud sketches emit telemetry without receiving commands.
    try:
        with open_probe_port(port, 9600) as conn:
            deadline = time.time() + 2.65
            while time.time() < deadline:
                raw = conn.readline()
                if not raw:
                    continue
                text = raw.decode("utf-8", errors="ignore").strip()
                if ('"distance"' in text) or ('"moisture"' in text) or ('"last_uid"' in text):
                    return {
                        "port": port,
                        "role": "uno1_school",
                        "protocol": "json_9600",
                        "confidence": 1.0,
                        "reason": "Smart School JSON телеметриясы анықталды (9600 baud)",
                    }
                if text.startswith("S:") or "SMART_GARAGE" in text.upper():
                    return {
                        "port": port,
                        "role": "uno2_garage",
                        "protocol": "serial_v2",
                        "confidence": 1.0,
                        "reason": "Ақылды гараж Serial v2.0 анықталды (9600 baud)",
                    }
    except Exception as exc:
        return {"port": port, "role": "busy_or_error", "protocol": None, "reason": str(exc)}

    # Step 2: Probe @ 57600 baud for StandardFirmata (Pin D3 Smart Garage Uno #2!)
    try:
        with open_probe_port(port, 57600) as conn:
            # Query the version only after waiting for 9600 baud telemetry above.
            version_reply = b""
            deadline = time.time() + 2.35
            queried = False
            start_t = time.time()
            while time.time() < deadline:
                if (not queried) and (time.time() - start_t >= 1.65):
                    queried = True
                    try:
                        conn.write(b"\xF9")  # Firmata REPORT_VERSION request
                        conn.flush()
                    except Exception:
                        pass
                version_reply += conn.read(32)
                if any(
                    version_reply[i] == 0xF9 and version_reply[i + 1] in (1, 2, 3)
                    and version_reply[i + 2] < 128
                    for i in range(len(version_reply) - 2)
                ):
                    return {
                        "port": port,
                        "role": "uno2_garage",
                        "protocol": "firmata",
                        "confidence": 1.0,
                        "reason": "StandardFirmata (57600 baud · Pin D3 Серво) анықталды",
                    }
    except Exception as exc:
        return {"port": port, "role": "busy_or_error", "protocol": None, "reason": str(exc)}

    # A port without verified telemetry or a version response has no assigned role.
    return {
        "port": port,
        "role": "unknown",
        "protocol": None,
        "confidence": 0.0,
        "reason": "Arduino протоколы расталмады",
    }


class DualArduinoCoordinator:
    """Coordinates simultaneous operation, parallel auto-discovery, and USB/Type-C hot-plugging for Uno #1 + Uno #2."""

    def __init__(
        self,
        school_hw: Any,
        garage_hw: Any,
        on_dual_event: Optional[Callable[[str, dict[str, Any]], None]] = None,
    ) -> None:
        self.school_hw = school_hw
        self.garage_hw = garage_hw
        self._on_dual_event = on_dual_event
        self._op_lock = threading.Lock()
        self._hotplug_enabled = False
        self._probing = False
        self._manually_ignored_ports: set[str] = set()
        self._last_seen_devices: set[str] = set()
        self._port_cable_cache: dict[str, str] = {}

        threading.Thread(target=self._hotplug_watcher_loop, daemon=True, name="DualUsbTypeCHotplug").start()

    def list_ports_detailed(self) -> list[dict[str, Any]]:
        if serial is None:
            return []
        s_snap = self.school_hw.get_snapshot()
        g_snap = self.garage_hw.get_snapshot()
        s_port = s_snap.get("port") if s_snap.get("connected") else None
        g_port = g_snap.get("port") if g_snap.get("connected") else None

        ports: list[dict[str, Any]] = []
        for raw_p in serial.tools.list_ports.comports():
            info = classify_usb_port(raw_p)
            self._port_cable_cache[info["device"]] = info["cable_hint"]
            if info["device"] == s_port:
                info["assigned_to"] = "uno1"
                info["assigned_label"] = "Uno #1 · Мектеп"
            elif info["device"] == g_port:
                info["assigned_to"] = "uno2"
                info["assigned_label"] = "Uno #2 · Көлікжай"
            else:
                info["assigned_to"] = None
                info["assigned_label"] = None
            ports.append(info)

        ports.sort(key=lambda item: (item["is_bluetooth"], not item["is_arduino"], item["device"]))
        return ports

    def get_cable_hint(self, port: Optional[str]) -> str:
        if not port:
            return ""
        if port not in self._port_cable_cache:
            self.list_ports_detailed()
        return self._port_cable_cache.get(port, "USB")

    def mark_manual_disconnect(self, port: Optional[str]) -> None:
        if port:
            self._manually_ignored_ports.add(port)

    def clear_manual_disconnect(self, port: Optional[str] = None) -> None:
        if port:
            self._manually_ignored_ports.discard(port)
        else:
            self._manually_ignored_ports.clear()

    def set_hotplug(self, enabled: bool) -> bool:
        self._hotplug_enabled = bool(enabled)
        if enabled:
            self._manually_ignored_ports.clear()
        return self._hotplug_enabled

    def get_dual_status(self) -> dict[str, Any]:
        s = self.school_hw.get_snapshot()
        g = self.garage_hw.get_snapshot()
        s_conn = bool(s.get("connected"))
        g_conn = bool(g.get("connected"))
        return {
            "both_connected": s_conn and g_conn,
            "any_connected": s_conn or g_conn,
            "hotplug_enabled": self._hotplug_enabled,
            "probing": self._probing,
            "uno1_port": s.get("port"),
            "uno1_cable": self.get_cable_hint(s.get("port")) if s_conn else None,
            "uno2_port": g.get("port"),
            "uno2_cable": self.get_cable_hint(g.get("port")) if g_conn else None,
            "uno2_protocol": g.get("protocol") if g_conn else None,
        }

    def auto_connect_available_boards(self, triggered_by: str = "manual") -> dict[str, Any]:
        """Fingerprint all free USB + Type-C Arduino ports in parallel and connect Uno #1 & Uno #2 simultaneously!"""
        if not self._op_lock.acquire(blocking=False):
            return {"ok": False, "error": "Порттарды авто-іздеу қазір жүріп жатыр, 2 секунд күтіңіз..."}

        self._probing = True
        try:
            if triggered_by == "manual":
                self._manually_ignored_ports.clear()

            s_snap = self.school_hw.get_snapshot()
            g_snap = self.garage_hw.get_snapshot()
            need_uno1 = not bool(s_snap.get("connected"))
            need_uno2 = not bool(g_snap.get("connected"))

            if not need_uno1 and not need_uno2:
                return {
                    "ok": True,
                    "message": f"Екі плата да қосулы тұр: Uno #1 ({s_snap['port']}) + Uno #2 ({g_snap['port']})",
                    "dual": self.get_dual_status(),
                    "probes": [],
                }

            all_ports = self.list_ports_detailed()
            candidate_ports = [
                p["device"]
                for p in all_ports
                if (not p["is_bluetooth"])
                and (p["assigned_to"] is None)
                and (p["is_arduino"] or triggered_by == "manual")
                and (p["device"] not in self._manually_ignored_ports)
            ]

            if not candidate_ports:
                return {
                    "ok": False,
                    "error": "Бос Arduino COM порты табылмады. USB және Type-C кабельдерін ноутбукке жалғап қайта басыңыз (Serial Monitor жабық болсын).",
                    "dual": self.get_dual_status(),
                    "probes": [],
                }

            # Probe all free USB & Type-C ports in parallel!
            probes: list[dict[str, Any]] = []
            with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, len(candidate_ports))) as pool:
                futs = [pool.submit(probe_arduino_protocol, dev) for dev in candidate_ports]
                for f in concurrent.futures.as_completed(futs):
                    probes.append(f.result())

            probes.sort(key=lambda x: x["port"])
            chosen_uno1: Optional[str] = None
            chosen_uno2: Optional[tuple[str, str]] = None

            for pr in probes:
                if need_uno1 and chosen_uno1 is None and pr["role"] == "uno1_school":
                    chosen_uno1 = pr["port"]
                elif need_uno2 and chosen_uno2 is None and pr["role"] == "uno2_garage":
                    chosen_uno2 = (pr["port"], pr["protocol"] or "firmata")

            results_msg: list[str] = []
            errors_msg: list[str] = []

            # Connect BOTH boards simultaneously in parallel threads!
            connect_tasks: list[concurrent.futures.Future[Any]] = []
            with concurrent.futures.ThreadPoolExecutor(max_workers=2) as cpool:
                fut_u1 = cpool.submit(self.school_hw.connect, chosen_uno1, 9600) if chosen_uno1 else None
                fut_u2 = (
                    cpool.submit(self.garage_hw.connect, chosen_uno2[0], chosen_uno2[1])
                    if chosen_uno2
                    else None
                )

                if fut_u1 is not None:
                    ok1, msg1 = fut_u1.result()
                    if ok1:
                        results_msg.append(f"Uno #1 Мектеп -> {chosen_uno1} ({self.get_cable_hint(chosen_uno1)})")
                    else:
                        errors_msg.append(f"Uno #1 ({chosen_uno1}): {msg1}")

                if fut_u2 is not None:
                    ok2, msg2 = fut_u2.result()
                    if ok2:
                        results_msg.append(f"Uno #2 Көлікжай -> {chosen_uno2[0]} ({self.get_cable_hint(chosen_uno2[0])})")
                    else:
                        errors_msg.append(f"Uno #2 ({chosen_uno2[0]}): {msg2}")

            dual_now = self.get_dual_status()
            if dual_now["both_connected"] and self._on_dual_event:
                self._on_dual_event("both_boards_online", dual_now)

            if results_msg:
                return {
                    "ok": True,
                    "message": " · ".join(results_msg),
                    "warnings": errors_msg,
                    "dual": dual_now,
                    "probes": probes,
                }

            return {
                "ok": False,
                "error": "; ".join(errors_msg) if errors_msg else "Табылған порттардан Arduino жауабы алынбады",
                "dual": dual_now,
                "probes": probes,
            }
        finally:
            self._probing = False
            self._op_lock.release()

    def execute_dual_sync_test(self) -> dict[str, Any]:
        """Fire BOTH physical Arduino Uno servos (`Uno #1 D2 90°` + `Uno #2 D3 0°`) at the exact same instant!"""
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(self.school_hw.send_command, "SERVO_OPEN", True)
            f2 = pool.submit(self.garage_hw.set_gate, True, 4.5, "Қос плата синхронды серво тесті (USB + Type-C)")
            ok1, msg1 = f1.result()
            g_snap = f2.result()
        return {
            "ok": bool(ok1),
            "message": f"Қос плата бір мезетте іске қосылды: Uno #1 D2=90° ({msg1}) + Uno #2 D3=0°",
            "dual": self.get_dual_status(),
            "school": self.school_hw.get_snapshot(),
            "garage": g_snap,
        }

    def _hotplug_watcher_loop(self) -> None:
        """Watch USB & Type-C ports every 3.5s; when a new Arduino cable is plugged in, auto-connect it seamlessly!"""
        time.sleep(2.5)
        while True:
            try:
                if serial is not None:
                    current_ports = [
                        classify_usb_port(p)
                        for p in serial.tools.list_ports.comports()
                    ]
                    arduino_devs = {p["device"] for p in current_ports if p["is_arduino"]}

                    # Clean up manual-ignore entries for cables that were physically unplugged
                    for ignored in list(self._manually_ignored_ports):
                        if ignored not in arduino_devs:
                            self._manually_ignored_ports.discard(ignored)

                    newly_plugged = arduino_devs - self._last_seen_devices
                    self._last_seen_devices = arduino_devs

                    if self._hotplug_enabled and newly_plugged and not self._probing:
                        s_conn = bool(self.school_hw.get_snapshot().get("connected"))
                        g_conn = bool(self.garage_hw.get_snapshot().get("connected"))
                        if not (s_conn and g_conn):
                            self.auto_connect_available_boards(triggered_by="hotplug")
            except Exception:
                pass
            time.sleep(3.5)
