package kz.informatika.quest;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public class UpgradeInstrumentedTest {
    @Test public void sampleAppLinkSignsInAsStudent()throws Exception{
        android.content.Context context=androidx.test.core.app.ApplicationProvider.getApplicationContext();
        android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("https://informatika-quest-studio.example.com/#/join/86814016c3b23ad9a1fc4b0607ebdeae75e786b2328bfd15"));
        intent.setClass(context,MainActivity.class);intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(intent)){
            untilTrue(s,"Boolean(document.querySelector('.classroom'))");
            assertEquals("true",read(s,"JSON.parse(localStorage.getItem('iq-session-3')||'{}').uid==='student-sample-01'"));
            assertEquals("true",read(s,"JSON.parse(localStorage.getItem('iq-session-3')||'{}').role==='student'"));
            assertEquals("true",read(s,"document.querySelector('.class-tabs').innerText.includes('Менің QR кодым')"));
        }
    }
    private String read(ActivityScenario<MainActivity> s,String script)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
        s.onActivity(a->a.getBridge().getWebView().evaluateJavascript(script,v->{result.set(v);done.countDown();}));
        assertTrue(done.await(5,TimeUnit.SECONDS));return result.get();
    }
    private void untilTrue(ActivityScenario<MainActivity> s,String script)throws Exception{
        for(int i=0;i<80;i++){if("true".equals(read(s,script)))return;android.os.SystemClock.sleep(250);}fail("Condition timed out: "+script);
    }
    @Test public void apkShowsCurrentVersionAndVisibleClassEntryButtons()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            untilTrue(s,"Boolean(document.querySelector('.auth-campus-choices'))");
            assertEquals("true",read(s,"document.body.innerText.includes('7.1.0')"));
            assertEquals("3",read(s,"document.querySelectorAll('.auth-campus-choices button').length"));
            assertEquals("true",read(s,"Array.from(document.querySelectorAll('.auth-campus-choices button')).every(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight})"));
            assertEquals("true",read(s,"document.querySelector('.auth-campus-choices').innerText.includes('QR арқылы аккаунтқа кіру')"));
        }
    }
    @Test public void upgradeClearsOldAssetCacheButKeepsStoredProgress()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            untilTrue(s,"Boolean(window.Capacitor&&document.querySelector('#root'))");
            read(s,"localStorage.setItem('iq-upgrade-test-progress','saved');localStorage.setItem('iq-native-assets-build','old-test-build');window.__cacheReady=false;caches.open('iq-upgrade-test-cache').then(()=>window.__cacheReady=true);true;");
            untilTrue(s,"window.__cacheReady===true");
        }
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            untilTrue(s,"localStorage.getItem('iq-native-assets-build')==='7.1.0'");
            assertEquals("\"saved\"",read(s,"localStorage.getItem('iq-upgrade-test-progress')"));
            read(s,"window.__oldCacheExists=null;caches.has('iq-upgrade-test-cache').then(v=>window.__oldCacheExists=v);true;");
            untilTrue(s,"window.__oldCacheExists===false");
            read(s,"localStorage.removeItem('iq-upgrade-test-progress');true;");
        }
    }
}
