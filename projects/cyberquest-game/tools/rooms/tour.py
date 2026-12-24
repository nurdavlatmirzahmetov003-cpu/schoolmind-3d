"""Writes the list of screenshots for shoot.mjs: every room, every task before its solution, the finale.
py -3.10 tools/rooms/tour.py out.json [width height mobile] [--only lab-id,...]"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'obb-project/CyberQuest'))
from app.services.practice import solution  # noqa: E402
from app.services.room_tasks import LABS  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
w, h, mobile = (int(args[1]), int(args[2]), len(args) > 3) if len(args) > 2 else (1440, 810, False)
SITE = 'http://localhost:8010'
size = dict(w=w, h=h, mobile=mobile)
start = "for(let i=0;i<60&&!window.__room;i++)await new Promise(r=>setTimeout(r,250));document.querySelector('[data-do=start]').click();"
shots = [dict(name='_in', url=SITE + '/login', wait=2500, js="await fetch('/api/auth/demo',{method:'POST',headers:{'Content-Type':'application/json'},body:'{\"role\":\"student\"}'})", after=500, **size)]
for lab, room in LABS.items():
    if only and lab not in only:
        continue
    name = room['room']
    shots.append(dict(name=f'{name}-room', url=f'{SITE}/labs/{lab}?debug=1', wait=2500, js=start, after=6500, **size))
    for i, task in enumerate(room['tasks'], 1):
        shots.append(dict(name=f'{name}-{i}-{task["id"]}', url=f'{SITE}/labs/{lab}?debug=1&task={task["id"]}', wait=2500, js=start, after=6500, **size))
        steps = json.dumps([dict(task=task['id'], action=a, payload=p) for a, p in solution(task)], ensure_ascii=False)
        shots.append(dict(name='_solve', js=f"const out=[];for(const b of {steps}){{const r=await fetch('/api/labs/{lab}/room',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify(b)}});out.push(r.status)}}return out.every(s=>s===200)?undefined:out", after=200, **size))
    shots.append(dict(name=f'{name}-end', url=f'{SITE}/labs/{lab}?debug=1', wait=2500, js=start + "window.__room.finale()", after=6500, **size))
Path(args[0]).write_text(json.dumps(shots, ensure_ascii=False), encoding='utf-8')
print(len(shots))
