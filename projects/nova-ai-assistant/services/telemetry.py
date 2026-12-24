"""Read-only system metrics and hardware specs. Never guesses a value when a sensor is absent."""
from __future__ import annotations

import json
import os
import platform
import re
import shutil
import socket
import subprocess
import threading
import time
from pathlib import Path

NO_WINDOW = 0x08000000 if os.name == "nt" else 0
_specs_cache: dict = {}
_specs_lock = threading.Lock()


def system_snapshot():
    """Fast live numbers for the dashboard (called every few seconds)."""
    data = {"cpu": None, "ram": None, "disk": None, "battery": None, "plugged": None,
            "net_up": None, "net_down": None, "uptime": None}
    try:
        import psutil
        data["cpu"] = round(psutil.cpu_percent(interval=0.08), 1)
        vm = psutil.virtual_memory()
        data["ram"] = round(vm.percent, 1)
        data["ram_used_gb"] = round(vm.used / 2**30, 1)
        data["ram_total_gb"] = round(vm.total / 2**30, 1)
        bat = psutil.sensors_battery()
        if bat is not None:
            data["battery"] = round(bat.percent)
            data["plugged"] = bool(bat.power_plugged)
        io = psutil.net_io_counters()
        data["net_up"], data["net_down"] = io.bytes_sent, io.bytes_recv
        data["uptime"] = int(time.time() - psutil.boot_time())
        data["processes"] = len(psutil.pids())
    except (ImportError, OSError, ValueError, AttributeError):
        pass
    try:
        anchor = Path.home().anchor or str(Path.home())
        usage = shutil.disk_usage(anchor)
        data["disk"] = round(100 * usage.used / usage.total, 1) if usage.total else None
    except (OSError, ValueError, ZeroDivisionError):
        pass
    return data


def _ps_json(script: str):
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command",
                              "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + script],
                             capture_output=True, timeout=25, creationflags=NO_WINDOW)
        raw = out.stdout.decode("utf-8", "replace").strip()
        return json.loads(raw) if raw else None
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


def hardware_specs(refresh=False):
    """Slow-changing hardware facts, gathered once with hidden PowerShell/CIM and cached."""
    with _specs_lock:
        if _specs_cache and not refresh:
            return dict(_specs_cache)
        specs = {"os": f"{platform.system()} {platform.release()}", "os_version": platform.version(),
                 "machine": platform.machine(), "hostname": socket.gethostname(),
                 "user": os.environ.get("USERNAME", ""), "python": platform.python_version()}
        if os.name == "nt":
            data = _ps_json(
                "$c=Get-CimInstance Win32_Processor|Select-Object -First 1 Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed;"
                "$g=@(Get-CimInstance Win32_VideoController|Select-Object Name,AdapterRAM,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution);"
                "$o=Get-CimInstance Win32_OperatingSystem|Select-Object Caption,Version,BuildNumber;"
                "$s=Get-CimInstance Win32_ComputerSystem|Select-Object Manufacturer,Model,TotalPhysicalMemory;"
                "$d=@(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3'|Select-Object DeviceID,Size,FreeSpace,VolumeName);"
                "@{cpu=$c;gpu=$g;os=$o;sys=$s;disks=$d}|ConvertTo-Json -Depth 4 -Compress")
            if isinstance(data, dict):
                cpu = data.get("cpu") or {}
                specs["cpu"] = (cpu.get("Name") or "").strip()
                specs["cores"] = cpu.get("NumberOfCores")
                specs["threads"] = cpu.get("NumberOfLogicalProcessors")
                specs["cpu_mhz"] = cpu.get("MaxClockSpeed")
                gpus = data.get("gpu") or []
                if isinstance(gpus, dict):
                    gpus = [gpus]
                specs["gpus"] = [{"name": g.get("Name"), "driver": g.get("DriverVersion"),
                                  "resolution": (f"{g.get('CurrentHorizontalResolution')}x{g.get('CurrentVerticalResolution')}"
                                                 if g.get("CurrentHorizontalResolution") else None)}
                                 for g in gpus if isinstance(g, dict)]
                osd = data.get("os") or {}
                if osd.get("Caption"):
                    specs["os"] = re.sub(r"^(Microsoft|Майкрософт)\s+", "", osd["Caption"])
                    specs["os_version"] = f"{osd.get('Version')} (build {osd.get('BuildNumber')})"
                sysd = data.get("sys") or {}
                specs["vendor"] = sysd.get("Manufacturer")
                specs["model"] = sysd.get("Model")
                if sysd.get("TotalPhysicalMemory"):
                    specs["ram_gb"] = round(int(sysd["TotalPhysicalMemory"]) / 2**30, 1)
                disks = data.get("disks") or []
                if isinstance(disks, dict):
                    disks = [disks]
                specs["disks"] = [{"drive": d.get("DeviceID"), "label": d.get("VolumeName") or "",
                                   "size_gb": round(int(d.get("Size") or 0) / 2**30),
                                   "free_gb": round(int(d.get("FreeSpace") or 0) / 2**30)}
                                  for d in disks if isinstance(d, dict) and d.get("Size")]
        try:
            specs["ip"] = socket.gethostbyname(socket.gethostname())
        except OSError:
            specs["ip"] = None
        _specs_cache.clear()
        _specs_cache.update(specs)
        return dict(specs)


def top_processes(n=6):
    try:
        import psutil
        procs = []
        for p in psutil.process_iter(["name", "memory_info"]):
            try:
                procs.append((p.info["memory_info"].rss if p.info["memory_info"] else 0, p.info["name"]))
            except (psutil.Error, KeyError):
                pass
        procs.sort(reverse=True)
        return [{"name": name, "ram_mb": round(rss / 2**20)} for rss, name in procs[:n]]
    except ImportError:
        return []


def system_details(full=False):
    out = {"live": system_snapshot(), "specs": hardware_specs()}
    if full:
        out["top_processes"] = top_processes()
    return out
