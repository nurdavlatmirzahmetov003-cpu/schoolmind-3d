package com.example.stage2serviceplatform;

import java.util.Arrays;
import java.util.List;

public class ServiceTypeGuide {
    private ServiceTypeGuide() {
    }

    public static List<String> coreTypes() {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Android Service негізгі түрлері.
        return Arrays.asList(
                "Started Service",
                "Bound Service",
                "IntentService",
                "Foreground Service"
        );
    }

    public static String usageFor(String type) {
        // СҰРАҚ 12 ЖАУАБЫ және СҰРАҚ 29 ЖАУАБЫ: Әр service түрінің қолданылу ерекшелігі.
        if ("Started Service".equals(type)) {
            return "Бір команда беріп, фондық жұмысты аяқтауға ыңғайлы.";
        }
        if ("Bound Service".equals(type)) {
            return "Activity service-пен байланысып, method шақыруы керек кезде қолданылады.";
        }
        if ("IntentService".equals(type)) {
            return "Intent кезегін background thread ішінде ретімен өңдейтін ескі оқу үлгісі.";
        }
        if ("Foreground Service".equals(type)) {
            return "Notification көрсетіп, қолданушы білетін ұзақ маңызды жұмысты орындайды.";
        }
        return "Белгісіз service түрі.";
    }
}
