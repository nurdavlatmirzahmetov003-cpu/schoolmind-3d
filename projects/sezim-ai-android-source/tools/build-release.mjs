// Google Play үшін қол қойылған шығарылым: AAB (Play Console-ға) + release APK (тікелей тарату үшін)
// Кілт: D:/ЖИН ЖОБА/ayala-release/keystore.properties (немесе AYALA_KEYSTORE_PROPS). Нәтиже: ayala-release/ ішінде.
import { execSync } from 'child_process'
import { readFileSync, rmSync, copyFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'fs'
import { homedir } from 'os'
import { join, resolve } from 'path'
const env = { ...process.env }
env.JAVA_HOME ||= 'C:/Program Files/Android/Android Studio/jbr'
env.ANDROID_HOME ||= join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'); env.ANDROID_SDK_ROOT ||= env.ANDROID_HOME
const props = process.env.AYALA_KEYSTORE_PROPS || resolve('..', 'ayala-release', 'keystore.properties')
if (!existsSync(props)) { console.error('Кілт табылмады: ' + props); process.exit(1) }
const dists = join(homedir(), '.gradle', 'wrapper', 'dists', 'gradle-9.4.1-bin')
let gradle = 'gradlew.bat'
if (existsSync(dists)) { const h = readdirSync(dists).find(d => existsSync(join(dists, d, 'gradle-9.4.1'))); if (h) gradle = `"${join(dists, h, 'gradle-9.4.1', 'bin', 'gradle.bat')}"` }
// Сайттағы жүктеу үшін тұрған APK қосымшаның ішіне кіріп кетпесін (әйтпесе көлемі ~30 МБ-қа өседі)
rmSync('android/app/src/main/assets/public/ayala-ai.apk', { force: true })
execSync(`${gradle} bundleRelease assembleRelease --no-daemon -q`, { cwd: 'android', env, stdio: 'inherit' })
const ver = readFileSync('android/app/build.gradle', 'utf8').match(/versionName "([^"]+)"/)[1]
const out = resolve('..', 'ayala-release'); mkdirSync(out, { recursive: true })
const aab = 'android/app/build/outputs/bundle/release/app-release.aab', apk = 'android/app/build/outputs/apk/release/app-release.apk'
copyFileSync(aab, join(out, `Ayala-AI-${ver}.aab`)); copyFileSync(apk, join(out, `Ayala-AI-${ver}-release.apk`))
const mb = (f) => (statSync(f).size / 1048576).toFixed(1) + ' МБ'
console.log(`AAB: ${join(out, `Ayala-AI-${ver}.aab`)} (${mb(aab)})\nAPK: ${join(out, `Ayala-AI-${ver}-release.apk`)} (${mb(apk)})`)
