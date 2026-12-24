"""Set up a local Python 3.10 environment, then launch CyberQuest."""
from pathlib import Path
import os, subprocess, sys, venv

ROOT = Path(__file__).resolve().parent
def main():
    if sys.version_info[:2] != (3, 10):
        raise RuntimeError('Install Python 3.10 (64-bit) and run START_CYBERQUEST.bat again.')
    python = ROOT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if not python.exists():
        print('Creating the local Python 3.10 environment...', flush=True)
        venv.EnvBuilder(with_pip=True).create(ROOT / '.venv')
    marker = ROOT / '.venv/dependencies-installed.txt'
    requirements = ROOT / 'requirements-lock.txt'
    signature = requirements.read_text(encoding='utf-8')
    if not marker.exists() or marker.read_text(encoding='utf-8') != signature:
        print('Installing bundled dependencies...', flush=True)
        subprocess.run([str(python), '-m', 'pip', 'install', '--no-index', '--find-links', str(ROOT/'wheelhouse'), '-r', str(requirements)], check=True)
        subprocess.run([str(python), '-m', 'pip', 'check'], check=True)
        marker.write_text(signature, encoding='utf-8')
    if '--check' in sys.argv:
        subprocess.run([str(python), '-c', 'import server, tutor_service, edge_tts; print("Portable imports OK")'], cwd=ROOT, check=True)
        return
    subprocess.run([str(python), str(ROOT/'launch.py')], cwd=ROOT, check=True)

if __name__ == '__main__':
    try: main()
    except Exception as exc:
        print('CyberQuest could not start:', exc)
        sys.exit(1)
