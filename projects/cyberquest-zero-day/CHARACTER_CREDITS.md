Current player: the user-supplied character.glb. See CHARACTER_INTEGRATION.md and assets/characters/character-source.json for its embedded Standard licence and attribution. The older Nova information below describes the retained historical asset.

# Agent Nova — model provenance

The runtime character is `assets/characters/nova.glb` (2,251,580 bytes; 27,810 triangles; nine animation clips). Its base mesh and painted textures derive from **Vita**, an old-beta VRoid Studio sample by **pixiv Inc.** The downloaded source's embedded VRM metadata specifies `licenseName: CC0`, `allowedUserName: Everyone`, and permits commercial use. It contains no external runtime URLs.

- Source download: https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/beta/Vita.vrm
- Official old-beta sample-model terms: https://vroid.pixiv.help/hc/en-us/articles/4402614652569
- Official sample-model rename announcement (Vita → AvatarSample_F): https://vroid.pixiv.help/hc/en-us/articles/4402035114777
- CC0: https://creativecommons.org/publicdomain/zero/1.0/
- Source SHA-256: `f2bf78f28a24e2f75f5ca0b6c3b646654c394e4b03592dfaa0d0633ef0972b4d`
- Runtime SHA-256: see `assets/characters/nova.manifest.json`.

CyberQuest changes: purple material palette, curved armor and wrist terminal attached to the rig, shared-material primitive merging, unused-vertex removal, embedded texture resizing/compression, removal of unused facial morphs while retaining blink, and nine newly authored skeletal clips. The clips are keyframed game animations, not motion capture. Hair sway and blinking are added at runtime.

The asset is an ordinary glTF 2.0 binary with embedded mesh buffers, textures, skin weights, inverse bind matrices and animation samplers. No VRM plugin, avatar service, network connection, account, API key, or Blender installation is required by the game.

Rebuild with the existing development environment:

```powershell
..\CyberQuest\.venv\Scripts\python.exe tools/build_nova.py PATH_TO_Vita.vrm
```

The offline pipeline uses NumPy and Pillow, already present in this project's Python environment. They are build tools; the game server itself still uses the Python standard library and the existing progress engine.
