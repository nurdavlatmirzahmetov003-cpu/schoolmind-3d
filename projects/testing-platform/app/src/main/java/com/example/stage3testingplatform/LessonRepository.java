package com.example.stage3testingplatform;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class LessonRepository {
    private LessonRepository() {
    }

    public static List<Lesson> createStage3Lessons() {
        List<Lesson> lessons = new ArrayList<>();

        // СҰРАҚ 16 ЖАУАБЫ: Android қосымшасын тестілеудің мақсаты - логика, Android орта,
        // және экрандағы әрекеттер дұрыс жұмыс істейтінін дәлелдеу. Осы карточка Unit,
        // Instrumentation және UI тест рөлдерін қолданушыға түсіндіреді.
        lessons.add(new Lesson(
                "16.",
                "Android қосымшасын тестілеудің мақсаты және түрлері",
                "Тестілеудің негізгі мақсаты - қосымшадағы бизнес-логика, экрандар, дерекпен жұмыс және қолданушы әрекеттері қатесіз орындалатынын тексеру. Unit тест жеке функцияны Android құрылғысынсыз тексереді. Instrumentation тест Android ортасында Context, Activity, ресурс, SQLite сияқты бөліктерді қарайды. UI тест экрандағы батырма, мәтін, RecyclerView және қолданушы сценарийін Espresso арқылы тексереді. Үшеуі бірге қосымшаның сапасын көтереді: қате ерте табылады, регрессия азаяды, релизге сенім көбейеді.",
                Arrays.asList("Unit test", "Instrumentation test", "UI test", "Regression check"),
                "Код орны: LessonRepository.java, LessonRepositoryTest.java, Stage3InstrumentationTest.java, Stage3UiTest.java",
                "#1E6F5C"
        ));

        // СҰРАҚ 17 ЖАУАБЫ: Debugging бөлімінде Logcat, Breakpoints, Exception Handling және
        // Debug режимінің нақты принциптері көрсетіледі. DebugGuide.java осыны кодпен дәлелдейді.
        lessons.add(new Lesson(
                "17.",
                "Қателерді түзету: Logcat, Breakpoints, Exception Handling, Debug режим",
                "Debugging - қосымшадағы қатені тауып, себебін түсініп, дұрыс түзету процесі. Logcat арқылы app tag, debug message, error stack trace қаралады. Breakpoint кодтың нақты жолында тоқтатып, variable мәнін көруге көмектеседі. Exception Handling try/catch арқылы crash-ты басқарылатын жағдайға айналдырады. Debug режимінде Android Studio кодты step over, step into, watches арқылы біртіндеп тексеруге мүмкіндік береді.",
                Arrays.asList("Logcat", "Breakpoints", "try/catch", "Debug mode"),
                "Код орны: MainActivity.java және DebugGuide.java ішіндегі СҰРАҚ 17 комментарийлері",
                "#C96B4A"
        ));

        // СҰРАҚ 20 ЖАУАБЫ: REST API тексеру mock server, status code, response body,
        // толықтық және дұрыстық бақылауы арқылы орындалады. Төмендегі MockLessonServer
        // және ApiResponseValidator сыныптары осы сұрақтың практикалық жауабы.
        lessons.add(new Lesson(
                "20.",
                "REST API деректерін тестілеу және Mock response тексеру",
                "REST API деректерін тексергенде алдымен mock сервер немесе mock response дайындалады. Содан кейін status code 200 диапазонында ма, JSON body бос емес пе, required field-тер толық па, дерек форматы дұрыс па, күтілген id-лер бар ма деп тексеріледі. Mock сервер нақты интернетке тәуелділікті азайтып, тестті жылдам және тұрақты қылады. Response validator деректердің толықтығын, дұрыстығын және қате жауаптарды ұстайтынын көрсетеді.",
                Arrays.asList("Mock server", "Response validation", "Completeness", "Correctness"),
                "Код орны: MockLessonServer.java, ApiResponseValidator.java, ApiResponseValidatorTest.java",
                "#C79A2B"
        ));

        return lessons;
    }

    public static Lesson findByNumber(String number) {
        for (Lesson lesson : createStage3Lessons()) {
            if (lesson.getNumber().startsWith(number)) {
                return lesson;
            }
        }
        return null;
    }
}
