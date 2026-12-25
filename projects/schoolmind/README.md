# SchoolMind

A Kazakh-language procedural 3D prototype that brings smart-school systems into one educational visualization. It illustrates an entrance/parking area, classroom sensors, attendance, cafeteria and school grounds, with indoor exploration and hardware exhibits.

## Read-only 3D preview

Serve this directory with `python -m http.server 8088 --bind 127.0.0.1`, then open `http://127.0.0.1:8088/`. The shared hosted portfolio protects the static preview with a password. The preview rendered successfully in a browser with no page errors.

## Local backend and hardware

The optional Python backend requires `requirements.txt` and private local environment configuration. Keep API credentials outside Git. Use a stable random `SCHOOLMIND_SECRET_KEY` for persistent sessions; otherwise the application generates a new secret each process start. The public preview does not enable the backend, hardware controls, personal attendance database or AI services. These paths are not newly validated as production systems.

## Source and data

Private databases, phone credentials, generated speech cache and downloaded model weights are excluded from public source and retained in the owner's encrypted backups. Preserve the upstream vendor notices. MIT applies to project-authored code, not third-party libraries or media.

The original project team credits, Kazakh instructions, architecture, references and historical feature descriptions are retained in [README_KK.md](README_KK.md).
