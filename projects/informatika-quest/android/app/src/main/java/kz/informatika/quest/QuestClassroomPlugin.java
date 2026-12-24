package kz.informatika.quest;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.io.FileOutputStream;
import java.util.concurrent.Executors;

@CapacitorPlugin(name="QuestClassroom")
public class QuestClassroomPlugin extends Plugin {
    private final java.util.concurrent.ExecutorService io=Executors.newSingleThreadExecutor();
    private Store store;
    @Override public void load(){store=new Store(getContext());}
    static class Store extends SQLiteOpenHelper {
        Store(Context c){this(c,"quest-classroom.db");}
        Store(Context c,String name){super(c,name,null,1);}
        @Override public void onCreate(SQLiteDatabase db){db.execSQL("CREATE TABLE classroom_state (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)");}
        @Override public void onUpgrade(SQLiteDatabase db,int oldV,int newV){}
    }
    @PluginMethod public void load(PluginCall call){io.execute(()->{try(Cursor c=store.getReadableDatabase().rawQuery("SELECT data FROM classroom_state WHERE id=1",null)){JSObject out=new JSObject();out.put("data",c.moveToFirst()?c.getString(0):org.json.JSONObject.NULL);call.resolve(out);}catch(Exception e){call.reject("Сабақ базасы ашылмады.",e);}});}
    @PluginMethod public void save(PluginCall call){String data=call.getString("data");if(data==null||data.length()>20000000){call.reject("База көлемі жарамсыз.");return;}io.execute(()->{try{ContentValues v=new ContentValues();v.put("id",1);v.put("data",data);store.getWritableDatabase().insertWithOnConflict("classroom_state",null,v,SQLiteDatabase.CONFLICT_REPLACE);call.resolve();}catch(Exception e){call.reject("Сабақ базасы сақталмады.",e);}});}
    @PluginMethod public void exportFile(PluginCall call){String name=call.getString("name","quest.json"),data=call.getString("data"),mime=call.getString("mime","application/json");if(!name.matches("[A-Za-z0-9._-]{1,120}")||data==null||data.length()>12000000){call.reject("Файл жарамсыз.");return;}io.execute(()->{try{File folder=new File(getContext().getCacheDir(),"classroom");folder.mkdirs();File file=new File(folder,name);byte[] bytes=call.getBoolean("base64",false)?android.util.Base64.decode(data,android.util.Base64.DEFAULT):data.getBytes(StandardCharsets.UTF_8);try(FileOutputStream output=new FileOutputStream(file)){output.write(bytes);}android.net.Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",file);Intent send=new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);getActivity().runOnUiThread(()->{try{getActivity().startActivity(Intent.createChooser(send,"Файлды сақтау немесе бөлісу"));call.resolve();}catch(Exception e){call.reject("Файлды бөлісу ашылмады.",e);}});}catch(Exception e){call.reject("Файл сақталмады.",e);}});}
}
