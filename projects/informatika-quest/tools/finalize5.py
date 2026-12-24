from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'src/components/QuestMascot.tsx';s=p.read_text(encoding='utf-8')
for a,b in {'#c8f8e8':'#d2efff','#73cdaf':'#7bc4ed','#e7fdf6':'#edfaff','#baf3e0':'#b9e5ff','#65e6b0':'#f3d16a'}.items():s=s.replace(a,b)
p.write_text(s,encoding='utf-8')
p=root/'android/app/src/main/java/kz/informatika/quest/QuestClassroomPlugin.java';s=p.read_text(encoding='utf-8').replace('import java.nio.file.Files;','import java.io.FileOutputStream;').replace('Files.write(file.toPath(),bytes);','try(FileOutputStream output=new FileOutputStream(file)){output.write(bytes);}')
p.write_text(s,encoding='utf-8')
p=root/'README.md';s=p.read_text(encoding='utf-8');s=s.replace('# INFORMATIKA QUEST','# INFORMATIKA QUEST\n\n**5.0.0 · Campus & 360 Worlds:** оффлайн QR қатысу, жеке студент логиндері, мұғалім панелі, сабақ кестесі, үй тапсырмасы, бағалар/хабарламалар және CSV есеп. [Бастау нұсқаулығы](START-HERE-5.0.0.md).\n\nТөменде алдыңғы нұсқалардың тарихы.',1);p.write_text(s,encoding='utf-8')
