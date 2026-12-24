from pathlib import Path
r=Path('D:/CyberSafe-QA.avd');r.mkdir(exist_ok=True)
p=r/'config.ini'
if not p.exists():
 text=Path('D:/SaparTestDevice.avd/config.ini').read_text().replace('AvdId=Sapar_Test_API36','AvdId=CyberSafe_QA').replace('avd.ini.displayname=Sapar Test API 36','avd.ini.displayname=CyberSafe QA').replace('disk.dataPartition.size=8G','disk.dataPartition.size=2G').replace('hw.cpu.ncore=6','hw.cpu.ncore=4').replace('hw.ramSize=2048','hw.ramSize=3072')
 p.write_text(text)
 ini=Path('C:/Users/USER/.android/avd/CyberSafe_QA.ini');assert not ini.exists();ini.write_text('avd.ini.encoding=UTF-8\npath=D:\\CyberSafe-QA.avd\ntarget=android-36.1\n')
print('Dedicated QA AVD:',r)
