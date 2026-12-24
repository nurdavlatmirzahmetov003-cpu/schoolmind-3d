package kz.informatika.quest;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.json.JSONObject;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

/** Runs the shipped WebGL engine in the real Android WebView, using its public C# bridge. */
@RunWith(AndroidJUnit4.class)
public class UnityInstrumentedTest {
    String read(ActivityScenario<MainActivity> scenario,String code)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> value=new AtomicReference<>();
        scenario.onActivity(a->a.getBridge().getWebView().evaluateJavascript(code,v->{value.set(v);done.countDown();}));
        assertTrue("Android WebView response",done.await(30,TimeUnit.SECONDS));return value.get();
    }
    void until(ActivityScenario<MainActivity> scenario,String expression,long timeout)throws Exception{
        long deadline=android.os.SystemClock.elapsedRealtime()+timeout;
        while(android.os.SystemClock.elapsedRealtime()<deadline){if("true".equals(read(scenario,expression)))return;android.os.SystemClock.sleep(500);}
        fail("Unity timeout: "+expression+" / "+read(scenario,"document.body.innerText.slice(-900)"));
    }
    @Test public void embeddedGamesUseRealOriginAndHandshakeAfterRetry()throws Exception{
        try(ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            until(s,"Boolean(document.querySelector('.auth-demo'))",30000);
            read(s,"document.querySelector('.auth-demo').click();true");
            until(s,"Boolean(document.querySelector('.welcome-screen button'))",30000);
            read(s,"document.querySelector('.welcome-screen button').click();location.hash='/unity';true");
            until(s,"Boolean(document.querySelector('.unity-preview .primary:not(:disabled)'))",30000);
            for(int i=0;i<3;i++){
                read(s,"document.querySelectorAll('.unity-game-card')["+i+"].click();true");
                until(s,"document.querySelectorAll('.unity-game-card')["+i+"].getAttribute('aria-pressed')==='true'",10000);
                read(s,"document.querySelector('.unity-preview .primary').click();true");
                until(s,"Boolean(document.querySelector('iframe.unity-frame')?.contentWindow?.document.querySelector('#stage')?.dataset.game)",180000);
                String w="document.querySelector('iframe.unity-frame').contentWindow";
                String mode=new String[]{"binary-islands","algorithm-trail","cyber-guard"}[i];
                assertEquals("true",read(s,w+".location.origin===location.origin"));
                assertEquals("true",read(s,"!document.querySelector('iframe.unity-frame').hasAttribute('srcdoc')"));
                assertEquals("true",read(s,w+".document.querySelector('#stage').dataset.game==="+JSONObject.quote(mode)));
                assertEquals("true",read(s,w+".document.querySelector('#error').style.display!=='block'"));
                // Exercise the actual UI and C# bridge inside the production parent frame.
                read(s,"window.__game="+w+";window.__initial=__game.eval('current');__game.document.querySelector('#panel button').click();__game.act('move',0,1,0);true");
                until(s,"Math.hypot(__game.eval('current').playerX-__initial.playerX,__game.eval('current').playerZ-__initial.playerZ)>.3",20000);
                read(s,"__game.act('move');true");
                assertEquals("true",read(s,w+".document.querySelector('#loading').style.display==='none'"));
                assertEquals("true",read(s,"document.querySelector('.unity-toolbar [role=status]').innerText.includes('1/5')"));
                if(i==0){
                    read(s,"window.__oldUrl=document.querySelector('iframe.unity-frame').src;document.querySelector('[aria-label=\"Unity ойынын қайта іске қосу\"]').click();true");
                    until(s,"document.querySelector('iframe.unity-frame').src!==__oldUrl&&Boolean(document.querySelector('iframe.unity-frame')?.contentWindow?.document.querySelector('#stage')?.dataset.game)",180000);
                    assertEquals("true",read(s,w+".document.querySelector('#error').style.display!=='block'"));
                }
                read(s,"document.querySelector('[aria-label=\"Unity ойынын жабу\"]').click();window.__game=null;window.__initial=null;true");
                until(s,"!document.querySelector('iframe.unity-frame')&&Boolean(document.querySelector('.unity-preview .primary'))",15000);
            }
        }
    }
    @Test public void threeOperationsLoadAndMoveInsideAndroid()throws Exception{
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            until(scenario,"Boolean(document.querySelector('.auth-demo'))",30000);
            scenario.onActivity(a->a.getBridge().getWebView().loadUrl("https://localhost/unity/index.html?mode=binary-islands"));
            until(scenario,"Boolean(document.querySelector('#stage')?.dataset.game==='binary-islands')",180000);
            assertEquals("true",read(scenario,"document.querySelector('#loading').style.display==='none'"));
            assertEquals("true",read(scenario,"!document.querySelector('#game').getContext('webgl2').isContextLost()"));
            for(String mode:new String[]{"binary-islands","algorithm-trail","cyber-guard"}){
                String session=new JSONObject().put("gameId",mode).put("name","Android test").toString();
                read(scenario,"instance.SendMessage('QuestBridge','BeginSession',"+JSONObject.quote(session)+");true");
                until(scenario,"typeof current==='object'&&current?.gameId==="+JSONObject.quote(mode)+"&&current.phase==='briefing'",45000);
                assertEquals("true",read(scenario,"current.onFoot===true"));
                assertEquals("true",read(scenario,"document.querySelector('#interact').getBoundingClientRect().height>0"));
                read(scenario,"window.__unityStart={x:current.playerX,z:current.playerZ};instance.SendMessage('QuestBridge','QuestAction','{\"kind\":\"ready\"}');instance.SendMessage('QuestBridge','QuestAction','{\"kind\":\"move\",\"x\":1,\"y\":0}');true");
                until(scenario,"Math.hypot(current.playerX-window.__unityStart.x,current.playerZ-window.__unityStart.z)>.3",20000);
                read(scenario,"instance.SendMessage('QuestBridge','QuestAction','{\"kind\":\"move\",\"x\":0,\"y\":0}');true");
                assertEquals("true",read(scenario,"!document.querySelector('#game').getContext('webgl2').isContextLost()"));
            }
            read(scenario,"instance.Quit();true");
        }
    }
}
