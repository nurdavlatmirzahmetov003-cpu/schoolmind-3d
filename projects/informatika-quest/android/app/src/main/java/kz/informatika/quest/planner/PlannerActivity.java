package kz.informatika.quest.planner;

import android.app.DatePickerDialog;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.view.ViewGroup;
import android.widget.*;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.snackbar.Snackbar;
import java.util.*;
import kz.informatika.quest.R;

/** Native Material list over the same Room database used by the Capacitor planner. */
public class PlannerActivity extends AppCompatActivity {
    private final int ink=Color.rgb(24,57,88), muted=Color.rgb(98,124,149), green=Color.rgb(34,130,212);
    private final List<PlannerTask> all=new ArrayList<>(), shown=new ArrayList<>();
    private LinearLayout root;
    private TextView summary, empty;
    private EditText search;
    private Spinner subject, status, sort;
    private TaskAdapter adapter;
    private boolean loading=false, saving=false;
    private String query="", ownerPrefix="";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state); String owner=getIntent().getStringExtra("owner"); ownerPrefix=(owner==null||owner.equals("demo"))?"":owner+"|";
        root=column(); root.setPadding(dp(20),dp(12),dp(20),dp(12)); root.setBackgroundColor(Color.rgb(243,249,255)); setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root,(v,insets)->{androidx.core.graphics.Insets bars=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.ime()); v.setPadding(dp(20)+bars.left,dp(12)+bars.top,dp(20)+bars.right,dp(12)+bars.bottom);return insets;});
        LinearLayout header=row(); MaterialButton back=button("‹ Артқа");back.setOnClickListener(v->finish());header.addView(back);TextView brand=text("IQ / STUDENT PLANNER",10,true);brand.setGravity(android.view.Gravity.END|android.view.Gravity.CENTER_VERTICAL);header.addView(brand,new LinearLayout.LayoutParams(0,dp(48),1));root.addView(header);
        TextView title=text("Менің жоспарым.",28,true);gap(title,18);root.addView(title);summary=text("Жоспар жүктелуде…",12,false);root.addView(summary);
        search=new EditText(this);search.setId(R.id.planner_search);search.setSingleLine();search.setHint("Тапсырманы іздеу…");search.setTextSize(14);search.setPadding(dp(12),dp(10),dp(12),dp(10));search.setBackground(background(Color.WHITE,12));gap(search,18);root.addView(search,new LinearLayout.LayoutParams(-1,dp(48)));
        LinearLayout filters=row();filters.setPadding(0,dp(10),0,dp(5));String[] subjects=new String[PlannerValidation.SUBJECTS.length+1];subjects[0]="Барлық пән";System.arraycopy(PlannerValidation.SUBJECTS,0,subjects,1,PlannerValidation.SUBJECTS.length);
        subject=spinner(subjects);subject.setContentDescription("Пән бойынша сүзу");status=spinner(new String[]{"Барлығы","Белсенді","Орындалды","Мерзімі өткен"});status.setContentDescription("Күй бойынша сүзу");filters.addView(subject,new LinearLayout.LayoutParams(0,dp(48),1));filters.addView(status,new LinearLayout.LayoutParams(0,dp(48),1));root.addView(filters);
        sort=spinner(new String[]{"Мерзімі бойынша","Басымдық бойынша","Атауы бойынша"});sort.setContentDescription("Сұрыптау");root.addView(sort,new LinearLayout.LayoutParams(-1,dp(44)));
        RecyclerView list=new RecyclerView(this);list.setId(R.id.planner_recycler);list.setLayoutManager(new LinearLayoutManager(this));adapter=new TaskAdapter();list.setAdapter(adapter);root.addView(list,new LinearLayout.LayoutParams(-1,0,1));
        empty=text("Алғашқы тапсырмаңды қос.",14,false);empty.setGravity(android.view.Gravity.CENTER);empty.setPadding(0,dp(15),0,dp(15));root.addView(empty);
        MaterialButton add=button("+ Тапсырма қосу");add.setId(R.id.planner_add);add.setOnClickListener(v->edit(null));root.addView(add,new LinearLayout.LayoutParams(-1,dp(54)));
        search.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence s,int start,int count,int after){}public void onTextChanged(CharSequence s,int start,int before,int count){query=s.toString();filter();}public void afterTextChanged(Editable e){}});
        AdapterView.OnItemSelectedListener listener=new AdapterView.OnItemSelectedListener(){public void onItemSelected(AdapterView<?> p,View v,int pos,long id){filter();}public void onNothingSelected(AdapterView<?> p){}};
        subject.setOnItemSelectedListener(listener);status.setOnItemSelectedListener(listener);sort.setOnItemSelectedListener(listener);
        load();
    }
    private void load() {
        if(loading)return;loading=true;
        PlannerDatabase.IO.execute(()->{try{List<PlannerTask> tasks=PlannerDatabase.get(this).tasks().list();tasks.removeIf(t->ownerPrefix.isEmpty()?t.id.contains("|"):!t.id.startsWith(ownerPrefix));runOnUiThread(()->{if(isFinishing()||isDestroyed())return;loading=false;all.clear();all.addAll(tasks);filter();});}catch(Exception e){runOnUiThread(()->{loading=false;summary.setText("Жоспар жүктелмеді.");Snackbar.make(root,"Қайта жүктеп көріңіз.",Snackbar.LENGTH_INDEFINITE).setAction("Қайталау",v->load()).show();});}});
    }
    private void filter() {
        if(status==null||sort==null||subject==null)return;
        shown.clear();int done=0;String q=query.toLowerCase(Locale.ROOT);
        for(PlannerTask t:all){if(t.completed)done++;boolean matches=(t.title+" "+t.notes).toLowerCase(Locale.ROOT).contains(q);int s=status.getSelectedItemPosition();if(subject.getSelectedItemPosition()>0&&!t.subject.equals(subject.getSelectedItem().toString()))matches=false;if(s==1&&t.completed||s==2&&!t.completed||s==3&&(t.completed||t.dueDate.compareTo(PlannerValidation.today())>=0))matches=false;if(matches)shown.add(t);}
        int order=sort.getSelectedItemPosition();Collections.sort(shown,(a,b)->order==2?a.title.compareToIgnoreCase(b.title):order==1?Integer.compare(rank(a.priority),rank(b.priority)):a.dueDate.compareTo(b.dueDate));
        summary.setText(all.size()+" тапсырма · "+done+" орындалды");empty.setVisibility(shown.isEmpty()?View.VISIBLE:View.GONE);empty.setText(all.isEmpty()?"Бірінші қадамыңды жоспарла.\nТапсырма қосып баста.":"Бұл сүзгіде тапсырма жоқ.");if(adapter!=null)adapter.notifyDataSetChanged();
    }
    private int rank(String priority){return "high".equals(priority)?0:"medium".equals(priority)?1:2;}
    private String priorityName(String value){return "high".equals(value)?"Жоғары":"low".equals(value)?"Төмен":"Орташа";}
    private void edit(PlannerTask original) {
        LinearLayout form=column();form.setPadding(dp(22),dp(8),dp(22),dp(12));ScrollView scroll=new ScrollView(this);scroll.addView(form);
        form.addView(text("Тапсырма атауы *",12,true));EditText title=new EditText(this);title.setHint("Не істеу керек?");title.setMaxLines(3);title.setTextSize(15);if(original!=null)title.setText(original.title);form.addView(title);
        form.addView(text("Пән",12,true));Spinner fieldSubject=spinner(PlannerValidation.SUBJECTS);if(original!=null)fieldSubject.setSelection(Arrays.asList(PlannerValidation.SUBJECTS).indexOf(original.subject));form.addView(fieldSubject);
        form.addView(text("Аяқтау күні",12,true));final String[] date={original==null?PlannerValidation.today():original.dueDate};MaterialButton dateButton=button(date[0]);dateButton.setId(R.id.planner_date);form.addView(dateButton);
        dateButton.setOnClickListener(v->{Calendar c=Calendar.getInstance();c.setTime(PlannerValidation.parseDate(date[0]));DatePickerDialog picker=new DatePickerDialog(this,(view,y,m,d)->{date[0]=String.format(Locale.US,"%04d-%02d-%02d",y,m+1,d);dateButton.setText(date[0]);},c.get(Calendar.YEAR),c.get(Calendar.MONTH),c.get(Calendar.DAY_OF_MONTH));String min=original!=null&&original.dueDate.compareTo(PlannerValidation.today())<0?original.dueDate:PlannerValidation.today();picker.getDatePicker().setMinDate(PlannerValidation.parseDate(min).getTime());picker.show();});
        form.addView(text("Басымдық",12,true));Spinner priority=spinner(new String[]{"Жоғары","Орташа","Төмен"});priority.setSelection(original==null?1:rank(original.priority));form.addView(priority);
        form.addView(text("Ескертпе",12,true));EditText notes=new EditText(this);notes.setHint("Есте сақтайтын ой…");notes.setTextSize(14);notes.setMinLines(2);if(original!=null)notes.setText(original.notes);form.addView(notes);
        androidx.appcompat.app.AlertDialog dialog=new MaterialAlertDialogBuilder(this).setTitle(original==null?"Жаңа тапсырма":"Тапсырманы өзгерту").setView(scroll).setNegativeButton("Болдырмау",null).setPositiveButton("Сақтау",null).create();
        dialog.setOnShowListener(d->dialog.getButton(-1).setOnClickListener(v->{
            PlannerTask task=new PlannerTask();task.id=original==null?ownerPrefix+UUID.randomUUID().toString():original.id;task.title=title.getText().toString();task.subject=fieldSubject.getSelectedItem().toString();task.dueDate=date[0];task.priority=new String[]{"high","medium","low"}[priority.getSelectedItemPosition()];task.notes=notes.getText().toString();task.createdAt=original==null?PlannerValidation.timestamp():original.createdAt;task.completed=original!=null&&original.completed;task.completedAt=original==null?null:original.completedAt;
            try{PlannerValidation.check(task,original);}catch(Exception e){title.setError(e.getMessage());return;}
            if(saving)return;saving=true;dialog.getButton(-1).setEnabled(false);dialog.getButton(-2).setEnabled(false);dialog.setCancelable(false);
            PlannerDatabase.IO.execute(()->{try{PlannerDatabase.get(this).tasks().save(task);runOnUiThread(()->{saving=false;dialog.dismiss();load();});}catch(Exception e){runOnUiThread(()->{saving=false;dialog.getButton(-1).setEnabled(true);dialog.getButton(-2).setEnabled(true);dialog.setCancelable(true);title.setError("Сақтау мүмкін болмады. Қайта көріңіз.");});}});
        }));dialog.show();
    }
    private void toggle(PlannerTask task) {
        if(saving)return;saving=true;
        PlannerDatabase.IO.execute(()->{try{PlannerTask current=PlannerDatabase.get(this).tasks().find(task.id);if(current!=null){current.completed=!current.completed;current.completedAt=current.completed?PlannerValidation.timestamp():null;PlannerDatabase.get(this).tasks().save(current);}runOnUiThread(()->{saving=false;load();});}catch(Exception e){runOnUiThread(()->{saving=false;filter();Snackbar.make(root,"Белгілеу сақталмады.",Snackbar.LENGTH_LONG).show();});}});
    }
    private void delete(PlannerTask task) {
        new MaterialAlertDialogBuilder(this).setTitle("Тапсырманы өшіру керек пе?").setMessage(task.title).setNegativeButton("Болдырмау",null).setPositiveButton("Өшіру",(d,w)->{
            if(saving)return;saving=true;PlannerDatabase.IO.execute(()->{try{PlannerDatabase.get(this).tasks().remove(task.id);runOnUiThread(()->{saving=false;load();Snackbar.make(root,"Тапсырма өшірілді",Snackbar.LENGTH_LONG).setAction("Қайтару",v->PlannerDatabase.IO.execute(()->{try{PlannerDatabase.get(this).tasks().save(task);runOnUiThread(this::load);}catch(Exception e){runOnUiThread(()->Snackbar.make(root,"Қайтару мүмкін болмады.",Snackbar.LENGTH_LONG).show());}})).show();});}catch(Exception e){runOnUiThread(()->{saving=false;Snackbar.make(root,"Өшіру мүмкін болмады.",Snackbar.LENGTH_LONG).show();});}});
        }).show();
    }
    private class TaskAdapter extends RecyclerView.Adapter<TaskAdapter.Holder> {
        class Holder extends RecyclerView.ViewHolder {LinearLayout card;Holder(LinearLayout v){super(v);card=v;}}
        @NonNull @Override public Holder onCreateViewHolder(@NonNull ViewGroup p,int type){LinearLayout card=column();card.setPadding(dp(14),dp(12),dp(14),dp(12));card.setBackground(background(Color.WHITE,14));RecyclerView.LayoutParams params=new RecyclerView.LayoutParams(-1,-2);params.setMargins(0,dp(8),0,dp(4));card.setLayoutParams(params);return new Holder(card);}
        @Override public void onBindViewHolder(@NonNull Holder h,int position){PlannerTask task=shown.get(position);h.card.removeAllViews();LinearLayout first=row();CheckBox check=new CheckBox(PlannerActivity.this);check.setButtonTintList(ColorStateList.valueOf(green));check.setChecked(task.completed);check.setContentDescription(task.title+": орындалды");check.setOnClickListener(v->toggle(task));first.addView(check);TextView title=text(task.title,15,true);title.setTextColor(task.completed?muted:ink);if(task.completed)title.setPaintFlags(title.getPaintFlags()|android.graphics.Paint.STRIKE_THRU_TEXT_FLAG);first.addView(title,new LinearLayout.LayoutParams(0,-2,1));h.card.addView(first);TextView meta=text(task.subject+" · "+task.dueDate+" · "+priorityName(task.priority),11,false);meta.setPadding(dp(45),0,0,dp(5));if(!task.completed&&task.dueDate.compareTo(PlannerValidation.today())<0)meta.setTextColor(Color.rgb(181,90,68));h.card.addView(meta);if(!task.notes.isEmpty()){TextView notes=text(task.notes,12,false);notes.setPadding(dp(45),0,0,dp(5));h.card.addView(notes);}LinearLayout actions=row();actions.setGravity(android.view.Gravity.END);MaterialButton edit=button("Өзгерту");edit.setContentDescription(task.title+": Өзгерту");edit.setOnClickListener(v->edit(task));MaterialButton remove=button("Өшіру");remove.setContentDescription(task.title+": Өшіру");remove.setBackgroundTintList(ColorStateList.valueOf(Color.rgb(255,239,231)));remove.setTextColor(Color.rgb(170,91,70));remove.setOnClickListener(v->delete(task));actions.addView(edit);actions.addView(remove);h.card.addView(actions);}
        @Override public int getItemCount(){return shown.size();}
    }
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private LinearLayout column(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);return v;}
    private LinearLayout row(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.HORIZONTAL);v.setGravity(android.view.Gravity.CENTER_VERTICAL);return v;}
    private TextView text(String value,int size,boolean bold){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(bold?ink:muted);if(bold)t.setTypeface(null,Typeface.BOLD);return t;}
    private MaterialButton button(String label){MaterialButton b=new MaterialButton(this);b.setText(label);b.setTextSize(12);b.setAllCaps(false);b.setCornerRadius(dp(10));b.setBackgroundTintList(ColorStateList.valueOf(green));b.setTextColor(Color.WHITE);return b;}
    private Spinner spinner(String[] values){Spinner s=new Spinner(this);ArrayAdapter<String> a=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,values);s.setAdapter(a);return s;}
    private GradientDrawable background(int color,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;}
    private void gap(View v,int top){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(top);v.setLayoutParams(p);}
}
