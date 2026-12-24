from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'app/src/main/java/kz/sapar/travel/BookingActivity.java'
s=p.read_text(encoding='utf-8').replace('name.setId(101);phone.setId(102);email.setId(103);note.setId(104);','')
s=s.replace('i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP','i.putExtra("page","Өтінімдер");i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP')
p.write_text(s,encoding='utf-8')
p=root/'app/src/main/java/kz/sapar/travel/DetailActivity.java'
p.write_text(p.read_text(encoding='utf-8').replace('place.category.toUpperCase()','place.category.toUpperCase(java.util.Locale.ROOT)'),encoding='utf-8')
p=root/'app/src/main/java/kz/sapar/travel/MainActivity.java'
s=p.read_text(encoding='utf-8').replace('super.onCreate(state);if(state!=null)','super.onCreate(state);page=getIntent().getStringExtra("page")==null?"Каталог":getIntent().getStringExtra("page");if(state!=null)')
s=s.replace('    @Override protected void onSaveInstanceState','    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(intent.getStringExtra("page")!=null){page=intent.getStringExtra("page");show();}}\n    @Override protected void onSaveInstanceState')
p.write_text(s,encoding='utf-8')
