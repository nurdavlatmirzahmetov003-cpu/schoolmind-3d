package com.example.stage2serviceplatform;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class ServiceStudyRepository {
    private ServiceStudyRepository() {
    }

    public static List<ServiceLesson> createLessons() {
        List<ServiceLesson> lessons = new ArrayList<>();

        // СҰРАҚ 11 ЖАУАБЫ: Service компонентінің мақсаты - Activity экранда көрінбесе де
        // фондық жұмысты орындау. Бұл карточка фондық процесс, app inactive күйі және қолдану
        // жағдайларын түсіндіреді.
        lessons.add(new ServiceLesson(
                "Service мақсаты",
                "Android жүйесіндегі Service компонентінің мақсаты мен ерекшеліктерін түсіндіріңіз. Фондық процестерді орындау, қосымша белсенді болмаса да жұмыс жасау мүмкіндігі және қолдану жағдайларын сипаттаңыз.",
                "Service - қолданушы интерфейсін көрсетпей жұмыс істейтін Android компоненті. Ол музыка ойнату, файл жүктеу, синхрондау, GPS бақылау немесе сервермен дерек алмасу сияқты ұзақ операцияларды фондық режимде орындауға көмектеседі. Activity жабылса да Service біраз уақыт жұмысын жалғастыра алады, бірақ жаңа Android нұсқаларында ұзақ және маңызды жұмыс үшін Foreground Service немесе жоспарланған механизм қолдану керек.",
                Arrays.asList("Background process", "App inactive", "Long task", "No UI"),
                "Код орны: BackgroundStartedService.java, MainActivity.java",
                "#136F63"
        ));

        // СҰРАҚ 12 ЖАУАБЫ: Started, Bound, IntentService және Foreground Service түрлері
        // осы жерде теория ретінде, ал бөлек service сыныптарында практика ретінде берілген.
        lessons.add(new ServiceLesson(
                "Service түрлері",
                "Android-тағы сервистердің негізгі түрлерін атаңыз және түсіндіріңіз. Started Service, Bound Service, IntentService, Foreground Service түрлерінің қызметі мен қолданылу ерекшеліктерін сипаттаңыз.",
                "Started Service startService арқылы іске қосылады және stopSelf немесе stopService шақырылғанша жұмыс істейді. Bound Service bindService арқылы Activity немесе басқа компонентпен байланысып, method шақыруға мүмкіндік береді. IntentService ескі, бірақ оқу үшін пайдалы үлгі: Intent-терді кезекпен background thread ішінде өңдейді. Foreground Service қолданушыға көрінетін notification көрсетіп, музыка, навигация, жүктеу сияқты маңызды жұмысты ұзақ орындауға арналған.",
                Arrays.asList("Started Service", "Bound Service", "IntentService", "Foreground Service"),
                "Код орны: BackgroundStartedService.java, LessonBoundService.java, LegacyIntentLessonService.java, LessonForegroundService.java",
                "#A43E5C"
        ));

        // СҰРАҚ 15 ЖАУАБЫ: Service интернеттен дерек алғанда HTTP сұрауы background thread-те
        // орындалады, JSON парсинг жасалады, нәтиже UI-ға broadcast немесе storage арқылы беріледі.
        lessons.add(new ServiceLesson(
                "Интернеттен дерек алу",
                "Service компонентін интернеттен деректер алу үшін қалай қолдануға болады? Фондық процессте HTTP сұрауларын орындау, JSON деректерін парсинг жасап, UI компоненттеріне немесе деректер қорына сақтау принциптерін баяндаңыз.",
                "Service ішінде HTTP сұрауын main thread-те емес, Executor немесе background thread арқылы орындау керек. Серверден келген JSON Gson сияқты parser арқылы модельге айналады. Нәтиже SharedPreferences, SQLite немесе Room базасына сақталады, ал UI бөлігіне Broadcast, callback, bound service method немесе observer арқылы жеткізіледі. Бұл жүктеу логикасын экраннан бөліп, қосымшаны тұрақты етеді.",
                Arrays.asList("HTTP request", "JSON parse", "Storage", "UI update"),
                "Код орны: InternetFetchService.java, RemoteArticleParser.java, RemoteArticleValidator.java",
                "#B8841E"
        ));

        // СҰРАҚ 29 ЖАУАБЫ: Бұл сұрақ 12-сұрақпен бірдей, сондықтан карточка түрлерді тағы бір
        // рет салыстыру логикасымен бекітеді. Номер экранда көрсетілмейді, бірақ кодта mapping бар.
        lessons.add(new ServiceLesson(
                "Service түрлерін салыстыру",
                "Android-тағы сервистердің негізгі түрлерін атаңыз және түсіндіріңіз. Started Service, Bound Service, IntentService, Foreground Service түрлерінің қызметі мен қолданылу ерекшеліктерін сипаттаңыз.",
                "Started Service - бір бағыттағы командаға ыңғайлы: басталады, жұмысын аяқтайды. Bound Service - екі жақты байланысқа ыңғайлы: Activity service method-тарын шақыра алады. IntentService - Intent кезегін автоматты өңдейтін бұрынғы тәсіл, қазіргі жобаларда көбіне Executor, WorkManager немесе Foreground Service қолданылады. Foreground Service - қолданушы білетін, тоқтатылмауы керек маңызды фондық жұмысқа арналған.",
                Arrays.asList("Comparison", "Lifecycle", "Binder", "Notification"),
                "Код орны: ServiceTypeGuide.java және төрт service demo сыныптары",
                "#2F638C"
        ));

        return lessons;
    }
}
