package kz.informatika.quest;

import android.app.DatePickerDialog;
import android.content.Intent;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.Locale;
import kz.informatika.quest.planner.*;

@CapacitorPlugin(name = "QuestPlanner")
public class QuestPlannerPlugin extends Plugin {
    private final java.util.Map<String, PlannerTask> removed = new java.util.HashMap<>();
    @PluginMethod public void list(PluginCall call) {
        PlannerDatabase.IO.execute(() -> {
            try {
                JSArray array = new JSArray();
                for (PlannerTask t : PlannerDatabase.get(getContext()).tasks().list()) {
                    JSObject o = new JSObject();
                    o.put("id", t.id); o.put("title", t.title); o.put("subject", t.subject); o.put("dueDate", t.dueDate); o.put("priority", t.priority); o.put("completed", t.completed); o.put("notes", t.notes); o.put("createdAt", t.createdAt); o.put("completedAt", t.completedAt == null ? JSONObject.NULL : t.completedAt);
                    array.put(o);
                }
                JSObject result = new JSObject(); result.put("tasks", array); call.resolve(result);
            } catch (Exception e) { call.reject("Жоспар жүктелмеді.", e); }
        });
    }
    @PluginMethod public void save(PluginCall call) {
        JSObject o = call.getObject("task");
        if (o == null) { call.reject("Тапсырма қажет."); return; }
        PlannerDatabase.IO.execute(() -> {
            try {
                PlannerTask t = new PlannerTask();
                t.id=o.optString("id", ""); t.title=o.optString("title", ""); t.subject=o.optString("subject", ""); t.dueDate=o.optString("dueDate", ""); t.priority=o.optString("priority", ""); t.completed=o.optBoolean("completed", false); t.notes=o.optString("notes", ""); t.createdAt=o.optString("createdAt", ""); t.completedAt=o.isNull("completedAt") ? null : o.optString("completedAt", null);
                PlannerDao dao = PlannerDatabase.get(getContext()).tasks();
                PlannerTask old = dao.find(t.id);
                if (old == null) old = removed.get(t.id);
                PlannerValidation.check(t, call.getBoolean("restore",false) ? t : old); dao.save(t); removed.remove(t.id); call.resolve();
            } catch (Exception e) { call.reject(e.getMessage(), e); }
        });
    }
    @PluginMethod public void remove(PluginCall call) {
        String id = call.getString("id");
        if (id == null || id.isEmpty()) { call.reject("Тапсырма нөмірі қажет."); return; }
        PlannerDatabase.IO.execute(() -> { try { PlannerDao dao=PlannerDatabase.get(getContext()).tasks(); PlannerTask old=dao.find(id); dao.remove(id); if(old!=null) removed.put(id,old); call.resolve(); } catch (Exception e) { call.reject("Тапсырма өшірілмеді.", e); } });
    }
    @PluginMethod public void pickDate(PluginCall call) {
        Calendar selected=Calendar.getInstance(), min=Calendar.getInstance();
        try { selected.setTime(PlannerValidation.parseDate(call.getString("date", PlannerValidation.today()))); min.setTime(PlannerValidation.parseDate(call.getString("minDate", PlannerValidation.today()))); }
        catch (Exception e) { call.reject(e.getMessage()); return; }
        getActivity().runOnUiThread(() -> {
            DatePickerDialog dialog = new DatePickerDialog(getActivity(), (view,y,m,d)->{ JSObject result=new JSObject(); result.put("date",String.format(Locale.US,"%04d-%02d-%02d",y,m+1,d)); call.resolve(result); },selected.get(Calendar.YEAR),selected.get(Calendar.MONTH),selected.get(Calendar.DAY_OF_MONTH));
            dialog.getDatePicker().setMinDate(min.getTimeInMillis());
            dialog.setOnCancelListener(view->{JSObject result=new JSObject();result.put("cancelled",true);call.resolve(result);}); dialog.show();
        });
    }
    @PluginMethod public void openList(PluginCall call) {
        getActivity().runOnUiThread(()->{getActivity().startActivity(new Intent(getContext(), PlannerActivity.class).putExtra("owner",call.getString("owner","demo")));call.resolve();});
    }
    @Override protected void handleOnResume() { notifyListeners("changed",new JSObject()); }
}
