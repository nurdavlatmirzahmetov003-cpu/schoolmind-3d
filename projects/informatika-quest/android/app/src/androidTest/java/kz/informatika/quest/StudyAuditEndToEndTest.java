package kz.informatika.quest;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.*;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class StudyAuditEndToEndTest {
    final StudyStudioInstrumentedTest ui=new StudyStudioInstrumentedTest();
    Instrumentation.ActivityMonitor saveMonitor(ActivityScenario<MainActivity> s,String name,String mime,AtomicReference<File> file)throws Exception{
        AtomicReference<Uri> uri=new AtomicReference<>();s.onActivity(a->{File f=new File(a.getExternalFilesDir(null),name);file.set(f);uri.set(FileProvider.getUriForFile(a,a.getPackageName()+".fileprovider",f));});
        IntentFilter filter=new IntentFilter(Intent.ACTION_CREATE_DOCUMENT);filter.addCategory(Intent.CATEGORY_OPENABLE);filter.addDataType(mime);
        return InstrumentationRegistry.getInstrumentation().addMonitor(filter,new Instrumentation.ActivityResult(Activity.RESULT_OK,new Intent().setData(uri.get())),true);
    }
    void waitFile(File file,long min)throws Exception{for(int i=0;i<80;i++){if(file.isFile()&&file.length()>min)return;android.os.SystemClock.sleep(200);}fail("Exported file not written: "+file.getName());}
    void preserve(ActivityScenario<MainActivity> s,File file,String mime){s.onActivity(a->{try{android.content.ContentValues values=new android.content.ContentValues();values.put(android.provider.MediaStore.Downloads.DISPLAY_NAME,file.getName());values.put(android.provider.MediaStore.Downloads.MIME_TYPE,mime);values.put(android.provider.MediaStore.Downloads.RELATIVE_PATH,android.os.Environment.DIRECTORY_DOWNLOADS);Uri uri=a.getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);try(InputStream in=new FileInputStream(file);OutputStream out=a.getContentResolver().openOutputStream(uri)){byte[] bytes=new byte[8192];int n;while((n=in.read(bytes))>0)out.write(bytes,0,n);}}catch(Exception e){throw new RuntimeException(e);}});}
    @Test public void tenServicesImportExportAndPlayRealKazakhSpeech()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            ui.boot(s);ui.read(s,"document.querySelector('.study-audit-toggle').click();true");
            ui.until(s,"Boolean(document.querySelector('.study-audit-body .primary'))",10000);
            ui.read(s,"document.querySelector('.study-audit-body .primary').click();true");
            ui.until(s,"document.querySelectorAll('.study-audit-results article').length===10&&!document.querySelector('.study-audit-results [data-status=running]')&&!document.querySelector('.study-audit-results [data-status=waiting]')",360000);
            String details=ui.read(s,"document.querySelector('.study-audit-results').innerText");
            assertEquals(details,"0",ui.read(s,"document.querySelectorAll('.study-audit-results [data-status=failed]').length"));
            assertEquals("10",ui.read(s,"document.querySelectorAll('.study-audit-results [data-status=passed]').length"));
            AtomicReference<File> report=new AtomicReference<>();Instrumentation.ActivityMonitor monitor=saveMonitor(s,"Quest-audit-report.json","application/json",report);
            try{ui.click(s,"Тексеру есебін сақтау");waitFile(report.get(),500);assertEquals(1,monitor.getHits());preserve(s,report.get(),"application/json");}finally{InstrumentationRegistry.getInstrumentation().removeMonitor(monitor);}
            ui.until(s,"Boolean(document.querySelector('.study-audit-voice audio')?.readyState>=2)",20000);
            ui.read(s,"document.querySelector('.study-audit-voice audio').play();true");
            ui.until(s,"document.querySelector('.study-audit-voice audio').currentTime>.3",15000);
            assertEquals("true",ui.read(s,"document.querySelector('.study-audit-voice audio').duration>1"));
            ui.read(s,"document.querySelector('.study-audit-voice audio').pause();true");
            AtomicReference<File> wav=new AtomicReference<>();monitor=saveMonitor(s,"Kazakh-voice-check.wav","audio/wav",wav);
            try{ui.read(s,"document.querySelector('.study-audit-voice .secondary').click();true");waitFile(wav.get(),10000);assertEquals(1,monitor.getHits());try(InputStream in=new FileInputStream(wav.get())){byte[] head=new byte[12];assertEquals(12,in.read(head));assertEquals("RIFF",new String(head,0,4,java.nio.charset.StandardCharsets.US_ASCII));assertEquals("WAVE",new String(head,8,4,java.nio.charset.StandardCharsets.US_ASCII));}preserve(s,wav.get(),"audio/wav");}finally{InstrumentationRegistry.getInstrumentation().removeMonitor(monitor);}
        }
    }
}
