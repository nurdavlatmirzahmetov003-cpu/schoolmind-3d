"""Adapter for SmartGarage_FINAL's synchronous recognition methods. Uses uploaded frames only."""

import base64
import json
import sys
import traceback
from pathlib import Path


def main():
    root = Path(sys.argv[1])
    sys.path.insert(0, str(root))
    reply = sys.stdout
    sys.stdout = sys.stderr

    import cv2
    import numpy as np

    import garage_config as config
    from brand_id import BrandRecognizer
    from smart_garage import BRAND_NAMES, Vision, load_known_faces

    face_vision = None
    vehicle_vision = None
    brand_recognizer = None

    def analyze(mode, frame):
        nonlocal face_vision, vehicle_vision, brand_recognizer
        if mode == "demo-face":
            if face_vision is None:
                face_vision = Vision(load_known_faces(), vehicles=False)
            faces = face_vision._faces(frame)
            if not faces:
                return {"status": "no_face", "profiles": len(set(face_vision.known_keys))}, []
            face = max(faces, key=lambda face: (face["box"][2] - face["box"][0]) * (face["box"][1] - face["box"][3]))
            details = {"status": "registered" if face["key"] else "unregistered"}
            top, right, bottom, left = face["box"]
            if face["key"]:
                key = face["key"]
                details["key"] = key
                details["name"] = "Нұрдәулет" if key == "nurik" else face["name"]
                if key in ("nurik", "aruzhan"):
                    details["presentation_voice"] = f"face_{key}"
            return details, [{
                "kind": "face", "box": [left, top, right, bottom],
                "label": details.get("name", "Тіркелмеген адам"),
                "color": "#22c55e" if face["key"] else "#f97316",
            }]

        if vehicle_vision is None:
            vehicle_vision = Vision(([], [], []), faces=False)
        vehicles = vehicle_vision._vehicles(frame)
        if not vehicles:
            return {"status": "no_vehicle"}, []
        relevant = [vehicle for vehicle in vehicles if not vehicle.get("far")]
        if not relevant:
            return {"status": "too_far"}, []
        vehicle = max(relevant, key=lambda vehicle: (vehicle["box"][2] - vehicle["box"][0]) * (vehicle["box"][3] - vehicle["box"][1]))
        category = vehicle["cls"]
        label = config.VEHICLES[category]["label"]
        if mode == "demo-brand" and category in config.BRAND_TYPES:
            if brand_recognizer is None:
                brand_recognizer = BrandRecognizer(config.CLIP_MODEL)
            vehicle_vision.brands = brand_recognizer
            try:
                vehicle_vision._identify_brands(frame, [vehicle])
            finally:
                vehicle_vision.brands = None
        brand_key = vehicle.get("brand")
        brand_name = BRAND_NAMES.get(brand_key)
        allowed = category in {"car", "motorcycle", "bicycle"}
        details = {"category": category, "label": label, "brand": brand_name, "allowed": allowed}
        if mode == "demo-brand" and brand_name and allowed:
            details["status"] = "recognized"
        else:
            details["status"] = "registered" if allowed else "unregistered"
            voice = category if allowed or category in {"airplane", "boat"} else "denied"
            details["presentation_voice"] = f"vehicle_{voice}"
        return details, [{
            "kind": category, "box": vehicle["box"], "label": brand_name or label,
            "color": "#22c55e" if details["status"] in ("registered", "recognized") else "#f97316",
        }]

    for line in sys.stdin:
        try:
            request = json.loads(line)
            jpeg = base64.b64decode(request["frame"], validate=True)
            frame = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
            if frame is None:
                result = {"ok": False, "error": "Камера кадры оқылмады"}
            else:
                details, detections = analyze(request["mode"], frame)
                result = {"ok": True, "presentation": details, "detections": detections}
        except Exception:
            traceback.print_exc(file=sys.stderr)
            result = {"ok": False, "error": "Гараж тану моделі жүктелмеді. SmartGarage_FINAL ортасы мен кэшін тексеріңіз."}
        print(json.dumps(result, ensure_ascii=False), file=reply, flush=True)


if __name__ == "__main__":
    main()
