"""AYU's free Kazakh voice (edge-tts, kk-KZ-AigulNeural): reads {text, voice, rate, pitch, volume, out} as JSON on stdin
and writes an MP3. Called by tools/site-api.mjs when Gemini's voice is off or unavailable."""
import asyncio, json, sys
import edge_tts

async def main():
    a = json.loads(sys.stdin.buffer.read().decode('utf-8'))
    await edge_tts.Communicate(a['text'], a.get('voice', 'kk-KZ-AigulNeural'), rate=a.get('rate', '+0%'), pitch=a.get('pitch', '+0Hz'), volume=a.get('volume', '+0%')).save(a['out'])

asyncio.run(main())
