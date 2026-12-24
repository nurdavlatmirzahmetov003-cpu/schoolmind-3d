from pathlib import Path
import json
import math
import time

from PIL import Image
import zmq
from coppeliasim_zmqremoteapi_client import RemoteAPIClient
from controller import camera_matrix


ROOT = Path(__file__).resolve().parent
NATIVE = 'D:/CoppeliaSim_results/Smart_Home_Lab/Smart_Home_Lab.ttt'
client = RemoteAPIClient(port=23004)
client.socket.setsockopt(zmq.RCVTIMEO, 20000)
client.socket.setsockopt(zmq.LINGER, 0)
sim = client.require('sim')


def wait_stopped():
    if sim.getSimulationState() != sim.simulation_stopped:
        sim.stopSimulation()
    for _ in range(70):
        if sim.getSimulationState() == sim.simulation_stopped:
            return
        time.sleep(.1)
    raise RuntimeError('Simulation did not stop.')


def capture(name, zone):
    x,y,_=sim.getObjectPosition(sim.getObject('/Smart_Home_Lab/'+zone),-1)
    offset = [1.34,-1.72,5.30] if y>0 else [1.62,-4.0,4.1]
    sim.setObjectMatrix(evidence,-1,camera_matrix([x,y,.82],offset))
    sim.handleVisionSensor(evidence)
    raw,res=sim.getVisionSensorImg(evidence)
    image=Image.frombytes('RGB',tuple(res),bytes(raw)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    image.save(ROOT/'images'/f'{name}.png')
    captured.add(name)


wait_stopped()
sim.loadScene(NATIVE)
saved_code=sim.getStringProperty(sim.getObject('/Smart_Home_Lab/Smart_Home_Python'),'code')
assert saved_code==(ROOT/'Smart_Home_Python.py').read_text(encoding='utf8')
evidence=sim.getObject('/EvidenceCamera')
fan_joint=sim.getObject('/Smart_Home_Lab/02_DHT22/Fan_motor')
pump_joint=sim.getObject('/Smart_Home_Lab/03_SOIL/Pump_motor')
curtain_joint=sim.getObject('/Smart_Home_Lab/05_LUX/Curtain_slide_0')
sim.setBoolParam(sim.boolparam_realtime_simulation,False)
sim.setStepping(True)
sim.startSimulation()
sim.step()
sim.setInt32Signal('smart_home_request',0)
captured=set()
samples=[]
try:
    for tick in range(850):
        sim.step()
        if tick % 2:
            continue
        raw=sim.getStringSignal('smart_home_status')
        if not raw:
            continue
        state=json.loads(raw)
        now,active,readings,logic=(state[k] for k in ('now','active','readings','logic'))
        if active==2:
            state['fan_joint']=sim.getJointPosition(fan_joint)
        if active==3:
            state['pump_joint']=sim.getJointPosition(pump_joint)
        if active==5:
            state['curtain_joint']=sim.getJointPosition(curtain_joint)
        samples.append(state)
        if active==1 and logic['lamp'] and 1.8<now<3.4 and 'sim_01_lamp' not in captured:
            capture('sim_01_lamp','01_PIR')
        if active==2 and readings['temperature']==27 and logic['fan'] and 'sim_02_fan' not in captured:
            capture('sim_02_fan','02_DHT22')
        if active==3 and logic['pump'] and readings['soil']>39 and 'sim_03_pump' not in captured:
            capture('sim_03_pump','03_SOIL')
        if active==4 and logic['alarm'] and now%.5<.21 and 'sim_04_alarm' not in captured:
            capture('sim_04_alarm','04_GAS')
        if active==5 and state['curtain_position']>.77 and 'sim_05_curtain_open' not in captured:
            capture('sim_05_curtain_open','05_LUX')
        if active==5 and now>37.4 and state['curtain_position']<.01 and 'sim_05_curtain_closed' not in captured:
            capture('sim_05_curtain_closed','05_LUX')
        if active==0 and now>39:
            break
finally:
    sim.setStepping(False)
    wait_stopped()
    sim.setBoolParam(sim.boolparam_realtime_simulation,True)


def subset(zone, condition):
    return [s for s in samples if s['active']==zone and condition(s['readings'],s['logic'],s)]


def actuator_moved(rows, key):
    return len({round(s[key],3) for s in rows})>3


lamp= subset(1,lambda r,l,s:r['motion'] and l['lamp'])
lamp_off=subset(1,lambda r,l,s:not l['lamp'] and s['last_motion'] is not None)
fan_hot=subset(2,lambda r,l,s:r['temperature']==31 and l['fan'])
fan_hold=subset(2,lambda r,l,s:r['temperature']==27 and l['fan'])
fan_stop=subset(2,lambda r,l,s:r['temperature']==25 and not l['fan'])
pump_dry=subset(3,lambda r,l,s:r['soil']<35 and l['pump'])
pump_move=subset(3,lambda r,l,s:l['pump'])
pump_wet=subset(3,lambda r,l,s:bool(pump_move) and s['now']>pump_move[-1]['now'] and 60<=r['soil']<=60.5 and not l['pump'])
gas_alarm=subset(4,lambda r,l,s:r['gas']==72 and l['alarm'])
gas_clear=subset(4,lambda r,l,s:r['gas']==19 and not l['alarm'])
day=subset(5,lambda r,l,s:r['lux']==720 and abs(s['curtain_joint']-.78)<.002)
hold=subset(5,lambda r,l,s:r['lux']==400 and abs(s['curtain_joint']-.78)<.002)
night=subset(5,lambda r,l,s:r['lux']==135 and abs(s['curtain_joint'])<.002)
delay=lamp_off[0]['now']-lamp_off[0]['last_motion'] if lamp_off else None
checks=dict(
    pir_detected=bool(lamp),
    lamp_timeout=delay is not None and 5.0<=delay<5.2,
    fan_turns_on_and_rotates=actuator_moved(fan_hot,'fan_joint'),
    fan_holds_at_27=bool(fan_hold),
    fan_stops_at_25=bool(fan_stop),
    pump_turns_on_and_rotates=bool(pump_dry) and actuator_moved(pump_move,'pump_joint'),
    pump_stops_at_60=bool(pump_wet),
    gas_beacon_and_audio=bool(gas_alarm) and any(x['audio'] for x in gas_alarm),
    gas_one_local_notification=bool(gas_alarm) and all(x['logic']['notifications']==1 for x in gas_alarm),
    gas_alarm_clears=bool(gas_clear) and not any(x['audio'] for x in gas_clear),
    curtains_open_in_daylight=bool(day),
    curtains_hold_at_intermediate_light=bool(hold),
    curtains_close_at_night=bool(night),
    visual_evidence_complete=len(captured)==6,
)
result=dict(passed=all(checks.values()),checks=checks,metrics=dict(
    light_timeout_s=round(delay,2) if delay is not None else None,
    pump_start_moisture=round(pump_dry[0]['readings']['soil'],2) if pump_dry else None,
    pump_stop_moisture=round(pump_wet[0]['readings']['soil'],2) if pump_wet else None,
    curtain_open_m=round(day[0]['curtain_joint'],3) if day else None,
    notifications=gas_alarm[-1]['logic']['notifications'] if gas_alarm else None,
),images=sorted(captured))
(ROOT/'verification.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps(result,indent=2),flush=True)
if not result['passed']:
    (ROOT/'debug_trace.json').write_text(json.dumps(samples,indent=2),encoding='utf8')
    raise SystemExit(1)
client.socket.close(0)

