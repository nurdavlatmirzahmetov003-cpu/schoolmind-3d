"""Local FastAPI tutor. Decisions come from real state, never a simulated LLM."""
import hashlib
import json
import os
import re
import socket
import sqlite3
import subprocess
import threading
import time
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, model_validator
import uvicorn
from simulation import SimulationStore
from kazakh_voice import KazakhSpeech,localize

ROOT = Path(__file__).resolve().parent
LESSONS = json.loads((ROOT / 'assets/tutor-lessons.json').read_text(encoding='utf-8'))
TOPICS = json.loads((ROOT / 'assets/tutor-topics.json').read_text(encoding='utf-8'))
EVENTS = Literal['greeting', 'approach', 'enter', 'mission_open', 'action', 'submission', 'hint', 'explain', 'lesson', 'progress', 'question']


class TutorEvent(BaseModel):
    profile: Literal['agent', 'demo'] = 'agent'
    event: EVENTS = 'hint'
    mission: str | None = None
    state: dict = Field(default_factory=dict)
    progress: dict = Field(default_factory=dict)
    action: str = Field(default='', max_length=80)
    question: str = Field(default='', max_length=500)
    context: str = Field(default='', max_length=200)
    score: int | None = Field(default=None, ge=0, le=100)
    simulation: bool = False

    @model_validator(mode='after')
    def bounded(self):
        if self.mission is not None and self.mission not in LESSONS:
            raise ValueError('Unknown mission')
        if len(json.dumps(self.state)) > 12000 or len(json.dumps(self.progress)) > 16000:
            raise ValueError('Event too large')
        for value in self.state.values():
            if isinstance(value, (list, str)) and len(value) > 120:
                raise ValueError('State field too large')
            if isinstance(value, (list, dict)) and any(isinstance(v, (list, dict)) for v in (value.values() if isinstance(value, dict) else value)):
                raise ValueError('Nested state is not supported')
        for key in ('evidence', 'inspected', 'rules', 'answers', 'actions'):
            if key in self.state and (not isinstance(self.state[key], list) or any(not isinstance(v, str) for v in self.state[key])):
                raise ValueError('Expected a list of choices')
        return self


def derived_state(mission, state, progress):
    state = dict(state)
    if mission == 'time':
        current = dict(integrity=60, isolated=False, backup='none', restored=False)
        history = []
        for action in state.get('actions', []):
            if action == 'rewind':
                if history: current = history.pop()
                continue
            history.append(dict(current))
            if action == 'isolate': current['isolated'] = not current['isolated']
            elif action in ('verified', 'corrupt'): current['backup'] = action
            elif action == 'risky': current.update(integrity=max(0, current['integrity'] - 40), restored=False)
            elif action == 'restore':
                good = current['isolated'] and current['backup'] == 'verified'
                current.update(integrity=100 if good else 20, restored=good)
        state.update(current)
    if mission == 'arena':
        state['wrongWave'] = next((i for i, (a, b) in enumerate(zip(state.get('answers', []), ['mfa', 'isolate', 'patch', 'segment'])) if a != b), -1)
    if mission == 'dna':
        values = {k: v for k, v in progress.get('skills', {}).items() if isinstance(v, (int, float))}
        state['measuredCount'] = len(values)
        state['weakChoice'] = bool(values) and state.get('skill') in values and values[state['skill']] == min(values.values())
    return state


def matches(rule, state):
    a, b, op = state.get(rule['field']), rule['value'], rule['op']
    if op == 'eq': return a == b
    if op == 'ne': return a != b
    if op == 'contains': return isinstance(a, list) and b in a
    if op == 'notcontains': return not isinstance(a, list) or b not in a
    if op == 'len_lt': return not isinstance(a, list) or len(a) < b
    if op == 'lt': return isinstance(a, (int, float)) and a < b
    if op == 'gte': return isinstance(a, (int, float)) and a >= b
    return False


def guidance(event, hints=0, attempts=0):
    """Pure, shared-catalog rules; returns questions before more explicit guidance."""
    progress = event.progress
    complete = len(progress.get('missions', {}))
    base = dict(source='local-rules', expression='curious', scanning=False, mission=event.mission,
                hintLevel=min(hints, 2), attempts=attempts, step=0, totalSteps=0, issue=None)
    intent = event.event
    if intent == 'question':
        q = event.question.lower()
        topic = next((t for t in TOPICS if re.search(t['pattern'], q)), None)
        if topic and re.search(r'what|how|teach|explain|деген|қалай',q):
            return {**base,'title':topic['title'],'text':topic['text'],'scanning':True}
        if re.search(r'progress|score|xp|level|прогресс|нәтиже', q): intent = 'progress'
        elif re.search(r'why|mistake|wrong|неге|қате', q): intent = 'explain'
        elif re.search(r'practice|real life|teach|lesson|үйрет', q): intent = 'lesson'
        elif not re.search(r'help|hint|next|mfa|password|phish|backup|hash|network|session|evidence|көмек', q):
            return {**base, 'title': 'Cybersecurity tutor', 'text': 'I am a local, rule-based tutor for these seven operations. Ask about the current mission, a mistake, practical skills or your saved progress. I do not browse the web or invent answers.'}
    if intent == 'greeting':
        return {**base, 'expression':'happy', 'title':'Secure channel online', 'text':"Welcome back, Agent Nova! I'm CY-BOT, your little cyber companion. Press F whenever you need me. We will investigate, test and learn together. Your city is ready to explore."}
    if intent == 'progress':
        return {**base, 'title':'Your saved progress', 'text':f"You have saved results for {complete} of seven operations and earned {progress.get('xp', 0)} XP. Your best results stay saved. Cyber DNA compares measured skills; an unmeasured skill is not a failure."}
    if not event.mission:
        context = event.context.lower()
        text = ('This terminal opens an operation. Press E when its action prompt appears.' if 'terminal' in context else
                'At a building entrance, press E to go inside. Find its operation terminal and inspect the evidence before deciding.' if 'door' in context else
                'Stay on the sidewalk while the bus stops. Press E near a resident or stop to inspect it.' if 'bus' in context or 'npc' in context else
                'Explore the seven neon districts. Follow your map marker, approach a glowing door and press E. Inside, find the operation terminal. Press F for a hint about what you are actually doing.')
        return {**base, 'title':'Explore together', 'text':text}
    lesson = LESSONS[event.mission]
    state = derived_state(event.mission, event.state, progress)
    issue = next((r for r in lesson['rules'] if matches(r, state)), None)
    step = issue['step'] if issue else len(lesson['steps']) - 1
    base.update(step=step + 1, totalSteps=len(lesson['steps']), issue=issue['field'] if issue else None)
    if intent == 'lesson':
        text = lesson['practice']
    elif intent == 'submission' and event.score == 100:
        base['expression'] = 'happy'
        text = f"Good work! Your saved result is {event.score} out of 100. Explain why your controls address the risk. {lesson['practice']}"
    elif intent in ('mission_open', 'enter'):
        base['scanning'] = True
        text = f"{lesson['objective']} Step {step+1}: {lesson['steps'][step]}"
    elif issue:
        base['expression'] = 'concerned' if intent in ('action', 'submission', 'explain') else 'curious'
        base['scanning'] = True
        prefix = f"Your submitted result is {event.score} out of 100. " if intent == 'submission' and event.score is not None else ''
        detail = issue['question'] if hints == 0 and intent not in ('explain', 'submission', 'action') else issue['reason'] + ' ' + issue['question']
        if hints >= 2 or intent == 'explain': detail += ' ' + issue['next']
        text = prefix + detail
    else:
        base['expression'] = 'happy'
        text = f"Your current checks look consistent. {lesson['steps'][-1]} Submit the operation report when you can explain your reasoning."
    return {**base, 'title':lesson['name'], 'text':text}


class TutorStore:
    def __init__(self, path):
        self.path = Path(path); self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        with sqlite3.connect(self.path) as db:
            db.execute('CREATE TABLE IF NOT EXISTS tutor_events(id INTEGER PRIMARY KEY, time REAL, profile TEXT, mission TEXT, event TEXT, body TEXT, feedback TEXT)')
            db.execute('CREATE INDEX IF NOT EXISTS tutor_profile_mission ON tutor_events(profile,mission,id)')
    def handle(self, event):
        with self.lock, sqlite3.connect(self.path, timeout=10) as db:
            # Hints adapt within the latest mission attempt, independently per profile.
            start = db.execute("SELECT coalesce(max(id),0) FROM tutor_events WHERE profile=? AND mission IS ? AND (event='mission_open' OR (event='action' AND json_extract(body,'$.action')='reset'))", (event.profile,event.mission)).fetchone()[0]
            hints = db.execute("SELECT count(*) FROM tutor_events WHERE profile=? AND mission IS ? AND id>? AND event IN ('hint','explain')", (event.profile,event.mission,start)).fetchone()[0]
            attempts = db.execute("SELECT count(*) FROM tutor_events WHERE profile=? AND mission IS ? AND event='submission'", (event.profile,event.mission)).fetchone()[0]
            if event.event in ('hint', 'explain') and not event.state and event.mission:
                last = db.execute('SELECT body FROM tutor_events WHERE profile=? AND mission=? ORDER BY id DESC LIMIT 1',(event.profile,event.mission)).fetchone()
                if last: event.state = json.loads(last[0]).get('state', {})
            response = localize(guidance(event, hints, attempts),event)
            cursor = db.execute('INSERT INTO tutor_events(time,profile,mission,event,body,feedback) VALUES(?,?,?,?,?,?)', (time.time(),event.profile,event.mission,event.event,event.model_dump_json(),json.dumps(response)))
            response['eventId'] = cursor.lastrowid
            return response


class LocalSpeech:
    """Offline Windows SAPI synthesis to a bounded disk cache; no network or API key."""
    def __init__(self, directory):
        self.directory = Path(directory); self.directory.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
    def render(self, text):
        if os.name != 'nt': raise RuntimeError('Local Windows voice unavailable; use browser speech.')
        key = hashlib.sha256(('zira-v1:' + text).encode()).hexdigest()
        path = self.directory / (key + '.wav')
        with self.lock:
            if not path.exists():
                request = self.directory / (key + '.json')
                request.write_text(json.dumps({'text':text,'path':str(path)}),encoding='utf-8')
                try:
                    result = subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',str(ROOT/'tools/speak.ps1'),str(request)],capture_output=True,timeout=18,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
                    if result.returncode or not path.exists(): raise RuntimeError('Windows English voice could not synthesize.')
                finally: request.unlink(missing_ok=True)
                # Keep at most 120 clips. Exclude the file currently being served.
                for old in sorted(self.directory.glob('*.wav'),key=lambda p:p.stat().st_mtime,reverse=True)[120:]:
                    try: old.unlink()
                    except OSError: pass
        return path


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=650)


class SimulationRequest(BaseModel):
    profile: Literal['agent','demo'] = 'agent'
    mission: str
    action: Literal['open','command','read','browse','edit','reset','submit'] = 'open'
    payload: dict = Field(default_factory=dict)
    revision: int | None = Field(default=None, ge=0)
    measured: dict = Field(default_factory=dict)

    @model_validator(mode='after')
    def bounded(self):
        if len(json.dumps(self.payload))>4000 or any(not isinstance(v,(str,int,bool)) for v in self.payload.values()):raise ValueError('Invalid action payload')
        return self


def create_app(database, voice_directory=None):
    app = FastAPI(title='CY-BOT local tutor', version='3.0', docs_url=None, redoc_url=None)
    store = TutorStore(database)
    speech = KazakhSpeech(ROOT/'assets/audio/kk')
    simulations = SimulationStore(Path(database).with_name(Path(database).stem+'_simulations.db'))
    @app.post('/simulation')
    def simulate(body:SimulationRequest):
        try:return simulations.process(body.profile,body.mission,body.action,body.payload,body.revision,body.measured)
        except ValueError as exc:raise HTTPException(400,str(exc)) from exc
    @app.get('/health')
    def health(): return {'ready':True,'engine':'local-rules','service':'FastAPI','voice':'kk-KZ-AigulNeural','offline':'prepared-clips'}
    @app.post('/event')
    def event(body:TutorEvent):
        if body.simulation and body.mission:
            from simulation import tutor
            state=simulations.process(body.profile,body.mission)
            return tutor(state,body.event,body.question)
        return store.handle(body)
    @app.post('/speech')
    def speak(body:SpeechRequest):
        try: return FileResponse(speech.render(body.text), media_type='audio/mpeg')
        except (RuntimeError, subprocess.TimeoutExpired) as exc: raise HTTPException(503, str(exc)) from exc
    return app


def start_tutor(database):
    """Private random loopback port, reachable only through the same-origin host."""
    sock = socket.socket(); sock.bind(('127.0.0.1',0))
    app = create_app(database)
    service = uvicorn.Server(uvicorn.Config(app, log_level='warning', access_log=False))
    thread = threading.Thread(target=lambda:service.run(sockets=[sock]),daemon=True,name='cybot-fastapi')
    thread.start()
    deadline = time.monotonic()+8
    while not service.started and thread.is_alive() and time.monotonic()<deadline: time.sleep(.03)
    if not service.started: sock.close(); raise RuntimeError('CY-BOT FastAPI did not start')
    return service, thread, f'http://127.0.0.1:{sock.getsockname()[1]}'
