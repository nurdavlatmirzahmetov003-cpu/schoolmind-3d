# Security policy

The current 1.1 release is the supported development version.

Use GitHub's private vulnerability reporting for sensitive reports when enabled.
For other reports, open an issue describing impact without credentials, private
recordings, or personal calculator history. Never post an API key in an issue.

This release stores history locally using Room. Speech recognition availability
and network behavior depend on the Android recognition provider selected by the
user. The bundled spoken answers are local audio. The optional cloud-tutor setup
is documented separately in AI_TUTOR_SETUP.md.

Publication checks include a redacted Gitleaks scan. A clean scan is one check
and does not establish the absence of every security issue.
