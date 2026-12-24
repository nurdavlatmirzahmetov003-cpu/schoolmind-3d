from pathlib import Path
import shutil,json,tarfile,os
r=Path(__file__).resolve().parents[1];out=r/'design/study-code';out.mkdir(parents=True,exist_ok=True)
for name in ['src/study','public/study','public/fonts']:
 shutil.copytree(r/name,out/name,dirs_exist_ok=True)
(out/'src/pages').mkdir(parents=True,exist_ok=True);shutil.copy2(r/'src/pages/StudyStudioPage.tsx',out/'src/pages/StudyStudioPage.tsx')
(out/'src/auth').mkdir(exist_ok=True)
(out/'src/auth/session.ts').write_text("// This standalone Figma Code Layer is a local demo of the new Study Studio only.\nexport function useSession<T>(selector:(s:{user:{uid:string}})=>T):T{return selector({user:{uid:'figma-study-demo'}})}\n",encoding='utf-8')
for name in ['styles.css','sky-blue.css']:shutil.copy2(r/'src'/name,out/'src'/name)
for name in ['package.json','pnpm-lock.yaml','tsconfig.json','tsconfig.app.json','tsconfig.node.json','postcss.config.js','tailwind.config.js']:
 if (r/name).exists():shutil.copy2(r/name,out/name)
# Keep the source framework and locked dependency versions. Native services remain guarded by Capacitor.isNativePlatform().
package=json.loads((out/'package.json').read_text());package['name']='informatika-quest-study-studio';package['scripts']={'dev':'vite --host 0.0.0.0','build':'tsc -b && vite build','preview':'vite preview --host 0.0.0.0'};package['packageManager']='pnpm@11.25.0';(out/'package.json').write_text(json.dumps(package,indent=2)+'\n')
(out/'vite.config.ts').write_text("import {defineConfig} from 'vite'\nimport react from '@vitejs/plugin-react'\nexport default defineConfig({plugins:[react()],base:'./'})\n")
(out/'index.html').write_text('<!doctype html><html lang="kk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Оқу студиясы · Informatika Quest</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',encoding='utf-8')
(out/'src/main.tsx').write_text("import React from 'react'\nimport {createRoot} from 'react-dom/client'\nimport StudyStudioPage from './pages/StudyStudioPage'\nimport './styles.css'\nimport './sky-blue.css'\nimport './preview.css'\ncreateRoot(document.getElementById('root')!).render(<main className=\"study-figma-shell\"><div className=\"study-figma-note\">INFORMATIKA QUEST · ЖАҢА БЛОКТЫҢ ИНТЕРАКТИВТІ НҰСҚАСЫ</div><StudyStudioPage/></main>)\n",encoding='utf-8')
(out/'src/preview.css').write_text('body{background:#f3f9fc;margin:0}.study-figma-shell{max-width:1250px;margin:auto;padding:32px}.study-figma-note{font:9px system-ui;letter-spacing:1.5px;color:#8fabb8;margin-bottom:25px}@media(max-width:600px){.study-figma-shell{padding:18px 13px}}')
(out/'README.md').write_text('''# Оқу студиясы — интерактивті Figma нұсқасы

Informatika Quest 7.1 жаңа блогының жеке интерактивті көшірмесі. Барлық 10 құрал осы жерде жұмыс істейді. Кітапхана браузерде бөлек демо кеңістігінде сақталады. Бұл Android аккаунттарына кіретін сервер емес.

OCR worker, kaz/rus/eng модельдері, PDF worker, қазақша толық Noto Sans қарпі және үш тілдегі дайын медиа сабақ қоса берілген. Қазақша ISSAI Iseke моделі жинақта бар. Орысша Dmitri және English LJ Speech моделі бірінші қолданғанда жүктеліп, кэшке сақталады. Сөйлеу жергілікті жасалады; мәтін серверге жіберілмейді. Android Photo Picker, WAV синтезі және Android бөлісу/сақтау терезелері APK-да жұмыс істейді; вебте файл таңдағыш пен жүктеу қолданылады.

Субтитрлерді қолмен өңдеуге және импорттауға болады; автоматты транскрипция/аударма мәлімделмейді. Конспект ережелік талдаумен жасалады. PDF/DOCX экспорт мәтінді сақтайды, бастапқы импортталған құжаттың толық беттеуін сақтамайды.
''',encoding='utf-8')
scripts=out/'.figma/make';scripts.mkdir(parents=True,exist_ok=True)
commands={'install':'pnpm install --frozen-lockfile','dev':'exec pnpm exec vite --port "$PORT" --host "${FIGMA_DEV_SERVER_HOST:-0.0.0.0}" --strictPort','deploy-preview':'pnpm run build\n[[ -d dist ]]\nfigma make deploy-preview --build-dir dist','deploy':'pnpm run build\n[[ -d dist ]]\nfigma make deploy --build-dir dist'}
for name,body in commands.items():
 p=scripts/name;p.write_text('#!/usr/bin/env bash\nset -euo pipefail\n'+body+'\n',encoding='utf-8');os.chmod(p,0o755)
(out/'.mise.toml').write_text('[tools]\nnode = "24"\npnpm = "11.25.0"\n')
print(str(out))
