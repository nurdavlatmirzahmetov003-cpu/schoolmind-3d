"""Runtime for an individual smart home experiment in CoppeliaSim."""

from html import escape
import json
import math


class Experiment:
    def __init__(self, sim, ui):
        self.sim = sim
        self.ui_api = ui
        self.number = TASK['number']
        self.objects = {
            key: [sim.getObject(path) for path in value] if isinstance(value, list) else sim.getObject(value)
            for key, value in OBJECTS.items()
        }
        self.audio = AlarmAudio() if self.number == 4 else None
        self.angle = 0.0
        self.curtain_position = 0.0
        self.last_display = -1.0
        self.last_output = None
        self.ui = self.make_ui() if ui else None
        self.reset()

    def make_ui(self):
        title = escape(TASK['title'], quote=True)
        labels = ''.join(f'<label text="{escape(step, quote=True)}"/>' for step in TASK['steps'])
        slider = ''
        if self.number != 1:
            slider = (
                f'<label text="{escape(TASK["unit_name"])}"/>'
                f'<hslider id="30" minimum="{TASK["min"]}" maximum="{TASK["max"]}" on-change="on_slider"/>'
            )
        sound = '<button id="12" text="Дыбыс" on-click="on_button"/>' if self.audio else ''
        return self.ui_api.create(f'''<ui title="{title}" placement="relative" position="-12,60" closeable="false" activate="false">
          <label text="{title}" style="font-weight:bold;font-size:16px"/>
          <label id="1" text="Сенсор"/>
          <label id="2" text="Күй" style="font-weight:bold"/>
          <label id="3" text="Тәжірибе"/>
          <label text="Алгоритм" style="font-weight:bold"/>
          {labels}{slider}
          <group layout="hbox" flat="true"><button id="11" text="Қайта көрсету" on-click="on_button"/>{sound}</group>
        </ui>''')

    def reset(self):
        self.readings = SensorReadings()
        self.logic = HomeLogic()
        self.start = self.sim.getSimulationTime()
        self.auto = True
        self.last_y = -1.11
        self.last_output = None
        if self.audio:
            self.audio.set_active(False)

    def input_value(self, now, dt):
        elapsed = now-self.start
        r = self.readings
        if self.number == 1:
            phase = min(1.0, max(0.0, (elapsed-.45)/2.4))
            y = -1.11+1.67*phase
            self.sim.setObjectPosition(self.objects['visitor'], self.objects['zone1'], [-.86,y,.13])
            moving = abs(y-self.last_y)>.002
            r.motion = moving and self.sim.checkProximitySensor(self.objects['pir'],self.objects['torso'])[0]>0
            if moving or 0<phase<1:
                for i in range(2):
                    angle = .38*math.sin(phase*8*math.pi+i*math.pi) if moving else 0
                    self.sim.setObjectOrientation(self.objects[f'leg{i}'],self.objects['visitor'],[angle,0,0])
            self.last_y = y
        elif self.number == 2 and self.auto:
            r.temperature = 24 if elapsed<.7 else 31 if elapsed<3 else 27 if elapsed<5.1 else 25
        elif self.number == 3:
            if self.auto and .5 <= elapsed < .5+dt+.000001:
                r.soil = 28
            if self.logic.pump:
                r.soil = min(100,r.soil+8.0*dt)
        elif self.number == 4 and self.auto:
            r.gas = 12 if elapsed<.7 else 72 if elapsed<4.9 else 19
        elif self.number == 5 and self.auto:
            r.lux = 130 if elapsed<.65 else 720 if elapsed<3.65 else 400 if elapsed<5.1 else 135

    def glow(self, name, color, active):
        emission = [v*.88 for v in color] if active else [0,0,0]
        self.sim.setShapeColor(self.objects[name],None,self.sim.colorcomponent_emission,emission)

    def visible(self, name, enabled):
        for h in self.objects[name]:
            self.sim.setObjectInt32Param(h,self.sim.objintparam_visibility_layer,1 if enabled else 0)

    def render(self, now, dt, enabled):
        s,o = self.sim,self.objects
        accent = TASK['accent']
        changed = self.last_output != enabled
        if self.number == 1:
            if changed:
                self.glow('lamp',[1,.75,.33],enabled)
                self.glow('relay1',accent,enabled)
                s.setLightParameters(o['lamp_light'],int(enabled),None,[.58,.38,.16],[0,0,0])
                s.setShapeColor(o['pool'],None,s.colorcomponent_ambient_diffuse,[1,.80,.42] if enabled else [.45,.37,.23])
            self.glow('pir_led',accent,self.readings.motion)
        elif self.number == 2:
            if changed:
                self.glow('relay2',accent,enabled)
            if enabled:
                self.angle = (self.angle+dt*16)%math.tau
                s.setJointPosition(o['fan_joint'],self.angle)
        elif self.number == 3:
            if changed:
                self.glow('relay3',accent,enabled)
                self.visible('drops',enabled)
            if enabled:
                self.angle = (self.angle+dt*11)%math.tau
                s.setJointPosition(o['pump_joint'],self.angle)
                for i,h in enumerate(o['drops']):
                    z = 1.24-(i*.105+now*.84)%.61
                    s.setObjectPosition(h,o['zone3'],[.38,.47,z])
        elif self.number == 4:
            if changed:
                self.visible('gas_cloud',enabled)
                self.visible('phone_text',enabled)
                self.glow('gas_led',accent,enabled)
                s.setShapeColor(o['phone'],None,s.colorcomponent_ambient_diffuse,[.82,.18,.20] if enabled else [.10,.18,.24])
                if enabled:
                    s.addLog(s.verbosity_scriptinfos,f'GAS! Local alert {self.logic.notifications} at {now:.2f} s')
            self.glow('alarm',[1,.08,.12],enabled and now%.5<.30)
            self.audio.set_active(enabled)
        else:
            target = .78 if enabled else 0.0
            next_position = approach(self.curtain_position,target,dt*.5)
            if next_position != self.curtain_position:
                self.curtain_position = next_position
                for i in range(2):
                    s.setJointPosition(o[f'curtain{i}'],self.curtain_position)
            sunlight = min(1,self.readings.lux/800)
            s.setShapeColor(o['window'],None,s.colorcomponent_ambient_diffuse,[.12+.44*sunlight,.25+.49*sunlight,.48+.44*sunlight])
            self.glow('driver5',accent,abs(self.curtain_position-target)>.001)
        if changed:
            self.glow('output_led',accent,enabled)
            self.glow('pi_led',[.14,1,.83],enabled)
        self.last_output = enabled

    def display(self, now, value, enabled):
        if self.number == 1:
            remaining = max(0, 5.0-(now-self.logic.last_motion))
            state = f'Шам {"жанды" if enabled else "сөнді"}  |  Таймер {remaining:.1f} с'
        elif self.number == 2:
            state = f'Желдеткіш {"айналып тұр" if enabled else "тоқтады"}'
        elif self.number == 3:
            state = f'Сорғы {"суарып тұр" if enabled else "тоқтады"}'
        elif self.number == 4:
            state = f'{"ДАБЫЛ" if enabled else "Қалыпты"}  |  Ескерту {self.logic.notifications}'
        else:
            target = .78 if enabled else 0.0
            position = self.curtain_position
            verb = 'ашылып жатыр' if position < target-.001 else 'жабылып жатыр' if position > target+.001 else 'ашық' if enabled else 'жабық'
            state = f'Перде {verb}  |  {position/.78:.0%}'
        if self.ui:
            u = self.ui_api
            u.setLabelText(self.ui,1,f'{TASK["unit_name"]}  {value:g} {TASK["unit"]}')
            u.setLabelText(self.ui,2,state)
            u.setLabelText(self.ui,3,('Автоматты тәжірибе' if self.auto else 'Қолмен басқару') + f'  |  {now-self.start:.1f} с')
            if self.number != 1:
                u.setSliderValue(self.ui,30,round(value),True)

    def update(self):
        now = self.sim.getSimulationTime()
        dt = self.sim.getSimulationTimeStep()
        self.input_value(now,dt)
        self.logic.update(now,self.readings)
        value = getattr(self.readings,TASK['field'])
        enabled = getattr(self.logic,TASK['output'])
        self.render(now,dt,enabled)
        if now-self.last_display>.09:
            self.display(now,float(value),enabled)
            self.last_display = now
        self.sim.setStringSignal('single_lab_state',json.dumps(dict(
            number=self.number,time=now,value=value,enabled=enabled,
            last_motion=self.logic.last_motion if math.isfinite(self.logic.last_motion) else None,
            angle=self.angle,position=self.curtain_position,notifications=self.logic.notifications,
            audio=self.audio.running if self.audio else False)))


def sysCall_init():
    global lab
    sim = require('sim')
    ui = None if sim.getBoolParam(sim.boolparam_headless) else require('simUI')
    lab = Experiment(sim,ui)


def sysCall_actuation():
    lab.update()


def sysCall_cleanup():
    if lab.audio:
        lab.audio.close()
    if lab.ui:
        lab.ui_api.destroy(lab.ui)
    lab.sim.clearStringSignal('single_lab_state')


def on_button(ui, widget):
    if widget == 11:
        lab.reset()
    elif widget == 12 and lab.audio:
        lab.audio.enabled = not lab.audio.enabled
        lab.ui_api.setButtonText(ui,12,'Дыбыс қосулы' if lab.audio.enabled else 'Дыбыс өшірулі')


def on_slider(ui, widget, value):
    lab.auto = False
    setattr(lab.readings,TASK['field'],float(value))
