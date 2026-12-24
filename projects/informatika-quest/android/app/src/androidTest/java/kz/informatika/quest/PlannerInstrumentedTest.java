package kz.informatika.quest;

import android.content.Context;
import androidx.room.Room;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.UUID;
import kz.informatika.quest.planner.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class PlannerInstrumentedTest {
    private PlannerTask task() {PlannerTask t=new PlannerTask();t.id=UUID.randomUUID().toString();t.title="Python жоспары";t.subject="Информатика";t.dueDate=PlannerValidation.today();t.priority="high";t.notes="Тест ескертпесі";t.createdAt=PlannerValidation.timestamp();return t;}
    @Test public void roomCrudSurvivesReopen() {
        Context context=ApplicationProvider.getApplicationContext();String name="planner-test-"+UUID.randomUUID()+".db";
        PlannerDatabase db=Room.databaseBuilder(context,PlannerDatabase.class,name).allowMainThreadQueries().build();
        try {
            PlannerTask t=task();PlannerValidation.check(t,null);db.tasks().save(t);assertEquals(1,db.tasks().list().size());
            t.title="Жаңартылған жоспар";t.completed=true;t.completedAt=PlannerValidation.timestamp();db.tasks().save(t);assertEquals(1,db.tasks().list().size());
            db.close();db=Room.databaseBuilder(context,PlannerDatabase.class,name).allowMainThreadQueries().build();
            PlannerTask saved=db.tasks().find(t.id);assertNotNull(saved);assertEquals("Жаңартылған жоспар",saved.title);assertTrue(saved.completed);assertNotNull(saved.completedAt);assertEquals("high",saved.priority);assertEquals(t.notes,saved.notes);
            saved.completed=false;saved.completedAt=null;db.tasks().save(saved);assertFalse(db.tasks().find(t.id).completed);assertNull(db.tasks().find(t.id).completedAt);
            db.tasks().remove(t.id);assertTrue(db.tasks().list().isEmpty());
        } finally {db.close();context.deleteDatabase(name);}
    }
    @Test public void validationRejectsBadDatesAndEmptyTitles() {
        PlannerTask t=task();t.title="  ";assertThrows(IllegalArgumentException.class,()->PlannerValidation.check(t,null));
        t.title="Жоба";t.dueDate="2026-02-30";assertThrows(IllegalArgumentException.class,()->PlannerValidation.check(t,null));
        t.dueDate="2000-01-01";assertThrows(IllegalArgumentException.class,()->PlannerValidation.check(t,null));
        PlannerTask original=task();original.dueDate=t.dueDate;PlannerValidation.check(t,original);
        t.priority="urgent";assertThrows(IllegalArgumentException.class,()->PlannerValidation.check(t,original));
    }
    @Test @androidx.test.filters.SdkSuppress(minSdkVersion=29)
    public void nativePlannerDisplaysRecyclerAndDatePicker() {
        try(ActivityScenario<PlannerActivity> scenario=ActivityScenario.launch(PlannerActivity.class)) {
            scenario.onActivity(activity->{
                assertTrue(activity.findViewById(R.id.planner_recycler) instanceof androidx.recyclerview.widget.RecyclerView);
                activity.findViewById(R.id.planner_add).performClick();
            });
            androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().waitForIdleSync();
            scenario.onActivity(activity->{
                android.view.View date=null;
                for(android.view.View root:android.view.inspector.WindowInspector.getGlobalWindowViews()) {
                    android.view.View candidate=root.findViewById(R.id.planner_date);
                    if(candidate!=null)date=candidate;
                }
                assertNotNull("Task editor with date button is visible",date);
                date.performClick();
            });
            androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().waitForIdleSync();
            scenario.onActivity(activity->{
                boolean found=false;
                for(android.view.View root:android.view.inspector.WindowInspector.getGlobalWindowViews()) if(hasDatePicker(root))found=true;
                assertTrue("Native DatePicker is visible",found);
            });
        }
    }
    private boolean hasDatePicker(android.view.View view) {
        if(view instanceof android.widget.DatePicker)return true;
        if(view instanceof android.view.ViewGroup){android.view.ViewGroup group=(android.view.ViewGroup)view;for(int i=0;i<group.getChildCount();i++)if(hasDatePicker(group.getChildAt(i)))return true;}
        return false;
    }
    @Test public void nativeListSeparatesAccountPlans() throws Exception {
        Context context=ApplicationProvider.getApplicationContext();
        String owner="test-"+UUID.randomUUID();PlannerTask mine=task(),other=task();
        mine.id=owner+"|"+UUID.randomUUID();other.id="other|"+UUID.randomUUID();
        PlannerDao dao=PlannerDatabase.get(context).tasks();dao.save(mine);dao.save(other);
        android.content.Intent intent=new android.content.Intent(context,PlannerActivity.class).putExtra("owner",owner).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
        try(ActivityScenario<PlannerActivity> scenario=ActivityScenario.launch(intent)) {
            java.util.concurrent.atomic.AtomicInteger count=new java.util.concurrent.atomic.AtomicInteger(-1);
            for(int i=0;i<20;i++){scenario.onActivity(a->{androidx.recyclerview.widget.RecyclerView list=a.findViewById(R.id.planner_recycler);count.set(list.getAdapter().getItemCount());});if(count.get()==1)break;android.os.SystemClock.sleep(100);}
            assertEquals("Native list only shows the selected account",1,count.get());
        } finally {dao.remove(mine.id);dao.remove(other.id);}
    }
    private String evaluate(ActivityScenario<MainActivity> scenario,String code) throws Exception {
        java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.atomic.AtomicReference<String> result=new java.util.concurrent.atomic.AtomicReference<>();
        scenario.onActivity(a->a.getBridge().getWebView().evaluateJavascript(code,value->{result.set(value);latch.countDown();}));
        assertTrue(latch.await(5,java.util.concurrent.TimeUnit.SECONDS));return result.get();
    }
    @Test public void webToRoomBridgeRoundTrip() throws Exception {
        PlannerTask t=task();Context context=ApplicationProvider.getApplicationContext();
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)) {
            boolean ready=false;
            for(int i=0;i<40;i++){if("true".equals(evaluate(scenario,"Boolean(window.Capacitor && window.Capacitor.nativePromise)"))){ready=true;break;}android.os.SystemClock.sleep(250);}
            assertTrue("Capacitor loaded",ready);
            org.json.JSONObject data=new org.json.JSONObject();data.put("id",t.id);data.put("title",t.title);data.put("subject",t.subject);data.put("dueDate",t.dueDate);data.put("priority",t.priority);data.put("notes",t.notes);data.put("completed",false);data.put("createdAt",t.createdAt);data.put("completedAt",org.json.JSONObject.NULL);
            String script="window.__plannerBridgeTest='pending';window.Capacitor.nativePromise('QuestPlanner','save',{task:"+data+"}).then(()=>window.Capacitor.nativePromise('QuestPlanner','list',{})).then(r=>{if(!r.tasks.some(t=>t.id==='"+t.id+"'))throw Error('Not saved');return window.Capacitor.nativePromise('QuestPlanner','remove',{id:'"+t.id+"'});}).then(()=>window.__plannerBridgeTest='passed').catch(e=>window.__plannerBridgeTest='failed: '+e.message);true;";
            evaluate(scenario,script);String result="";
            for(int i=0;i<40;i++){result=evaluate(scenario,"window.__plannerBridgeTest");if(!"\"pending\"".equals(result))break;android.os.SystemClock.sleep(250);}
            assertEquals("\"passed\"",result);
        } finally {PlannerDatabase.get(context).tasks().remove(t.id);}
    }
}
