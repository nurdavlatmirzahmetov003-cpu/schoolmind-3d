package kz.informatika.quest;

import android.os.Bundle;
import android.webkit.WebView;
import android.net.Uri;
import android.content.Intent;
import com.getcapacitor.BridgeWebViewClient;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String pendingStudentLink;
    private void openStudentLink(WebView view) {
        if(pendingStudentLink==null)return;
        Uri link=Uri.parse(pendingStudentLink);
        String fragment=link.getFragment();
        if("https".equals(link.getScheme())&&"informatika-quest-studio.example.com".equals(link.getHost())&&fragment!=null&&fragment.matches("/join/[a-f0-9]{48}")){
            view.evaluateJavascript("window.location.hash="+org.json.JSONObject.quote("#"+fragment)+";",null);
        }
        pendingStudentLink=null;
    }
    @Override public void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);pendingStudentLink=intent.getDataString();if(getBridge()!=null)openStudentLink(getBridge().getWebView());}
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuestPlannerPlugin.class);
        registerPlugin(QuestClassroomPlugin.class);
        registerPlugin(QuestStudyPlugin.class);
        super.onCreate(savedInstanceState);
        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        pendingStudentLink=getIntent().getDataString();
        String installedVersion;
        try { installedVersion=getPackageManager().getPackageInfo(getPackageName(),0).versionName; }
        catch(Exception e) { installedVersion="7.1.0"; }
        final String version=org.json.JSONObject.quote(installedVersion);
        getBridge().getWebView().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override public void onPageFinished(WebView view,String url) {
                super.onPageFinished(view,url);
                if(!"localhost".equals(Uri.parse(url).getHost()))return;
                openStudentLink(view);
                // Remove generated interface caches only; keep accounts, progress and databases.
                view.evaluateJavascript("(async()=>{try{const v="+version+";if(localStorage.getItem('iq-native-assets-build')===v)return;const regs=('serviceWorker' in navigator)?await navigator.serviceWorker.getRegistrations():[];await Promise.all(regs.map(r=>r.unregister()));if('caches' in window){const names=await caches.keys();await Promise.all(names.filter(n=>n.startsWith('iq-')||n.startsWith('workbox-')).map(n=>caches.delete(n)));}localStorage.setItem('iq-native-assets-build',v);if(regs.length)location.reload();}catch(e){console.error('Native interface refresh failed',e);}})();",null);
            }
        });
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
    }
}
