package kz.informatika.quest;

import android.content.Context;
import android.content.ContentValues;
import android.database.Cursor;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.UUID;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class ClassroomInstrumentedTest {
    @Test public void offlineClassroomPersistsAcrossReopen(){
        Context c=ApplicationProvider.getApplicationContext();String name="classroom-test-"+UUID.randomUUID()+".db";
        QuestClassroomPlugin.Store store=new QuestClassroomPlugin.Store(c,name);
        String data="{\"version\":1,\"student\":\"Аружан Ермекқызы\",\"attendance\":\"2026-10-22T10:00:00\"}";
        try{
            ContentValues v=new ContentValues();v.put("id",1);v.put("data",data);
            assertTrue(store.getWritableDatabase().insertWithOnConflict("classroom_state",null,v,android.database.sqlite.SQLiteDatabase.CONFLICT_REPLACE)>0);
            store.close();store=new QuestClassroomPlugin.Store(c,name);
            try(Cursor cursor=store.getReadableDatabase().rawQuery("SELECT data FROM classroom_state WHERE id=1",null)){
                assertTrue(cursor.moveToFirst());assertEquals(data,cursor.getString(0));assertEquals(1,cursor.getCount());
            }
        }finally{store.close();c.deleteDatabase(name);}
    }
}
