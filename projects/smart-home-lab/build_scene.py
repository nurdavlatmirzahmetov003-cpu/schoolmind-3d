from pathlib import Path
import math
import shutil
import time

import zmq
from coppeliasim_zmqremoteapi_client import RemoteAPIClient
from PIL import Image

ROOT = Path(__file__).resolve().parent
NATIVE = Path('D:/CoppeliaSim_results/Smart_Home_Lab')
client = RemoteAPIClient(port=23004)
client.socket.setsockopt(zmq.RCVTIMEO, 15000)
client.socket.setsockopt(zmq.LINGER, 0)
sim = client.require('sim')

NAVY = [.055, .108, .17]
CREAM = [.94, .92, .86]
WOOD = [.64, .43, .27]
WHITE = [.95, .97, 1.0]
TEAL = [.06, .66, .60]
GOLD = [1.0, .67, .17]
BLUE = [.18, .56, .85]
GREEN = [.23, .63, .30]
RED = [.91, .25, .25]
VIOLET = [.59, .40, .81]
METAL = [.48, .57, .64]


def group(name, parent=-1, p=(0, 0, 0)):
    h = sim.createDummy(.012)
    sim.setObjectAlias(h, name)
    sim.setObjectParent(h, parent, False)
    sim.setObjectPosition(h, parent, list(p))
    sim.setObjectInt32Param(h, sim.objintparam_visibility_layer, 0)
    return h


def shape(name, size, p, color, parent, kind=None, r=(0, 0, 0), emission=None):
    h = sim.createPrimitiveShape(kind or sim.primitiveshape_cuboid, list(size), 0)
    sim.setObjectAlias(h, name)
    sim.setObjectParent(h, parent, False)
    sim.setObjectPosition(h, parent, list(p))
    if any(r):
        sim.setObjectOrientation(h, parent, list(r))
    sim.setShapeColor(h, None, sim.colorcomponent_ambient_diffuse, color)
    if emission:
        sim.setShapeColor(h, None, sim.colorcomponent_emission, emission)
    sim.setObjectInt32Param(h, sim.shapeintparam_static, 1)
    sim.setObjectInt32Param(h, sim.shapeintparam_respondable, 0)
    sim.setObjectSpecialProperty(h, sim.objectspecialproperty_renderable)
    return h


def ball(name, size, p, color, parent):
    return shape(name, size, p, color, parent, sim.primitiveshape_spheroid)


def cylinder(name, diameter, length, p, color, parent, r=(0, 0, 0)):
    return shape(name, (diameter, diameter, length), p, color, parent, sim.primitiveshape_cylinder, r)


def line(name, a, b, diameter, color, parent):
    delta = [y-x for x,y in zip(a,b)]
    length = math.sqrt(sum(v*v for v in delta))
    z_axis = [v/length for v in delta]
    x_axis = [1,0,0] if abs(z_axis[2])>.999999 else [-z_axis[1],z_axis[0],0]
    norm = math.sqrt(sum(v*v for v in x_axis))
    x_axis = [v/norm for v in x_axis]
    y_axis = [z_axis[1]*x_axis[2]-z_axis[2]*x_axis[1],
              z_axis[2]*x_axis[0]-z_axis[0]*x_axis[2],
              z_axis[0]*x_axis[1]-z_axis[1]*x_axis[0]]
    midpoint = [(x+y)/2 for x,y in zip(a,b)]
    h = cylinder(name,diameter,length,midpoint,color,parent)
    sim.setObjectMatrix(h,parent,[v for i in range(3) for v in (x_axis[i],y_axis[i],z_axis[i],midpoint[i])])
    return h


def text(label, p, height, color, parent, upright=False):
    h = sim.generateTextShape(label, color, height, True)
    sim.setObjectAlias(h, 'Label_' + label.replace(' ', '_'))
    sim.setObjectParent(h, parent, False)
    sim.setObjectPosition(h, parent, list(p))
    if upright:
        sim.setObjectOrientation(h, parent, [math.pi/2, 0, 0])
    return h


def joint(name, parent, p, kind, r):
    h = sim.createJoint(kind, sim.jointmode_kinematic, 0, [.035, .025])
    sim.setObjectAlias(h, name)
    sim.setObjectParent(h, parent, False)
    sim.setObjectPosition(h, parent, list(p))
    sim.setObjectOrientation(h, parent, list(r))
    sim.setObjectInt32Param(h, sim.objintparam_visibility_layer, 0)
    sim.setJointInterval(h, kind == sim.joint_revolute, [0, .78])
    return h


def camera_matrix(target, offset):
    position = [a+b for a,b in zip(target, offset)]
    n = math.sqrt(sum(v*v for v in offset))
    forward = [-v/n for v in offset]
    nx = math.hypot(forward[0], forward[1])
    right = [-forward[1]/nx, forward[0]/nx, 0]
    up = [forward[1]*right[2]-forward[2]*right[1], forward[2]*right[0]-forward[0]*right[2], forward[0]*right[1]-forward[1]*right[0]]
    return [v for i in range(3) for v in (right[i], up[i], forward[i], position[i])]


def bay(name, title, caption, x, y, color):
    h = group(name, house, (x,y,0))
    shape('Platform', (3.46,2.84,.13), (0,0,.065), CREAM, h)
    shape('Accent_rail', (3.46,.065,.12), (0,-1.44,.073), color, h)
    shape('Nameplate', (3.45,.115,.52), (0,1.32,1.85), NAVY, h)
    shape('Wall', (3.45,.10,1.57), (0,1.34,.85), [.77,.82,.82], h)
    shape('Accent_band', (3.43,.03,.043), (0,1.25,1.62), color, h)
    text(title,(0,1.249,1.94),.19,WHITE,h,True)
    text(caption,(0,1.246,1.73),.085,color,h,True)
    shape('Number_tile', (.53,.32,.012), (-1.39,-1.18,.137), color, h)
    text(title[:2], (-1.39,-1.18,.15), .13, NAVY, h)
    return h


def module(name, label, p, accent, parent):
    h = group(name, parent, p)
    shape('PCB', (.65,.44,.04), (0,0,0), [.08,.26,.22], h)
    shape('IC', (.27,.22,.063), (-.06,.02,.048), NAVY,h)
    for i in range(4):
        shape('Terminal', (.045,.07,.05), (-.23+.12*i,-.175,.048), GOLD,h)
    led = ball(name+'_LED',(.085,.085,.052),(.23,.095,.051),accent,h)
    text(label,(0,.30,.01),.089,NAVY,h)
    return h, led


if sim.getSimulationState() != sim.simulation_stopped:
    sim.stopSimulation()
    for _ in range(40):
        if sim.getSimulationState() == sim.simulation_stopped:
            break
        time.sleep(.1)
    else:
        raise RuntimeError('The smart home simulation did not stop.')

sim.loadScene('D:/CoppeliaSim_results/Practicals_10_15/14_multitask_team.ttt')
keep = {'DefaultCamera','XYZCameraProxy','DefaultLights','Floor','EvidenceCamera'}
trash = [h for h in sim.getObjectsInTree(sim.handle_scene, sim.handle_all, 1)
         if sim.getObjectParent(h) == -1 and sim.getObjectAlias(h) not in keep]
for h in trash:
    sim.removeObjects(sim.getObjectsInTree(h, sim.handle_all, 0))
floor = sim.getObject('/Floor')
sim.setShapeBB(floor, [12.15,9.0,.18])
sim.setObjectPosition(floor, -1, [0,-.36,-.12])
sim.setShapeTexture(floor,-1,0,0,[1,1])
sim.setShapeColor(floor,None,sim.colorcomponent_ambient_diffuse,[.19,.29,.38])
house = group('Smart_Home_Lab')
refs = {}
zones = []

p = bay('01_PIR', '01  SMART LIGHT', 'PIR  /  GPIO  /  RELAY', -3.72, 1.79, GOLD)
zones.append([-3.72,1.79]); refs['zone1']=p
shape('Mat',(1.22,2.30,.021),(-.86,-.05,.147),[.31,.41,.44],p)
shape('Door_jamb',(.12,.20,1.36),(-1.45,-1.26,.81),WOOD,p)
shape('Door_jamb',(.12,.20,1.36),(-.28,-1.26,.81),WOOD,p)
shape('Door_lintel',(1.29,.20,.12),(-.865,-1.26,1.50),WOOD,p)
shape('Sofa_base',(1.23,.65,.28),(.76,.60,.32),NAVY,p)
shape('Sofa_back',(1.23,.16,.52),(.76,.88,.53),TEAL,p)
for x in (.47,1.03):
    shape('Cushion',(.51,.48,.11),(x,.54,.51),[.32,.73,.68],p)
shape('Lamp_pole',(.055,.055,1.12),(1.43,.36,.74),NAVY,p)
line('Lamp_arm',(1.43,.36,1.30),(.83,.36,1.30),.045,NAVY,p)
cylinder('Lamp_shade',.46,.13,(.83,.36,1.29),GOLD,p)
refs['lamp'] = ball('Light_bulb',(.35,.35,.14),(.83,.36,1.19),[.37,.31,.22],p)
refs['pool'] = shape('Light_pool',(1.19,.86,.010),(.82,-.18,.143),[.45,.37,.23],p)
refs['pir_led'] = ball('PIR_LED',(.09,.09,.075),(-1.42,-.55,.66),GOLD,p)
ball('PIR_Fresnel_dome',(.23,.23,.16),(-1.40,-.55,.54),WHITE,p)
_, refs['relay1'] = module('Lamp_relay','RELAY',(.82,-.92,.185),GOLD,p)
visitor = group('Visitor',p,(-.86,-1.11,.13)); refs['visitor']=visitor
refs['torso'] = shape('Visitor_torso',(.31,.24,.35),(0,0,.47),BLUE,visitor)
ball('Visitor_head',(.24,.24,.26),(0,0,.78),[.86,.62,.44],visitor)
for i,x in enumerate((-.092,.092)):
    leg = group('Leg_'+str(i),visitor,(x,0,.32)); refs['leg'+str(i)]=leg
    shape('Trouser',(.115,.13,.28),(0,0,-.13),NAVY,leg)
    shape('Shoe',(.14,.21,.075),(0,.035,-.28),[.12,.17,.20],leg)
    shape('Arm',(.095,.11,.29),(x*2.22,0,.46),BLUE,visitor)
ray = sim.createProximitySensor(sim.proximitysensor_ray,16,5,[16,16,1,1,1,1,0,0],[0,1.26,0,0,0,0,0,0,0,0,0,0,.012,0,0])
sim.setObjectAlias(ray,'PIR_motion_proxy')
sim.setObjectParent(ray,p,False)
sim.setObjectMatrix(ray,p,[0,0,1,-1.43,1,0,0,-.55,0,1,0,.61]);refs['pir']=ray

p = bay('02_DHT22', '02  CLIMATE', 'DHT22  /  28 C ON  /  25 C OFF', 0,1.79, BLUE)
zones.append([0,1.79]);refs['zone2']=p
shape('Desk', (1.38,.80,.69), (-.76,.53,.49),WOOD,p)
shape('Desk_top',(1.46,.88,.07),(-.76,.53,.86),CREAM,p)
_, refs['temp_led'] = module('DHT22_board','DHT22',(-.76,.34,.93),BLUE,p)
shape('DHT22_case',(.32,.23,.12),(-.84,.38,1.00),WHITE,p)
for i in range(5):
    shape('DHT22_vent',(.023,.15,.01),(-.95+.055*i,.38,1.066),METAL,p)
shape('Fan_base',(1.03,.62,.12),(.81,.45,.2),NAVY,p)
cylinder('Fan_pedestal',.12,.70,(.81,.45,.60),METAL,p)
cylinder('Fan_shell',1.00,.12,(.81,.45,1.10),NAVY,p,(math.pi/2,0,0))
cylinder('Fan_inner',.89,.023,(.81,.372,1.10),[.37,.45,.50],p,(math.pi/2,0,0))
j = joint('Fan_motor',p,(.81,.337,1.10),sim.joint_revolute,(math.pi/2,0,0));refs['fan_joint']=j
cylinder('Fan_hub',.23,.09,(0,0,.058),NAVY,j)
for i in range(5):
    a = i*math.tau/5
    shape('Blade',(.33,.12,.037),(.242*math.cos(a),.242*math.sin(a),.042),BLUE,j,r=(0,0,a+.27))
for i in range(12):
    a=i*math.tau/12;b=(i+1)*math.tau/12
    line('Guard_rim',(.81+.445*math.cos(a),.233,1.10+.445*math.sin(a)),(.81+.445*math.cos(b),.233,1.10+.445*math.sin(b)),.027,METAL,p)
_,refs['relay2']=module('Fan_relay','RELAY',(.80,-.78,.18),BLUE,p)

p = bay('03_SOIL', '03  IRRIGATION', 'SOIL  /  ADC  /  PUMP', 3.72,1.79,GREEN)
zones.append([3.72,1.79]);refs['zone3']=p
for i, x in enumerate((-.75,.38)):
    cylinder('Ceramic_planter',.75,.43,(x,.56,.36),[.75,.37,.23],p)
    cylinder('Pot_rim',.80,.10,(x,.56,.55),[.88,.48,.29],p)
    cylinder('Soil',.69,.032,(x,.56,.61),[.26,.16,.09],p)
    line('Stem',(x,.56,.61),(x,.56,1.36),.043,GREEN,p)
    for k in range(6):
        a=k*2.399
        leaf=ball('Leaf',(.44,.21,.075),(x+.18*math.cos(a),.56+.16*math.sin(a),.78+.103*k),[.12+.035*k,.49+.045*k,.18],p)
        sim.setObjectOrientation(leaf,p,[0,-.48,a])
shape('Moisture_probe',(.085,.05,.39),(.13,.34,.70),GOLD,p)
_,refs['soil_led']=module('Soil_ADC','ADC',(-1.02,-.54,.18),GREEN,p)
shape('Water_reservoir',(.62,.64,.67),(1.18,.65,.48),NAVY,p)
refs['water_fill']=shape('Water_gauge',(.25,.025,.43),(1.18,.315,.49),BLUE,p)
shape('Pump',(.52,.51,.30),(1.11,-.56,.30),METAL,p)
_,refs['relay3']=module('Pump_relay','RELAY',(.21,-.87,.18),GREEN,p)
j=joint('Pump_motor',p,(1.11,-.56,.47),sim.joint_revolute,(0,0,0));refs['pump_joint']=j
shape('Pump_impeller',(.37,.085,.045),(0,0,.018),TEAL,j)
for a,b in [((1.12,-.56,.48),(1.12,-.56,1.32)),((1.12,-.56,1.32),(.38,-.56,1.32)),((.38,-.56,1.32),(.38,.47,1.32))]:
    line('Water_pipe',a,b,.046,BLUE,p)
line('Pump_inlet',(1.18,.36,.40),(1.11,-.41,.35),.046,BLUE,p)
refs['drops']=[ball('Water_droplet',(.066,.066,.11),(.38,.47,1.15-i*.1),BLUE,p) for i in range(6)]

p = bay('04_GAS', '04  GAS ALERT', 'MQ  /  SIREN  /  PHONE DEMO', -3.72,-1.68,RED)
zones.append([-3.72,-1.68]);refs['zone4']=p
shape('Kitchen_cabinet',(1.71,.82,.69),(-.62,.56,.49),WOOD,p)
shape('Kitchen_counter',(1.80,.89,.075),(-.62,.56,.86),CREAM,p)
shape('Stove', (1.31,.65,.07),(-.64,.54,.93),NAVY,p)
for x in (-.98,-.34):
    cylinder('Hob',.43,.035,(x,.54,.978),METAL,p)
    cylinder('Burner',.29,.037,(x,.54,1.007),NAVY,p)
refs['gas_cloud']=[ball('Gas_marker',(.28,.24,.23),(-.64+.18*math.cos(i*2),.54+.12*math.sin(i*2),1.12+.079*i),[.58,.70,.68],p) for i in range(6)]
mq,refs['gas_led']=module('Gas_sensor','MQ / ADC',(-1.09,-.62,.18),RED,p)
cylinder('MQ_metal_mesh',.20,.14,(-.14,0,.09),METAL,mq)
cylinder('Alarm_base',.31,.12,(.39,.88,.22),NAVY,p)
refs['alarm']=ball('Siren_beacon',(.27,.27,.29),(.39,.88,.39),[.27,.10,.11],p)
shape('Phone_stand',(.64,.43,.16),(1.03,.52,.23),METAL,p)
shape('Phone',(.70,.12,1.08),(1.03,.61,.82),NAVY,p)
refs['phone']=shape('Phone_screen',(.61,.022,.93),(1.03,.542,.81),[.10,.18,.24],p)
phone_msg = text('GAS!',(1.03,.520,.91),.17,WHITE,p,True)
refs['phone_text']=sim.getObjectsInTree(phone_msg,sim.sceneobject_shape,0)
text('ALERT DEMO',(1.03,.518,.64),.072,WHITE,p,True)

p=bay('05_LUX','05  SMART CURTAIN','LUX  /  H-BRIDGE  /  MOTOR',0,-1.68,VIOLET)
zones.append([0,-1.68]);refs['zone5']=p
shape('Window_frame',(2.72,.18,1.36),(0,1.13,.94),NAVY,p)
refs['window']=shape('Window_glass',(2.52,.043,1.18),(0,1.02,.94),[.21,.36,.57],p)
for x in (-.83,0,.83):
    shape('Window_mullion',(.033,.065,1.18),(x,.988,.94),WHITE,p)
shape('Window_sill',(2.86,.27,.09),(0,.975,.28),CREAM,p)
line('Curtain_rail',(-1.56,.83,1.61),(1.56,.83,1.61),.060,METAL,p)
for index, side in enumerate((-1,1)):
    j=joint('Curtain_slide_'+str(index),p,(side*.63,.82,.94),sim.joint_prismatic,(0,side*math.pi/2,0))
    refs['curtain'+str(index)]=j
    for k in range(8):
        q=-.56+.16*k
        # The joint's local Z is the travel direction in world X.
        shape('Fabric_fold',(1.24,.105,.165),(0,(-.017 if k%2 else .017),q),VIOLET if k%2 else [.72,.57,.89],j)
cylinder('Curtain_motor',.21,.29,(1.41,.82,1.61),NAVY,p,(0,math.pi/2,0))
_, refs['lux_led']=module('Lux_sensor','LUX',(-.96,-.49,.18),VIOLET,p)
_, refs['driver5']=module('H_bridge','DRIVER',(.94,-.49,.18),VIOLET,p)
shape('Bench',(1.09,.47,.15),(0,-.47,.24),WOOD,p)

p=bay('06_PI_HUB','HUB  RASPBERRY PI','SENSE   >   DECIDE   >   ACT',3.72,-1.68,TEAL)
zones.append([3.72,-1.68]);refs['zone6']=p
shape('Workbench',(2.66,1.46,.14),(0,.30,.68),WOOD,p)
for x in (-1.19,1.19):
    shape('Leg',(.17,1.16,.52),(x,.30,.40),NAVY,p)
pcb=group('Raspberry_Pi_40_pin',p,(0,.32,.79))
shape('Pi_PCB',(1.82,1.15,.065),(0,0,0),[.10,.43,.28],pcb)
shape('SoC',(.46,.46,.095),(-.24,-.06,.08),NAVY,pcb)
shape('RAM',(.35,.30,.08),(.22,-.11,.074),NAVY,pcb)
for y in (.32,-.12,-.48):
    shape('USB_Ethernet',(.42,.28,.21),(.83,y,.135),METAL,pcb)
for row in range(2):
    for i in range(20):
        shape('GPIO_pin',(.025,.025,.10),(-.78+i*.068,.38+.086*row,.093),GOLD,pcb)
refs['pi_led']=ball('GPIO_activity',(.10,.10,.062),(-.76,-.37,.071),TEAL,pcb)
for i,(label,color) in enumerate(zip(('SENSOR','PYTHON','OUTPUT'),(BLUE,TEAL,GOLD))):
    x=-.96+i*.96
    shape('Flow_tile',(.86,.35,.022),(x,-.83,.145),color,p)
    text(label,(x,-.83,.17),.096,NAVY,p)
    if i<2: text('>',(x+.48,-.83,.17),.105,WHITE,p)

rover=group('Guide_rover',house,(3.72,-3.57,0));refs['rover']=rover
shape('Chassis',(.63,.47,.19),(0,0,.20),TEAL,rover)
shape('Face',(.39,.085,.25),(0,-.221,.40),NAVY,rover)
shape('Roof',(.48,.36,.095),(0,0,.48),WHITE,rover)
for i,x in enumerate((-.284,.284)):
    j=joint('Guide_wheel_'+str(i),rover,(x,0,.16),sim.joint_revolute,(0,math.pi/2,0));refs['wheel'+str(i)]=j
    cylinder('Tire',.30,.10,(0,0,0),NAVY,j)
    cylinder('Hubcap',.15,.112,(0,0,0),METAL,j)
    eye=ball('Guide_eye',(.101,.046,.084),(-.108+.216*i,-.277,.428),WHITE,rover)
    refs['eye'+str(i)]=eye
line('Antenna',(0,.06,.50),(0,.06,.67),.025,NAVY,rover)
refs['guide_led']=ball('Guide_LED',(.083,.083,.083),(0,.06,.69),TEAL,rover)

shape('Front_header',(11.48,.59,.034),(0,-4.30,.025),NAVY,house)
text('SMART HOME LAB',(0,-4.27,.059),.27,WHITE,house)
for x in (-5.23,-4.90,4.90,5.23):
    ball('Header_LED',(.13,.13,.08),(x,-4.29,.081),TEAL,house)
for i in range(28):
    shape('Aisle_dash',(.20,.027,.011),(-5.25+.389*i,-3.57,.008),[.55,.70,.71],house)

default_light=sim.getObjectsInTree(sim.handle_scene,sim.sceneobject_light,0)[0]
lamp_light=sim.copyPasteObjects([default_light],0)[0]
sim.setObjectAlias(lamp_light,'Virtual_lamp_light')
sim.setObjectParent(lamp_light,refs['zone1'],False)
sim.setObjectPosition(lamp_light,refs['zone1'],[.83,.36,1.16])
sim.setObjectInt32Param(lamp_light,sim.objintparam_visibility_layer,0)
sim.setLightParameters(lamp_light,0,None,[.58,.38,.16],[0,0,0]);refs['lamp_light']=lamp_light

default_camera=sim.getObject('/DefaultCamera')
sim.removeObjects([sim.getObject('/EvidenceCamera')])
evidence=sim.createVisionSensor(1+2+4+64+128,[1600,900,0,0],
                               [.05,60,math.radians(55),.02,0,0,.91,.94,.96,0,0])
sim.setObjectAlias(evidence,'EvidenceCamera')
sim.setObjectInt32Param(evidence,sim.objintparam_visibility_layer,0)
matrix=camera_matrix([0,-.62,.23],[4.2,-10.6,17.3])
for h, parameter in ((default_camera,sim.camerafloatparam_perspective_angle),(evidence,sim.visionfloatparam_perspective_angle)):
    sim.setObjectMatrix(h,-1,matrix)
    sim.setObjectFloatParam(h,parameter,math.radians(55))
for key in ('drops','gas_cloud','phone_text'):
    for h in refs[key]:
        sim.setObjectInt32Param(h,sim.objintparam_visibility_layer,0)

# Resolve object paths after reloading so the packaged script is independent of saved handles.
paths = {}
for key, value in refs.items():
    if isinstance(value,list):
        paths[key]=[sim.getObjectAlias(h, 2) for h in value]
    else:
        paths[key]=sim.getObjectAlias(value,2)
source=(ROOT/'controller.py').read_text(encoding='utf-8')+'\nOBJECTS = '+repr(paths)+'\nZONES = '+repr(zones)+'\n'
compile(source,'Smart_Home_Python','exec')
script=sim.createScript(sim.scripttype_simulation,source,0,'python')
sim.setObjectParent(script,house,False)
sim.setObjectAlias(script,'Smart_Home_Python')
sim.setBoolProperty(house,'collapsed',True)
sim.setObjectSelection([])
sim.setBoolParam(sim.boolparam_realtime_simulation,True)
NATIVE.mkdir(exist_ok=True)
native_scene = NATIVE/'Smart_Home_Lab.ttt'
sim.saveScene(str(native_scene))
if not native_scene.is_file() or native_scene.stat().st_size < 10000:
    raise RuntimeError('CoppeliaSim did not write the scene file.')
shutil.copy2(native_scene,ROOT/native_scene.name)
(ROOT/'Smart_Home_Python.py').write_text(source,encoding='utf-8')
(ROOT/'images').mkdir(exist_ok=True)
sim.handleVisionSensor(evidence)
raw,res=sim.getVisionSensorImg(evidence)
Image.frombytes('RGB',tuple(res),bytes(raw)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(ROOT/'images'/'sim_overview.png')
print('SCENE SAVED',len(sim.getObjectsInTree(house,sim.handle_all,0)),flush=True)
client.socket.close(0)
