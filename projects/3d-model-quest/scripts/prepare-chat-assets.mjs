import {mkdir,writeFile} from 'node:fs/promises';
import {voiceTexts} from '../src/chat/content.js';
import {voiceId,speechText} from '../src/chat/engine.js';
await mkdir('.sites-runtime',{recursive:true});
const unique=[...new Set(voiceTexts)];
await writeFile('.sites-runtime/voice-texts.json',JSON.stringify(unique.map(text=>({id:voiceId(text),text,spoken:speechText(text)})),null,2));
console.log(`${unique.length} Kazakh narration segments prepared.`);
