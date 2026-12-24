# AI_TUTOR_SETUP.md — Cloud AI configuration (optional)

The **MAX Voice Calculator** works fully without cloud AI: the AI Tutor tab
uses a built-in local knowledge base and the deterministic calculation engine.
This document explains how to enable cloud (Gemini) answers later if desired.

## Recommended architecture

Gemini is connected through **Firebase AI Logic** (no API key is ever stored
in the app). The local engine remains the single source of truth for numbers:

```
User question
→ (optional) AI extracts structured math intent
→ local deterministic engine calculates / verifies
→ AI (or local tutor) explains the verified result
```

## Steps

1. In Android Studio: **Tools → Firebase → AI Logic with Gemini API → Get started**,
   or create a project at https://console.firebase.google.com and add this app
   (package `com.example.voicecalculator`).
2. Add the `google-services.json` file to `app/` (this file is per-developer
   and must NOT be committed to public repositories).
3. Add to the root `build.gradle.kts`:
   ```kotlin
   plugins {
       id("com.google.gms.google-services") version "4.4.2" apply false
   }
   ```
   and to `app/build.gradle.kts`:
   ```kotlin
   plugins {
       id("com.google.gms.google-services")
   }
   implementation("com.google.firebase:firebase-ai")
   ```
4. Enable **App Check** in the Firebase console (recommended by Google).
5. Implement a `CloudTutor` class that calls the Firebase AI SDK with a strict
   JSON response schema (expression / variables), validate it with the local
   parser, then calculate locally. Never display a number that the local
   engine could not verify.

Until these steps are done, the AI Tutor tab shows a friendly notice that
cloud answers are not configured — the rest of the app is unaffected.
