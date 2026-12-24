// Android debug APK құрастыру: Gradle 9.4.1 + Android Studio JBR (Java 25). Нәтиже: Ayala-AI.apk және public/ayala-ai.apk
import { execSync } from 'child_process'
import { rmSync, copyFileSync, readdirSync, existsSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
const env = { ...process.env }
env.JAVA_HOME ||= 'C:/Program Files/Android/Android Studio/jbr'
env.ANDROID_HOME ||= join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'); env.ANDROID_SDK_ROOT ||= env.ANDROID_HOME
const dists = join(homedir(), '.gradle', 'wrapper', 'dists', 'gradle-9.4.1-bin')
let gradle = 'gradlew.bat'
if (existsSync(dists)) { const h = readdirSync(dists).find(d => existsSync(join(dists, d, 'gradle-9.4.1'))); if (h) gradle = `"${join(dists, h, 'gradle-9.4.1', 'bin', 'gradle.bat')}"` }
// Сайттағы жүктеу үшін тұрған APK қосымшаның ішіне кіріп кетпесін (әйтпесе көлемі ~30 МБ-қа өседі)
rmSync('android/app/src/main/assets/public/ayala-ai.apk', { force: true })
execSync(`${gradle} assembleDebug --no-daemon -q`, { cwd: 'android', env, stdio: 'inherit' })
const apk = 'android/app/build/outputs/apk/debug/app-debug.apk'
copyFileSync(apk, 'Ayala-AI.apk'); copyFileSync(apk, 'public/ayala-ai.apk')
console.log('APK дайын: Ayala-AI.apk')
