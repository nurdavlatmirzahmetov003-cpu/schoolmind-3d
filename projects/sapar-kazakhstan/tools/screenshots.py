from pathlib import Path
import subprocess,time,xml.etree.ElementTree as ET,re
ROOT=Path(__file__).resolve().parents[1]
ADB=Path('C:/Users/USER/AppData/Local/Android/Sdk/platform-tools/adb.exe')
OUT=ROOT/'delivery/screenshots';OUT.mkdir(parents=True,exist_ok=True)
def adb(*args):return subprocess.run([str(ADB),'-s','emulator-5556',*args],capture_output=True,check=True)
def dump():
    adb('shell','uiautomator','dump','/sdcard/sapar-ui.xml')
    return ET.fromstring(adb('shell','cat','/sdcard/sapar-ui.xml').stdout)
def tap(text):
    for n in dump().iter('node'):
        if text==n.attrib.get('text') or text==n.attrib.get('content-desc'):
            x1,y1,x2,y2=map(int,re.findall(r'\d+',n.attrib['bounds']));adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2));time.sleep(1.3);return
    raise ValueError('Visible text not found: '+text)
def shot(name):
    (OUT/(name+'.png')).write_bytes(adb('exec-out','screencap','-p').stdout)
def wait_text(text):
    deadline=time.monotonic()+25
    while time.monotonic()<deadline:
        if any(text in n.attrib.get('text','') for n in dump().iter('node')):
            time.sleep(.8);return
        time.sleep(.5)
    raise ValueError('Screen did not appear: '+text)
def start():
    adb('shell','am','force-stop','kz.sapar.travel')
    adb('shell','am','start','-W','-n','kz.sapar.travel/.WelcomeActivity');time.sleep(3)
if __name__=='__main__':
    start();wait_text('Sapar-мен бірге');shot('00-welcome');tap('Саяхатқа шығу  →');wait_text('Сапарыңа шабыт');shot('00-popular-tours');tap('Барлық 32 бағытты ашу  →');wait_text('Әр сапар —');shot('01-catalogue')
    for n in dump().iter('node'):
        if n.attrib.get('text'): print(n.attrib.get('text'),n.attrib.get('bounds'),flush=True)
