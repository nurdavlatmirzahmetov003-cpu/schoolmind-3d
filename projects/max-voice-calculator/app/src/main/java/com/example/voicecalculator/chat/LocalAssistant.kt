package com.example.voicecalculator.chat

import com.example.voicecalculator.math.Evaluator
import com.example.voicecalculator.math.Formatter
import java.math.BigDecimal

/**
 * Local deterministic math tutor. Answers questions in the language of the
 * question; calculations always go through the local engine — never guessed.
 * A cloud AI (Firebase AI Logic / Gemini) can later be plugged in behind the
 * same interface; see AI_TUTOR_SETUP.md.
 */
object LocalAssistant {

    data class Topic(val keywords: List<String>, val kk: String, val ru: String, val en: String)

    private val topics = listOf(
        Topic(
            listOf("екілік", "binary", "двоичн"),
            "Екілік санау жүйесі — тек екі цифрдан (0 және 1) тұратын позициялық жүйе. Әрбір орын 2-нің дәрежесі. Мысалы: 101101₂ = 1·2⁵ + 0·2⁴ + 1·2³ + 1·2² + 0·2¹ + 1·2⁰ = 45₁₀. Компьютерлер осы жүйеде жұмыс істейді, себебі транзистордың екі күйі (ток бар/жоқ) бар.",
            "Двоичная система счисления — позиционная система с основанием 2, использует только цифры 0 и 1. Каждый разряд — степень двойки. Например: 101101₂ = 1·2⁵ + 0·2⁴ + 1·2³ + 1·2² + 0·2¹ + 1·2⁰ = 45₁₀. На ней работают компьютеры, потому что транзистор имеет два состояния (есть ток / нет тока).",
            "The binary numeral system is base-2 positional notation using only digits 0 and 1. Each position is a power of two. Example: 101101₂ = 1·2⁵ + 0·2⁴ + 1·2³ + 1·2² + 0·2¹ + 1·2⁰ = 45₁₀. Computers use it because a transistor has two states (current / no current)."
        ),
        Topic(
            listOf("он алтылық", "hexadecimal", "шестнадцат", "гекс", "hex"),
            "Оналтылық санау жүйесі — 16 негізі бар жүйе: 0–9 және A=10, B=11, C=12, D=13, E=14, F=15. Бір он алтылық цифры 4 екілік битті білдіреді, сондықтан ол екілікті қысқа жазу үшін ыңғайлы. Мысалы: FF₁₆ = 255₁₀ = 11111111₂. «Жүйелер» бөлімінде кез келген санды айналдыра аласыз.",
            "Шестнадцатеричная система — система с основанием 16: цифры 0–9 и буквы A=10 … F=15. Одна hex-цифра кодирует 4 бита, поэтому hex удобно для краткой записи двоичных чисел. Например: FF₁₆ = 255₁₀ = 11111111₂. Переводить числа можно в разделе «Системы».",
            "The hexadecimal system is base-16 notation: digits 0–9 and A=10 … F=15. One hex digit encodes 4 bits, which makes it a compact way to write binary numbers. Example: FF₁₆ = 255₁₀ = 11111111₂. Try converting numbers in the Number Systems tab."
        ),
        Topic(
            listOf("пайыз", "процент", "percent"),
            "Пайыз — жүзден бір бөлік. X-тың Y% табу үшін: X × Y ÷ 100. Мысалы: 280-нің 15% = 280 × 15 ÷ 100 = 42. Калькуляторда «15% × 280» деп жазуға болады, ал «200 + 10%» деген жазылу 200-ге өзінің 10% қосу дегенді білдіреді (220).",
            "Процент — одна сотая часть. Чтобы найти Y% от X: X × Y ÷ 100. Например: 15% от 280 = 280 × 15 ÷ 100 = 42. В калькуляторе можно записать «15% × 280», а запись «200 + 10%» означает прибавить к 200 десять процентов от 200 (получится 220).",
            "A percent is one hundredth. To find Y% of X: X × Y ÷ 100. Example: 15% of 280 = 280 × 15 ÷ 100 = 42. In the calculator type “15% × 280”; note that “200 + 10%” adds ten percent of 200 to 200 (giving 220)."
        ),
        Topic(
            listOf("дискриминант", "discriminant", "квадрат теңдеу", "квадратное уравнен", "quadratic"),
            "Квадрат теңдеу ax² + bx + c = 0 түрінде болады. Дискриминант D = b² − 4ac. Егер D > 0 — екі түбір, D = 0 — бір түбір, D < 0 — нақты түбірлер жоқ. Түбірлер формуласы: x = (−b ± √D) / 2a. «Шешу» бөлімінде Квадрат теңдеуді таңдап, a, b, c коэффциенттерін енгізіңіз — қадамдарымен көрсетеміз.",
            "Квадратное уравнение имеет вид ax² + bx + c = 0. Дискриминант D = b² − 4ac. Если D > 0 — два корня, D = 0 — один, D < 0 — действительных корней нет. Корни: x = (−b ± √D) / 2a. В разделе «Решение» выберите «Квадратное уравнение», введите a, b и c — покажем дискриминант и корни по шагам.",
            "A quadratic equation has the form ax² + bx + c = 0. The discriminant is D = b² − 4ac: D > 0 gives two roots, D = 0 one root, D < 0 no real roots. Roots: x = (−b ± √D) / 2a. Use the Solve tab → Quadratic equation, enter a, b, c and you will see the discriminant and roots step by step."
        ),
        Topic(
            listOf("факториал", "factorial", "факториал"),
            "n! (факториал) — 1-ден n-ге дейінгі барлық бүтін сандардың көбейтіндісі: 5! = 1·2·3·4·5 = 120. 0! = 1 деп анықталған. Факториал комбинаторикада реттеу санын есептеу үшін қолданылады.",
            "n! (факториал) — произведение всех целых чисел от 1 до n: 5! = 1·2·3·4·5 = 120. По определению 0! = 1. Факториал используется в комбинаторике для подсчёта числа перестановок.",
            "n! (factorial) is the product of all positive integers up to n: 5! = 1·2·3·4·5 = 120. By definition 0! = 1. Factorials appear in combinatorics when counting permutations."
        ),
        Topic(
            listOf("орташа", "медиана", "mean", "median", "статистик", "арифметическое среднее"),
            "Арифметикалық орташа — барлық сандардың қосындысын олардың санына бөлу. Медиана — сұрыпталған тізімнің ортасындағы сан. «Шешу → Статистика» бөлімінде орташа, медиана, минимум, максимум және стандартты ауытқуды автоматты есептейміз.",
            "Среднее арифметическое — сумма всех чисел, делённая на их количество. Медиана — средний элемент отсортированного списка. В разделе «Решение → Статистика» среднее, медиану, минимум, максимум и стандартное отклонение считаются автоматически.",
            "The arithmetic mean is the sum of the numbers divided by how many there are. The median is the middle value of the sorted list. In Solve → Statistics the mean, median, min, max and standard deviation are computed automatically."
        ),
        Topic(
            listOf("бит", "bit", "және/немесе", "xor", "bitwise", "побитов"),
            "Биттік амалдар сандарды екілік түрде бит-битпен өңдейді: AND — екі бит тең 1 болса 1; OR — кемінде біреуі 1 болса 1; XOR — тек біреуі 1 болса 1; NOT — биттерді айналдырады (керісінше); сдвиг влево/вправо — 2-ге көбейту/бөлу. «Жүйелер» бөлімінде 8/16/32/64 бит енін таңдап көруге болады.",
            "Побитовые операции работают с двоичными битами числа: AND — 1, только если оба бита 1; OR — 1, если хотя бы один 1; XOR — 1, если ровно один 1; NOT — инвертирует биты; сдвиг влево/вправо — умножение/деление на 2. В разделе «Системы» можно выбрать разрядность 8/16/32/64 бита.",
            "Bitwise operations work on the binary bits of a number: AND is 1 only if both bits are 1; OR is 1 if at least one is 1; XOR is 1 if exactly one is 1; NOT flips the bits; left/right shifts multiply/divide by 2. Choose 8/16/32/64-bit width in the Number Systems tab."
        )
    )

    /** Question words stripped before trying to evaluate an expression. */
    private val stripWords = setOf(
        "неше", "қанша", "есепте", "есептеп", "шығар", "бер", "тең", "ма", "ме", "ба", "бе", "нәтиже",
        "сколько", "будет", "равно", "чему", "посчитай", "вычисли", "вычислить", "рассчитай",
        "what", "is", "whats", "how", "much", "many", "calculate", "compute", "equals", "please"
    )

    fun answer(question: String): String {
        val q = question.trim()
        val lower = q.lowercase()
        val lang = detect(lower)

        // 1) math expression? strip question words and try the local engine
        val mathCandidate = lower.split(Regex("[\\s,?!]+"))
            .filter { it.isNotBlank() && it !in stripWords && it !in listOf("равно", "же") }
            .joinToString(" ")
        val result = tryEval(mathCandidate)
        if (result != null) {
            return when (lang) {
                "kk" -> "Есептеп көрейік: $mathCandidate = $result.\nЕгер шешу жолын түсіндірсім дегіңіз келсе, сұраңыз."
                "ru" -> "Считаем: $mathCandidate = $result.\nЕсли нужно объяснение по шагам — спросите."
                else -> "Let's compute: $mathCandidate = $result.\nIf you want a step-by-step explanation — just ask."
            }
        }

        // 2) knowledge base topic?
        for (t in topics) {
            if (t.keywords.any { k -> lower.contains(k) }) {
                return when (lang) {
                    "kk" -> t.kk; "ru" -> t.ru; else -> t.en
                }
            }
        }

        // 3) fallback: honest statement of what the local tutor can do
        return when (lang) {
            "kk" -> "Бұл сұраққа жергілікті білім базамда жауабы жоқ. Мен мыналарды түсіндіре аламын: екілік/оналтылық санау жүйелері, пайыздар, квадрат теңдеу, факториал, статистика, биттік амалдар — сондай-ақ кез келген өрнекті дәл есептеймін (мысалы: «2 + 3 × 4 неше?»)."
            "ru" -> "В локальной базе знаний нет ответа на этот вопрос. Я могу объяснить: двоичную/шестнадцатеричную системы, проценты, квадратные уравнения, факториал, статистику, побитовые операции — и точно вычислю любое выражение (например: «сколько будет 2 + 3 × 4?»)."
            else -> "My local knowledge base has no answer for that yet. I can explain: binary/hexadecimal systems, percentages, quadratic equations, factorials, statistics, bitwise operations — and I can compute any expression exactly (e.g. “what is 2 + 3 × 4?”)."
        }
    }

    private fun detect(lower: String): String {
        val kk = listOf("нә", "ға", "не?", "екілік", "пайыз", "қанша", "неше", "деген не", "қалай").count { lower.contains(it) }
        val ru = listOf("что", "как", "сколько", "системе", "процент", "уравнение", "будет", "равно").count { lower.contains(it) }
        val en = listOf("what", "how", "is ", "percent", "binary", "hex", "equation").count { lower.contains(it) }
        return when {
            kk >= ru && kk >= en -> "kk"
            ru >= en -> "ru"
            else -> "en"
        }
    }

    private fun tryEval(expr: String): String? {
        if (!Regex(".*[+\\-×÷*×/^%!].*").containsMatchIn(expr)) return null
        if (!Regex("^[0-9a-z\\.\\s\\+\\-×÷\\*\\/^%!()]+$").matches(expr)) return null
        return try {
            val cfg = Evaluator.Config()
            Formatter.format(Evaluator.evaluateExpression(expr, cfg))
        } catch (e: Exception) { null }
    }
}
