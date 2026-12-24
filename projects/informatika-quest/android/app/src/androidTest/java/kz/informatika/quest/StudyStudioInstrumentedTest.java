package kz.informatika.quest;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.provider.MediaStore;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

/** Exercises the shipped React interface, offline WASM OCR and real Android picker/export bridges. */
@RunWith(AndroidJUnit4.class)
public class StudyStudioInstrumentedTest {
    String read(ActivityScenario<MainActivity> s,String code)throws Exception{CountDownLatch done=new CountDownLatch(1);AtomicReference<String> value=new AtomicReference<>();s.onActivity(a->a.getBridge().getWebView().evaluateJavascript(code,v->{value.set(v);done.countDown();}));assertTrue(done.await(10,TimeUnit.SECONDS));return value.get();}
    void until(ActivityScenario<MainActivity> s,String expression,long timeout)throws Exception{long deadline=android.os.SystemClock.elapsedRealtime()+timeout;while(android.os.SystemClock.elapsedRealtime()<deadline){if("true".equals(read(s,expression)))return;android.os.SystemClock.sleep(300);}fail("Studio timeout: "+expression+" / "+read(s,"document.body.innerText.slice(-1200)"));}
    void click(ActivityScenario<MainActivity> s,String text)throws Exception{read(s,"Array.from(document.querySelectorAll('.study-studio button')).find(b=>b.textContent.trim()==="+org.json.JSONObject.quote(text)+").click();true");}
    void boot(ActivityScenario<MainActivity> s)throws Exception{until(s,"Boolean(document.querySelector('.auth-demo'))",40000);read(s,"document.querySelector('.auth-demo').click();true");until(s,"Boolean(document.querySelector('.welcome-screen button'))",30000);read(s,"document.querySelector('.welcome-screen button').click();location.hash='/studio';true");until(s,"Boolean(document.querySelector('.study-controls:not(:disabled)'))",45000);}
    void tool(ActivityScenario<MainActivity> s,String name)throws Exception{read(s,"document.querySelector('.study-tools [aria-label='+"+org.json.JSONObject.quote(name)+"+']')?.click();true");}
    // Query button by accessible label without CSS escaping Kazakh spaces.
    void select(ActivityScenario<MainActivity> s,String name)throws Exception{read(s,"Array.from(document.querySelectorAll('.study-tool')).find(b=>b.getAttribute('aria-label')==="+org.json.JSONObject.quote(name)+").click();true");until(s,"document.querySelector('.study-work-head h2').textContent==="+org.json.JSONObject.quote(name),10000);}
    @Test public void realPhotoPickerRecognizesKazakhEditsCopiesAndRejectsBlank()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            boot(s);assertEquals("10",read(s,"document.querySelectorAll('.study-tool').length"));assertEquals("true",read(s,"document.documentElement.scrollWidth<=innerWidth+2"));
            AtomicReference<Uri> uri=new AtomicReference<>();s.onActivity(a->{try{File f=new File(a.getCacheDir(),"studio-ocr-test.png");try(InputStream in=a.getAssets().open("public/study/samples/ocr-kazakh.png");OutputStream out=new FileOutputStream(f)){byte[] b=new byte[8192];int n;while((n=in.read(b))>0)out.write(b,0,n);}uri.set(FileProvider.getUriForFile(a,a.getPackageName()+".fileprovider",f));}catch(Exception e){throw new RuntimeException(e);}});
            IntentFilter filter=new IntentFilter(MediaStore.ACTION_PICK_IMAGES);filter.addDataType("image/*");Instrumentation instrumentation=InstrumentationRegistry.getInstrumentation();Instrumentation.ActivityMonitor monitor=instrumentation.addMonitor(filter,new Instrumentation.ActivityResult(Activity.RESULT_OK,new Intent().setData(uri.get())),true);
            try{click(s,"Сурет таңдау");until(s,"Boolean(document.querySelector('.study-photo-area img')?.src.startsWith('data:image/jpeg'))",30000);assertEquals(1,monitor.getHits());}finally{instrumentation.removeMonitor(monitor);}
            click(s,"Мәтінді тану");until(s,"Boolean(document.querySelector('.study-confidence'))",120000);assertEquals("true",read(s,"document.querySelector('[aria-label=\"Лекция мәтіні\"]').value.includes('Алгоритм')"));
            read(s,"{const t=document.querySelector('[aria-label=\"Лекция мәтіні\"]');const setter=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;setter.call(t,'Ә Ғ Қ Ң Ө Ұ Ү Һ І — өңделген мәтін');t.dispatchEvent(new Event('input',{bubbles:true}));}true");
            click(s,"Көшіру");until(s,"Boolean(document.querySelector('.study-notice.success')?.textContent.includes('көшірілді'))",15000);
            click(s,"Мәтінсіз суретті тексеру");click(s,"Мәтінді тану");until(s,"Boolean(document.querySelector('.study-notice.error')?.textContent.includes('мәтін табылмады'))",120000);
            assertEquals("true",read(s,"document.querySelector('[aria-label=\"Лекция мәтіні\"]').value.includes('өңделген мәтін')"));
        }
    }
    @Test public void mediaThreeLanguagesNotesCardsSlidesAndLibraryPersist()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            boot(s);click(s,"Дайын үлгіні көру");select(s,"Медиа сабақ");
            until(s,"Boolean(document.querySelector('.study-player video')?.readyState>=2)",40000);
            assertEquals("true",read(s,"Math.abs(document.querySelector('.study-player video').duration-28)<.2"));
            read(s,"Array.from(document.querySelectorAll('.study-segments button')).find(b=>b.textContent==='Русский').click();true");until(s,"document.querySelector('.study-player video').src.includes('algorithm-ru.mp4')&&document.querySelector('.study-player video').readyState>=2",20000);
            read(s,"document.querySelector('.study-player video').currentTime=8;true");until(s,"document.querySelector('.study-caption-display').textContent.includes('Условие')",10000);
            read(s,"Array.from(document.querySelectorAll('.study-segments button')).find(b=>b.textContent==='English').click();true");until(s,"document.querySelector('.study-player video').src.includes('algorithm-en.mp4')&&document.querySelector('.study-player video').readyState>=2",20000);
            assertEquals("true",read(s,"document.querySelectorAll('.study-transcript button').length===4"));
            select(s,"Қысқаша конспект");click(s,"Негізгі ойларды іріктеу");until(s,"document.querySelector('[aria-label=\"Менің конспектім\"]').value.includes('ТЕРМИНДЕР')",15000);
            select(s,"Есте сақтау");assertEquals("true",read(s,"Boolean(document.querySelector('.study-flashcard'))"));read(s,"document.querySelector('.study-flashcard').click();true");assertEquals("true",read(s,"document.querySelector('.study-flashcard').classList.contains('flipped')"));click(s,"Білемін");
            select(s,"Презентация");assertEquals("true",read(s,"document.querySelectorAll('.study-slide-thumbs button').length>=5"));click(s,"Көрсету");until(s,"Boolean(document.querySelector('.study-presenter'))",10000);click(s,"Келесі");assertEquals("true",read(s,"document.querySelector('.study-presenter header').textContent.includes('2/')"));read(s,"document.querySelector('[aria-label=\"Презентацияны жабу\"]').click();true");
            click(s,"Сақтау");until(s,"Boolean(document.querySelector('.study-notice.success')?.textContent.includes('сақталды'))",15000);read(s,"location.hash='/';true");until(s,"!document.querySelector('.study-studio')",10000);read(s,"location.hash='/studio';true");until(s,"Boolean(document.querySelector('.study-controls:not(:disabled)'))",20000);select(s,"Лекцияларым");assertEquals("true",read(s,"document.querySelectorAll('.study-library-list article').length>=1"));
        }
    }
    @Test public void pdfExportUsesAndroidSaveSheetAndUnicodeDocument()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            boot(s);select(s,"Экспорт және бөлісу");AtomicReference<File> file=new AtomicReference<>();AtomicReference<Uri> uri=new AtomicReference<>();s.onActivity(a->{File target=new File(a.getCacheDir(),"studio-export-test.pdf");file.set(target);uri.set(FileProvider.getUriForFile(a,a.getPackageName()+".fileprovider",target));});
            IntentFilter filter=new IntentFilter(Intent.ACTION_CREATE_DOCUMENT);filter.addCategory(Intent.CATEGORY_OPENABLE);filter.addDataType("application/pdf");Instrumentation ins=InstrumentationRegistry.getInstrumentation();Instrumentation.ActivityMonitor monitor=ins.addMonitor(filter,new Instrumentation.ActivityResult(Activity.RESULT_OK,new Intent().setData(uri.get())),true);
            try{click(s,"Файлды сақтау");until(s,"Boolean(document.querySelector('.study-notice.success')?.textContent.includes('Файл дайын'))",45000);assertEquals(1,monitor.getHits());assertTrue(file.get().length()>5000);try(InputStream in=new FileInputStream(file.get())){byte[] header=new byte[4];assertEquals(4,in.read(header));assertEquals("%PDF",new String(header,java.nio.charset.StandardCharsets.US_ASCII));}}finally{ins.removeMonitor(monitor);}
            select(s,"Дауыстап оқу");until(s,"Boolean(document.querySelector('[aria-label=\"Дауыс таңдау\"]'))",15000);assertEquals("true",read(s,"document.querySelector('[aria-label=\"Мәтін тілі\"]').value==='kk'"));
            // Voice availability is device-dependent; a missing Kazakh voice must never silently become Russian.
            if("1".equals(read(s,"document.querySelector('[aria-label=\"Дауыс таңдау\"]').options.length"))){click(s,"Дауыстап оқу");until(s,"Boolean(document.querySelector('.study-notice.error')?.textContent.includes('дауысы'))",15000);}
        }
    }
}
