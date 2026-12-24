"""CoppeliaSim smart home lab. The input adapter models sensors and GPIO in simulation."""

from dataclasses import dataclass
import json
import math
import os
from pathlib import Path
import struct
import tempfile
import wave


@dataclass
class SensorReadings:
    motion: bool = False
    temperature: float = 24.0
    soil: float = 66.0
    gas: float = 12.0
    lux: float = 130.0


class HomeLogic:
    """Keep output state between thresholds and notify once per gas episode."""

    def __init__(self):
        self.last_motion = -math.inf
        self.lamp = False
        self.fan = False
        self.pump = False
        self.alarm = False
        self.curtain_open = False
        self.notifications = 0

    def update(self, now, readings):
        if readings.motion:
            self.last_motion = now
        self.lamp = now - self.last_motion < 5.0
        if readings.temperature > 28:
            self.fan = True
        elif readings.temperature <= 25:
            self.fan = False
        if readings.soil < 35:
            self.pump = True
        elif readings.soil >= 60:
            self.pump = False
        if readings.gas >= 55 and not self.alarm:
            self.alarm = True
            self.notifications += 1
        elif readings.gas <= 30:
            self.alarm = False
        if readings.lux >= 550:
            self.curtain_open = True
        elif readings.lux <= 220:
            self.curtain_open = False


class AlarmAudio:
    def __init__(self):
        self.path = None
        self.running = False
        self.enabled = True
        try:
            import winsound
        except ImportError:
            self.backend = None
            return
        self.backend = winsound
        fd, path = tempfile.mkstemp(prefix='coppelia_home_alarm_', suffix='.wav')
        os.close(fd)
        self.path = Path(path)
        sample_rate = 16000
        with wave.open(path, 'wb') as tone:
            tone.setparams((1, 2, sample_rate, 0, 'NONE', 'not compressed'))
            frames = bytearray()
            for i in range(sample_rate):
                sec = i / sample_rate
                level = 0.15 if (sec < .22 or .35 < sec < .57) else 0
                frames.extend(struct.pack('<h', int(32767*level*math.sin(2*math.pi*790*sec))))
            tone.writeframes(frames)

    def set_active(self, active):
        requested = active and self.enabled and self.backend is not None
        if requested == self.running:
            return
        if requested:
            w = self.backend
            try:
                w.PlaySound(str(self.path), w.SND_FILENAME | w.SND_ASYNC | w.SND_LOOP | w.SND_NODEFAULT)
            except RuntimeError:
                self.enabled = False
                return
        else:
            self.backend.PlaySound(None, 0)
        self.running = requested

    def close(self):
        self.set_active(False)
        if self.path:
            self.path.unlink(missing_ok=True)


UI = '''<ui title="Smart Home Lab | GPIO" placement="relative" position="-12,65" closeable="false" activate="false">
<label text="SMART HOME LAB  |  Raspberry Pi" style="font-size:17px;font-weight:bold;color:#08776e"/>
<label id="11" text="Тәжірибені таңдаңыз" style="font-weight:bold"/>
<group layout="hbox" flat="true">
<button id="100" text="▶ Барлығы" on-click="on_button"/>
<button id="101" text="01 Шам" on-click="on_button"/>
<button id="102" text="02 Климат" on-click="on_button"/>
</group>
<group layout="hbox" flat="true">
<button id="103" text="03 Суару" on-click="on_button"/>
<button id="104" text="04 Газ" on-click="on_button"/>
<button id="105" text="05 Перде" on-click="on_button"/>
</group>
<label id="21" text="PIR"/>
<label id="22" text="DHT22"/>
<label id="23" text="Топырақ"/>
<label id="24" text="Газ"/>
<label id="25" text="Жарық"/>
<label id="12" text="Хабарлама журналы"/>
<group layout="form" flat="true">
<label text="°C"/><hslider id="31" minimum="15" maximum="40" on-change="on_slider"/>
<label text="Ылғал %"/><hslider id="32" minimum="0" maximum="100" on-change="on_slider"/>
<label text="Газ индексі"/><hslider id="33" minimum="0" maximum="100" on-change="on_slider"/>
<label text="Жарық лк"/><hslider id="34" minimum="0" maximum="900" on-change="on_slider"/>
</group>
<group layout="hbox" flat="true">
<button id="110" text="Келуші кірсін" on-click="on_button"/>
<button id="111" text="Шолу" on-click="on_button"/>
<button id="112" text="Дыбыс" on-click="on_button"/>
</group>
</ui>'''

TITLES = ['Дайын', '01  Ақылды жарықтандыру', '02  Температураны реттеу',
          '03  Өсімдікті суару', '04  Газ дабылы', '05  Ақылды перде']
DURATIONS = [0, 8.0, 7.0, 8.0, 7.0, 9.0]
ACCENTS = [[.06,.66,.60],[1,.67,.17],[.18,.56,.85],[.23,.63,.30],[.91,.25,.25],[.59,.40,.81]]


def camera_matrix(target, offset):
    position = [a+b for a,b in zip(target,offset)]
    length = math.sqrt(sum(v*v for v in offset))
    forward = [-v/length for v in offset]
    nx = math.hypot(forward[0],forward[1])
    right = [-forward[1]/nx,forward[0]/nx,0]
    up = [forward[1]*right[2], forward[2]*right[0], forward[0]*right[1]-forward[1]*right[0]]
    return [v for i in range(3) for v in (right[i],up[i],forward[i],position[i])]


def approach(value, target, maximum_change):
    return value + max(-maximum_change, min(maximum_change, target-value))


class SmartHouse:
    def __init__(self, sim_api, ui_api):
        self.sim, self.ui_api = sim_api, ui_api
        self.obj = {k: ([sim_api.getObject(path) for path in v] if isinstance(v,list) else sim_api.getObject(v))
                    for k,v in OBJECTS.items()}
        self.camera = sim_api.getObject('/DefaultCamera')
        self.overview = sim_api.getObjectMatrix(self.camera,-1)
        self.audio = AlarmAudio()
        self.ui = ui_api.create(UI)
        self.readings = SensorReadings()
        self.logic = HomeLogic()
        self.sequence = []
        self.active = 0
        self.stage_start = 0
        self.visit_start = None
        self.curtain_position = 0
        self.fan_angle = 0
        self.pump_angle = 0
        self.rover_x = 3.72
        self.last_y = -1.11
        self.last_ui = -1
        self.last_status = None
        self.last_alert = 'Телефон макеті • хабарлама жоқ'
        self.sim.clearStringSignal('smart_home_status')
        self.sim.clearInt32Signal('smart_home_request')
        self.update_ui(0)
        self.render(0,0)

    def select(self, scenario):
        self.readings = SensorReadings()
        self.logic = HomeLogic()
        self.last_alert = 'Телефон макеті • хабарлама жоқ'
        self.last_status = None
        self.sequence = list(range(1,6)) if scenario == 0 else [scenario]
        self.activate(self.sequence.pop(0))

    def activate(self, active):
        self.active = active
        self.stage_start = self.sim.getSimulationTime()
        if active == 1:
            self.visit_start = self.stage_start+.48
            self.last_y = -1.11
        if active == 3:
            self.readings.soil = 66
        self.update_ui(self.stage_start)

    def set_manual(self, widget, value):
        self.sequence.clear()
        self.active = 0
        names = {31:'temperature',32:'soil',33:'gas',34:'lux'}
        setattr(self.readings,names[widget],float(value))

    def environment(self, now, dt):
        elapsed = now-self.stage_start
        if self.active and elapsed >= DURATIONS[self.active]:
            if self.sequence:
                self.activate(self.sequence.pop(0))
                elapsed = 0
            else:
                self.active = 0
        if self.active == 2:
            self.readings.temperature = 24 if elapsed<.7 else 31 if elapsed<3.0 else 27 if elapsed<5.1 else 25
        elif self.active == 3 and .5 <= elapsed < .5+dt+.000001:
            self.readings.soil = 28
        elif self.active == 4:
            self.readings.gas = 12 if elapsed<.7 else 72 if elapsed<4.9 else 19
        elif self.active == 5:
            self.readings.lux = 130 if elapsed<.65 else 720 if elapsed<3.65 else 400 if elapsed<5.1 else 135

        # Water raises the simulated moisture reading through a simple feedback model.
        if self.logic.pump:
            self.readings.soil = min(100,self.readings.soil+8.0*dt)

        self.readings.motion = False
        if self.visit_start is not None:
            phase = min(1,max(0,(now-self.visit_start)/2.4))
            y = -1.11+1.67*phase
            self.sim.setObjectPosition(self.obj['visitor'],self.obj['zone1'],[-.86,y,.13])
            moving = abs(y-self.last_y)>.002
            if moving:
                detected = self.sim.checkProximitySensor(self.obj['pir'], self.obj['torso'])[0] > 0
                self.readings.motion = detected
            for i in range(2):
                angle = (.40*math.sin(phase*8*math.pi+i*math.pi)) if moving else 0
                self.sim.setObjectOrientation(self.obj['leg'+str(i)],self.obj['visitor'],[angle,0,0])
            self.last_y = y
            if phase >= 1:
                self.visit_start = None

    def light(self, key, color, level):
        self.sim.setShapeColor(self.obj[key],None,self.sim.colorcomponent_emission,[v*level for v in color])

    def visibility(self, keys, visible):
        for h in self.obj[keys]:
            self.sim.setObjectInt32Param(h,self.sim.objintparam_visibility_layer,1 if visible else 0)

    def render(self, now, dt):
        l,r = self.logic,self.readings
        state = (l.lamp,l.fan,l.pump,l.alarm,l.curtain_open,r.motion,l.notifications)
        if state != self.last_status:
            self.light('lamp',[1,.75,.33],.95 if l.lamp else 0)
            self.sim.setLightParameters(self.obj['lamp_light'],int(l.lamp),None,[.58,.38,.16],[0,0,0])
            self.sim.setShapeColor(self.obj['pool'],None,self.sim.colorcomponent_ambient_diffuse,
                                   [1,.80,.42] if l.lamp else [.45,.37,.23])
            for key, idx, active in [('relay1',1,l.lamp),('relay2',2,l.fan),('relay3',3,l.pump),('pir_led',1,r.motion),('gas_led',4,l.alarm)]:
                self.light(key,ACCENTS[idx],.85 if active else 0)
            self.visibility('drops',l.pump)
            self.visibility('gas_cloud',l.alarm)
            self.visibility('phone_text',l.alarm)
            self.sim.setShapeColor(self.obj['phone'],None,self.sim.colorcomponent_ambient_diffuse,[.82,.18,.20] if l.alarm else [.10,.18,.24])
            if self.last_status is None or state[:5] != self.last_status[:5]:
                self.sim.addLog(self.sim.verbosity_scriptinfos,
                                f'GPIO | lamp={int(l.lamp)} fan={int(l.fan)} pump={int(l.pump)} alarm={int(l.alarm)} curtain={int(l.curtain_open)}')
            if l.notifications and (self.last_status is None or l.notifications>self.last_status[-1]):
                self.last_alert = f'{now:.1f} с · GAS! · жергілікті хабарлама №{l.notifications}'
                self.sim.addLog(self.sim.verbosity_scriptinfos,self.last_alert)
            self.last_status = state
        if l.fan:
            self.fan_angle = (self.fan_angle+dt*16)%math.tau
            self.sim.setJointPosition(self.obj['fan_joint'],self.fan_angle)
        if l.pump:
            self.pump_angle = (self.pump_angle+dt*11)%math.tau
            self.sim.setJointPosition(self.obj['pump_joint'],self.pump_angle)
            for i, handle in enumerate(self.obj['drops']):
                z = 1.24-(i*.105+now*.84)%.61
                self.sim.setObjectPosition(handle,self.obj['zone3'],[.38,.47,z])
        self.light('alarm',[1,.08,.12],.95 if l.alarm and now%.5<.29 else 0)
        self.audio.set_active(l.alarm)
        self.curtain_position = approach(self.curtain_position,.78 if l.curtain_open else 0,dt*.50)
        for i in range(2):
            self.sim.setJointPosition(self.obj['curtain'+str(i)],self.curtain_position)
        sun = min(1,r.lux/800)
        self.sim.setShapeColor(self.obj['window'],None,self.sim.colorcomponent_ambient_diffuse,[.12+.44*sun,.25+.49*sun,.48+.44*sun])
        target = ZONES[self.active-1][0] if self.active else 3.72
        old = self.rover_x
        self.rover_x = approach(self.rover_x,target,dt*2.35)
        if old != self.rover_x:
            self.sim.setObjectPosition(self.obj['rover'],self.sim.handle_world,[self.rover_x,-3.57,0])
            heading = 0 if abs(self.rover_x-target)<.001 else math.copysign(math.pi/2,self.rover_x-old)
            self.sim.setObjectOrientation(self.obj['rover'],self.sim.handle_world,[0,0,heading])
            for i in range(2):
                h = self.obj['wheel'+str(i)]
                self.sim.setJointPosition(h,self.sim.getJointPosition(h)+abs(self.rover_x-old)/.15)
        accent = ACCENTS[self.active]
        self.light('guide_led',accent,.85)
        self.light('pi_led',accent,.7 if any(state[:5]) else .1)

    def update_ui(self, now):
        u,h,l,r = self.ui_api,self.ui,self.logic,self.readings
        lamp = 'жанды' if l.lamp else 'сөнді'
        fan = 'айналып тұр' if l.fan else 'тоқтады'
        pump = 'суарып тұр' if l.pump else 'тоқтады'
        alarm = 'ДАБЫЛ' if l.alarm else 'қалыпты'
        curtain = round(self.curtain_position/.78*100)
        remaining = max(0,5-(now-l.last_motion)) if l.lamp else 0
        u.setLabelText(h,11,TITLES[self.active] if self.active else 'Қолмен басқару немесе тәжірибе таңдаңыз')
        u.setLabelText(h,21,f'01  PIR {int(r.motion)}  |  Шам {lamp}  |  {remaining:.1f} с')
        u.setLabelText(h,22,f'02  DHT22 {r.temperature:.0f} °C  |  Желдеткіш {fan}')
        u.setLabelText(h,23,f'03  Топырақ {r.soil:.0f}%  |  Сорғы {pump}')
        u.setLabelText(h,24,f'04  Газ {r.gas:.0f}/100  |  {alarm}  |  Хабарлама {l.notifications}')
        u.setLabelText(h,25,f'05  Жарық {r.lux:.0f} лк  |  Перде {curtain}% ашық')
        u.setLabelText(h,12,self.last_alert)
        for widget,value in ((31,r.temperature),(32,r.soil),(33,r.gas),(34,r.lux)):
            u.setSliderValue(h,widget,round(value),True)

    def update(self):
        now,dt = self.sim.getSimulationTime(),self.sim.getSimulationTimeStep()
        request = self.sim.getInt32Signal('smart_home_request')
        if request is not None:
            self.sim.clearInt32Signal('smart_home_request')
            if 0 <= request <= 5:
                self.select(request)
        self.environment(now,dt)
        self.logic.update(now,self.readings)
        self.render(now,dt)
        if now-self.last_ui >= .12:
            self.update_ui(now)
            self.last_ui = now
        self.sim.setStringSignal('smart_home_status',json.dumps(dict(
            now=now,active=self.active,readings=vars(self.readings),
            logic={k:v for k,v in vars(self.logic).items() if k!='last_motion'},
            last_motion=self.logic.last_motion if math.isfinite(self.logic.last_motion) else None,
            curtain_position=self.curtain_position,audio=self.audio.running,alert=self.last_alert)))

    def focus(self, zone):
        x,y = ZONES[zone-1]
        offset = [1.34,-1.72,5.30] if zone<=3 else [1.62,-4.0,4.1]
        self.sim.setObjectMatrix(self.camera,-1,camera_matrix([x,y,.82],offset))


def sysCall_init():
    global lab
    lab = SmartHouse(require('sim'),require('simUI'))


def sysCall_actuation():
    lab.update()


def sysCall_cleanup():
    if 'lab' in globals():
        lab.audio.close()
        lab.sim.setObjectMatrix(lab.camera,-1,lab.overview)
        lab.ui_api.destroy(lab.ui)


def on_button(ui, widget):
    if 100 <= widget <= 105:
        lab.select(widget-100)
        if widget == 100:
            lab.sim.setObjectMatrix(lab.camera,-1,lab.overview)
        else:
            lab.focus(widget-100)
    elif widget == 110:
        lab.visit_start = lab.sim.getSimulationTime()
        lab.last_y = -1.11
    elif widget == 111:
        lab.sim.setObjectMatrix(lab.camera,-1,lab.overview)
    elif widget == 112:
        lab.audio.enabled = not lab.audio.enabled
        lab.ui_api.setButtonText(lab.ui,112,'Дыбыс қосулы' if lab.audio.enabled else 'Дыбыс өшірулі')


def on_slider(ui, widget, value):
    lab.set_manual(widget,value)

OBJECTS = {'zone1': '/Smart_Home_Lab/01_PIR', 'lamp': '/Smart_Home_Lab/01_PIR/Light_bulb', 'pool': '/Smart_Home_Lab/01_PIR/Light_pool', 'pir_led': '/Smart_Home_Lab/01_PIR/PIR_LED', 'relay1': '/Smart_Home_Lab/01_PIR/Lamp_relay/Lamp_relay_LED', 'visitor': '/Smart_Home_Lab/01_PIR/Visitor', 'torso': '/Smart_Home_Lab/01_PIR/Visitor/Visitor_torso', 'leg0': '/Smart_Home_Lab/01_PIR/Visitor/Leg_0', 'leg1': '/Smart_Home_Lab/01_PIR/Visitor/Leg_1', 'pir': '/Smart_Home_Lab/01_PIR/PIR_motion_proxy', 'zone2': '/Smart_Home_Lab/02_DHT22', 'temp_led': '/Smart_Home_Lab/02_DHT22/DHT22_board/DHT22_board_LED', 'fan_joint': '/Smart_Home_Lab/02_DHT22/Fan_motor', 'relay2': '/Smart_Home_Lab/02_DHT22/Fan_relay/Fan_relay_LED', 'zone3': '/Smart_Home_Lab/03_SOIL', 'soil_led': '/Smart_Home_Lab/03_SOIL/Soil_ADC/Soil_ADC_LED', 'water_fill': '/Smart_Home_Lab/03_SOIL/Water_gauge', 'relay3': '/Smart_Home_Lab/03_SOIL/Pump_relay/Pump_relay_LED', 'pump_joint': '/Smart_Home_Lab/03_SOIL/Pump_motor', 'drops': ['/Smart_Home_Lab/03_SOIL/Water_droplet[0]', '/Smart_Home_Lab/03_SOIL/Water_droplet[1]', '/Smart_Home_Lab/03_SOIL/Water_droplet[2]', '/Smart_Home_Lab/03_SOIL/Water_droplet[3]', '/Smart_Home_Lab/03_SOIL/Water_droplet[4]', '/Smart_Home_Lab/03_SOIL/Water_droplet[5]'], 'zone4': '/Smart_Home_Lab/04_GAS', 'gas_cloud': ['/Smart_Home_Lab/04_GAS/Gas_marker[0]', '/Smart_Home_Lab/04_GAS/Gas_marker[1]', '/Smart_Home_Lab/04_GAS/Gas_marker[2]', '/Smart_Home_Lab/04_GAS/Gas_marker[3]', '/Smart_Home_Lab/04_GAS/Gas_marker[4]', '/Smart_Home_Lab/04_GAS/Gas_marker[5]'], 'gas_led': '/Smart_Home_Lab/04_GAS/Gas_sensor/Gas_sensor_LED', 'alarm': '/Smart_Home_Lab/04_GAS/Siren_beacon', 'phone': '/Smart_Home_Lab/04_GAS/Phone_screen', 'phone_text': ['/Smart_Home_Lab/04_GAS/Label_GAS_/text'], 'zone5': '/Smart_Home_Lab/05_LUX', 'window': '/Smart_Home_Lab/05_LUX/Window_glass', 'curtain0': '/Smart_Home_Lab/05_LUX/Curtain_slide_0', 'curtain1': '/Smart_Home_Lab/05_LUX/Curtain_slide_1', 'lux_led': '/Smart_Home_Lab/05_LUX/Lux_sensor/Lux_sensor_LED', 'driver5': '/Smart_Home_Lab/05_LUX/H_bridge/H_bridge_LED', 'zone6': '/Smart_Home_Lab/06_PI_HUB', 'pi_led': '/Smart_Home_Lab/06_PI_HUB/Raspberry_Pi_40_pin/GPIO_activity', 'rover': '/Smart_Home_Lab/Guide_rover', 'wheel0': '/Smart_Home_Lab/Guide_rover/Guide_wheel_0', 'eye0': '/Smart_Home_Lab/Guide_rover/Guide_eye[0]', 'wheel1': '/Smart_Home_Lab/Guide_rover/Guide_wheel_1', 'eye1': '/Smart_Home_Lab/Guide_rover/Guide_eye[1]', 'guide_led': '/Smart_Home_Lab/Guide_rover/Guide_LED', 'lamp_light': '/Smart_Home_Lab/01_PIR/Virtual_lamp_light'}
ZONES = [[-3.72, 1.79], [0, 1.79], [3.72, 1.79], [-3.72, -1.68], [0, -1.68], [3.72, -1.68]]
