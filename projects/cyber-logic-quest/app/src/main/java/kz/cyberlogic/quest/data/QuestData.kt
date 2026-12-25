package kz.cyberlogic.quest.data

import kz.cyberlogic.quest.model.*

object QuestData {
    val levels = listOf(
        Level(1, "Logic Gate", "Логика қақпасы", "Алғашқы сигналды іске қос", "Логикалық айнымалы тек екі мән қабылдайды: 1 = TRUE = Ақиқат; 0 = FALSE = Жалған. Пікірдің ақиқат не жалған екенін анықтай аламыз.", "01"),
        Level(2, "AND Laboratory", "Екі сигнал. Бір шешім.", "Қаланың қуат модулін жөнде", "AND — конъюнкция (ЖӘНЕ). Нәтиже 1 болуы үшін екі шарт та 1 болуы керек. Біреуі 0 болса, нәтиже 0.", "&"),
        Level(3, "OR Station", "Бір мүмкіндік жеткілікті", "Байланыс станциясын іске қос", "OR — дизъюнкция (НЕМЕСЕ). Кемінде бір шарт 1 болса, нәтиже 1. Тек екі шарт та 0 болғанда нәтиже 0.", "∨"),
        Level(4, "NOT Tower", "Сигналды кері бұр", "Қорғаныс мұнарасын қалпына келтір", "NOT — инверсия (ЕМЕС). Мәнді керісінше өзгертеді: NOT 1 = 0, NOT 0 = 1. Екі рет NOT қолдансақ, бастапқы мән қайтады.", "¬"),
        Level(5, "Truth Table Lab", "Жүйенің толық көрінісі", "Ақиқат кестесінің кодын шеш", "Ақиқат кестесі барлық мүмкін кіріс мәндерін көрсетеді. Алдымен жақша, одан кейін NOT, AND, ең соңында OR есептеледі. Екі айнымалының 4 комбинациясы бар.", "▦"),
        Level(6, "Cyber Core", "Қаланың жүрегі", "Соңғы 10 тапсырма • мақсат 80%", "Таңдаған жолың Cyber Core тапсырмаларын өзгертеді. Алғашқы жауаптар бағаланады: 10 тапсырманың кемінде 8-ін дұрыс орында. Кеңес пен қайталау үйренуге көмектеседі.", "⌘")
    )
    val branches = listOf(
        Branch("logic", "Logic Laboratory", "Логика зертханасы", "AND және OR арқылы қуат желісін қалпына келтір.", "&"),
        Branch("security", "Security Server", "Қауіпсіздік сервері", "NOT пен күрделі өрнектер арқылы қорғанысты іске қос.", "¬"),
        Branch("ai", "AI Control Center", "AI басқару орталығы", "Үш модульді біріктіріп, қаланың AI жүйесін оят.", "✧")
    )
    private fun q(id: String, level: Int, text: String, correct: String, topic: String, explanation: String,
                  hint: String, expression: String = "", format: Format = Format.BINARY,
                  answers: List<String> = listOf("0", "1"), labels: List<String> = emptyList()) =
        Question(id, level, text, answers, correct.split("|"), explanation, hint, topic, format, labels, expression,
            if (level >= 5) 3 else if (level >= 2) 2 else 1)

    private val base = listOf(
        q("l1a",1,"TRUE қандай санмен белгіленеді?","1","BASIC","1 — TRUE, яғни ақиқат мән. 0 — FALSE, яғни жалған мән.","Ақиқат — қосулы сигнал.",format=Format.CHOICE,answers=listOf("0","1","2","10")),
        q("l1b",1,"«5 саны 3-тен үлкен». Бұл пікір ақиқат па?","Ақиқат","BASIC","5 > 3 — дұрыс тұжырым. Сондықтан мәні TRUE = 1.","Сандарды салыстыр.",format=Format.CHOICE,answers=listOf("Ақиқат","Жалған")),
        q("l1c",1,"Әр белгіге сәйкес логикалық мәнді таңда.","1|0","BASIC","TRUE — 1, FALSE — 0. Логикалық айнымалының басқа мәні болмайды.","TRUE — қосулы; FALSE — өшірулі.",format=Format.MATCH,labels=listOf("TRUE / Ақиқат","FALSE / Жалған")),
        q("l2a",2,"Қуат қақпасының шығысын есепте.","1","AND","1 AND 1 = 1. Екі сигнал да қосулы болғандықтан қақпа ашылады.","AND үшін екі сигнал да қосулы болсын.","1 AND 1",Format.CIRCUIT),
        q("l2b",2,"Бір сигнал өшті. Қақпа ашыла ма?","0","AND","1 AND 0 = 0. AND үшін екі кірістің де 1 болуы қажет.","Бір ғана қосулы сигнал AND үшін жеткіліксіз.","1 AND 0"),
        q("l2c",2,"AND кестесінің бос ұяшықтарын толтыр.","0|0|0|1","AND","AND тек 1,1 қатарында 1 береді. Қалған үш жағдайда нәтиже 0.","Әр қатарда екі кірісті де тексер.",format=Format.TABLE,labels=listOf("0    0","0    1","1    0","1    1")),
        q("l2d",2,"Құпия сөз дұрыс (1), бірақ рұқсат жоқ (0). Кіру мүмкін бе?","0","AND","Кіру = құпия сөз AND рұқсат. 1 AND 0 = 0, сондықтан кіру жабық.","Екі қауіпсіздік шарты бірдей орындалуы керек.","PASSWORD AND ACCESS"),
        q("l3a",3,"Байланыс үшін бір арна жеткілікті. Шығысы қандай?","1","OR","0 OR 1 = 1. Бір арна іске қосулы болғаны жеткілікті.","OR кемінде бір 1 іздейді.","0 OR 1",Format.CIRCUIT),
        q("l3b",3,"Екі арна да өшірулі. Байланыс бар ма?","0","OR","0 OR 0 = 0. Ақиқат болатын ешбір шарт жоқ.","Қосулы арна бар-жоғын анықта.","0 OR 0"),
        q("l3c",3,"OR кестесінің бос ұяшықтарын толтыр.","0|1|1|1","OR","OR тек 0,0 қатарында 0 береді. Кемінде бір 1 бар барлық қатарда нәтиже 1.","Кемінде бір қосулы сигнал жеткілікті.",format=Format.TABLE,labels=listOf("0    0","0    1","1    0","1    1")),
        q("l3d",3,"Wi-Fi қосулы (1), ұялы желі өшірулі (0). Интернет бар ма?","1","OR","1 OR 0 = 1. Wi-Fi интернет байланысын қамтамасыз етеді.","Байланыстың бір түрі жұмыс істесе жеткілікті.","WI-FI OR MOBILE"),
        q("l4a",4,"Инвертордан шыққан сигналды таңда.","0","NOT","NOT 1 = 0. Инвертор ақиқат мәнді жалған мәнге ауыстырады.","NOT бастапқы мәнді кері аударады.","NOT 1",Format.CIRCUIT),
        q("l4b",4,"Өшірулі сигналды кері өзгерт.","1","NOT","NOT 0 = 1. Жалған мән ақиқат мәнге айналады.","0-дің қарама-қарсы логикалық мәнін тап.","NOT 0"),
        q("l4c",4,"Инверсияларды сәйкестендір.","0|1","NOT","NOT 1 = 0; NOT 0 = 1.","Әр мәнді керісінше өзгерт.",format=Format.MATCH,labels=listOf("NOT 1","NOT 0")),
        q("l4d",4,"Екі инвертордан кейін не қалады?","1","NOT","NOT (NOT 1) = NOT 0 = 1. Екі инверсия бастапқы мәнді қайтарады.","Алдымен ішкі NOT амалын орында.","NOT (NOT 1)"),
        q("l5a",5,"A = 1, B = 0. Өрнекті есепте.","0","TABLE","1 AND 0 = 0. Екі шарт бірдей ақиқат емес.","Екі кірістің де 1 екенін тексер.","A AND B"),
        q("l5b",5,"A = 1, B = 0. Жақшадағы амалдан баста.","0","TABLE","1 OR 0 = 1; NOT 1 = 0.","Алдымен OR, кейін NOT орында.","NOT (A OR B)",Format.CIRCUIT),
        q("l5c",5,"NOT(A AND B) кестесін толықтыр.","1|1|1|0","TABLE","AND нәтижелері: 0,0,0,1. NOT оларды 1,1,1,0 мәндеріне аударады.","Алдымен әр қатардың AND нәтижесін есепте.",format=Format.TABLE,labels=listOf("0    0","0    1","1    0","1    1")),
        q("l5d",5,"A = 0, B = 1. Модульдерді ретімен іске қос.","1","TABLE","NOT 0 = 1; 1 AND 1 = 1.","Алдымен A-ны инверсияла.","(NOT A) AND B"),
        q("l5e",5,"A = 1, B = 0. Соңғы сигналды тап.","1","TABLE","NOT 0 = 1; 1 AND 1 = 1; 1 OR 0 = 1.","NOT, AND, OR ретін сақта.","(A AND NOT B) OR B")
    )
    private fun finalQuestions(branch: String): List<Question> {
        val expressions: List<Triple<String,String,String>> = when(branch) {
            "logic" -> listOf(Triple("1 AND 0","0","AND"),Triple("0 OR 1","1","OR"),Triple("1 AND 1","1","AND"),Triple("0 OR 0","0","OR"),Triple("(1 AND 0) OR 1","1","OR"),Triple("1 AND (0 OR 1)","1","AND"),Triple("(0 OR 0) AND 1","0","AND"),Triple("(1 AND 1) OR 0","1","OR"),Triple("(0 OR 1) AND (1 OR 0)","1","AND"),Triple("(1 AND 0) OR (0 AND 1)","0","OR"))
            "security" -> listOf(Triple("NOT 1","0","NOT"),Triple("NOT 0","1","NOT"),Triple("NOT (1 AND 0)","1","NOT"),Triple("NOT (0 OR 1)","0","NOT"),Triple("(NOT 1) AND 1","0","AND"),Triple("(NOT 0) OR 0","1","OR"),Triple("NOT (NOT 1)","1","NOT"),Triple("NOT (1 OR 0)","0","NOT"),Triple("(NOT 0) AND (NOT 1)","0","AND"),Triple("NOT (0 OR (1 AND 0))","1","NOT"))
            else -> listOf(Triple("1 AND 1","1","AND"),Triple("0 OR 1","1","OR"),Triple("NOT 1","0","NOT"),Triple("NOT (1 OR 0)","0","NOT"),Triple("(NOT 0) AND 1","1","AND"),Triple("0 OR (1 AND 0)","0","OR"),Triple("NOT (0 AND 1)","1","NOT"),Triple("(1 OR 0) AND (NOT 1)","0","AND"),Triple("(NOT 0) OR (0 AND 1)","1","OR"),Triple("NOT ((1 AND 1) OR 0)","0","NOT"))
        }
        return expressions.mapIndexed { i, (expression, answer, topic) ->
            q("f_${branch}_$i",6,"${branches.first { it.id == branch }.title}: ${i+1}-сигналды қалпына келтір.", answer,topic,
                "$expression = $answer. ${when(topic) { "AND" -> "AND үшін екі шарт та 1 болуы керек."; "OR" -> "OR үшін кемінде бір шарт 1 болуы керек."; else -> "NOT мәнді керісінше өзгертеді." }}",
                "Жақша → NOT → AND → OR ретімен есепте.",expression,if (i%3==0) Format.CIRCUIT else Format.BINARY)
        }
    }
    val questions = base + branches.flatMap { finalQuestions(it.id) }
    fun question(id: String) = questions.first { it.id == id }
    fun forLevel(level: Int, branch: String = "") = questions.filter { it.level == level && (level != 6 || it.id.startsWith("f_${branch}_")) }
    val badges = listOf(
        Triple("first","Алғашқы қадам","Алғашқы тапсырмаға жауап бер"),
        Triple("logic","Логика шебері","10 бірегей тапсырманы дұрыс орында"),
        Triple("combo","Combo Master","5 сұраққа қатарынан дұрыс жауап бер"),
        Triple("perfect","Мінсіз деңгей","Деңгейді алғашқы әрекеттен қатесіз аяқта"),
        Triple("hero","Cyber Hero","Cyber Core финалын аяқта"),
        Triple("master","Master Programmer","Финалда 95%+ және барлық 18 жұлдызды жина")
    )
}
