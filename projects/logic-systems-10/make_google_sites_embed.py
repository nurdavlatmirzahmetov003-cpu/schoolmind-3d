"""Build one pasteable Google Sites embed snippet from the deployed static page."""
from base64 import b64encode
from pathlib import Path
import re

root = Path(__file__).parent
dist = root / "dist"
index = (dist / "index.html").read_text(encoding="utf-8")
styles = (dist / "styles.css").read_text(encoding="utf-8")
script = (dist / "app.js").read_text(encoding="utf-8")
body = re.search(r"<body>(.*?)</body>", index, re.S)
if body is None:
    raise RuntimeError("Missing HTML body")
content = body.group(1)
content = re.sub(r"\s*<script src=\"\./app\.js\" defer></script>", "", content)
for name in ("classroom", "circuit"):
    image = (dist / "assets" / f"{name}.webp").read_bytes()
    data_uri = "data:image/webp;base64," + b64encode(image).decode("ascii")
    content = content.replace(f'./assets/{name}.webp', data_uri)
if "./assets/" in content:
    raise RuntimeError("Unembedded local asset remains")
snippet = '<meta charset="utf-8">\n<style>\n' + styles + "\n</style>\n" + content + "\n<script>\n" + script + "\n</script>\n"
(root / "google-sites-embed.html").write_text(snippet, encoding="utf-8")
print("Google Sites embed ready:", len(snippet), "characters")
