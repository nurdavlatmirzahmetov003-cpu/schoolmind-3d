package kz.sezim.ai;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Алғашқы кадрға дейін ақ экран жыпылықтамауы үшін іске қосу палитрасына сәйкестендіру
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#2F9BEA"));
        if (getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setBackgroundColor(Color.parseColor("#2F9BEA"));
            }
        }
    }
}
