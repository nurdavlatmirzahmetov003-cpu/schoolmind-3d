package com.example.stage3testingplatform;

import android.util.Log;

public class DebugGuide {
    private static final String TAG = "Stage3Debug";

    private DebugGuide() {
    }

    public static void logScreenOpened(String screenName) {
        // СҰРАҚ 17 ЖАУАБЫ: Logcat принципі - маңызды оқиғаларды tag арқылы шығару.
        // Android Studio Logcat терезесінен "Stage3Debug" деп іздесеңіз, осы message көрінеді.
        Log.d(TAG, "Screen opened: " + screenName);
    }

    public static String breakpointCheckpoint(String checkpointName) {
        // СҰРАҚ 17 ЖАУАБЫ: Breakpoint осы жолға қойылады. Debug mode тоқтағанда
        // checkpointName мәнін, call stack-ті және Activity күйін тексеруге болады.
        return "Breakpoint checkpoint: " + checkpointName;
    }

    public static int safeDivide(int left, int right) {
        try {
            Log.d(TAG, "safeDivide called with left=" + left + ", right=" + right);
            return left / right;
        } catch (ArithmeticException exception) {
            // СҰРАҚ 17 ЖАУАБЫ: Exception Handling crash-ты тоқтатып,
            // қатенің себебін Logcat-қа шығарады және қауіпсіз default мән қайтарады.
            Log.e(TAG, "Division failed. Check input values.", exception);
            return 0;
        }
    }

    public static String debugModeExplanation(boolean isDebugBuild) {
        // СҰРАҚ 17 ЖАУАБЫ: Debug build кезінде step over, step into, watches,
        // variables panel арқылы кодтың орындалуын біртіндеп бақылауға болады.
        if (isDebugBuild) {
            return "Debug режимі қосулы: breakpoint, variables және step tools арқылы тексеріңіз.";
        }
        return "Release режимі: қолданушыға дайын нұсқа, debug log аз болуы керек.";
    }
}
