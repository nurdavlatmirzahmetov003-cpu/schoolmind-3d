from flask import Flask, render_template, jsonify, request
import serial, serial.tools.list_ports, threading, json, time

app = Flask(__name__)
ser = None
serial_lock = threading.Lock()
state = {
    "connected": False, "port": None, "distance": None, "light": None,
    "moisture": None, "sound": None, "relay": None, "servo": None,
    "last_student": None, "last_uid": None, "last_seen": None, "error": None
}

def serial_reader():
    global ser
    while True:
        current = ser
        if current and current.is_open:
            try:
                line = current.readline().decode("utf-8", errors="ignore").strip()
                if line:
                    try:
                        data = json.loads(line)
                        with serial_lock:
                            state.update(data)
                            state["connected"] = True
                            state["last_seen"] = time.strftime("%H:%M:%S")
                    except json.JSONDecodeError:
                        # RFID status messages / debug text are not telemetry JSON
                        pass
            except Exception as exc:
                with serial_lock:
                    state["error"] = str(exc)
                    state["connected"] = False
                time.sleep(1)
        else:
            time.sleep(0.25)

threading.Thread(target=serial_reader, daemon=True).start()

@app.route("/")
def index():
    return render_template("index.html")

@app.get("/api/ports")
def ports():
    return jsonify([{"device": p.device, "description": p.description} for p in serial.tools.list_ports.comports()])

@app.post("/api/connect")
def connect():
    global ser
    port = (request.json or {}).get("port", "")
    baud = int((request.json or {}).get("baud", 9600))
    if not port:
        return jsonify(ok=False, error="COM порт таңдалмады"), 400
    try:
        if ser and ser.is_open:
            ser.close()
        ser = serial.Serial(port, baud, timeout=1)
        time.sleep(2)
        with serial_lock:
            state.update({"connected": True, "port": port, "error": None})
        return jsonify(ok=True, port=port)
    except Exception as exc:
        with serial_lock:
            state.update({"connected": False, "error": str(exc)})
        return jsonify(ok=False, error=str(exc)), 500

@app.post("/api/disconnect")
def disconnect():
    global ser
    try:
        if ser and ser.is_open:
            ser.close()
    finally:
        with serial_lock:
            state["connected"] = False
            state["port"] = None
    return jsonify(ok=True)

@app.get("/api/status")
def status():
    with serial_lock:
        return jsonify(dict(state))

@app.post("/api/command")
def command():
    global ser
    cmd = (request.json or {}).get("command", "")
    allowed = {"SERVO_OPEN", "SERVO_CLOSE", "RELAY_ON", "RELAY_OFF"}
    if cmd not in allowed:
        return jsonify(ok=False, error="Команда рұқсат етілмеген"), 400
    if not ser or not ser.is_open:
        return jsonify(ok=False, error="Алдымен COM портқа қосылыңыз"), 400
    try:
        ser.write((cmd + "\n").encode())
        return jsonify(ok=True)
    except Exception as exc:
        return jsonify(ok=False, error=str(exc)), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, threaded=True)
