package com.example.voicecalculator

import com.example.voicecalculator.voice.VoiceParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Acceptance cases: Kazakh / Russian / English spoken math,
 * including number-system voice commands.
 */
class VoiceParserTest {

    private fun expr(text: String, lang: String = "auto"): String {
        val r = VoiceParser.parse(text, lang)
        val e = r.intent
        assertTrue("no expression for: $text (lang=${r.language})", e is VoiceParser.Intent.Expression)
        return (e as VoiceParser.Intent.Expression).expression.replace(" ", "")
    }

    private fun eval(text: String, lang: String = "auto"): String {
        val e = expr(text, lang)
        return com.example.voicecalculator.math.Formatter.format(
            com.example.voicecalculator.math.Evaluator.evaluateExpression(e)
        )
    }

    // ---------- Kazakh ----------

    @Test fun kz_infix_plus() {
        assertEquals("10+5", expr("он қосу бес", "kk"))
        assertEquals("15", eval("он қосу бес", "kk"))
    }

    @Test fun kz_command_plus() {
        assertEquals("38", eval("жиырма беске он үшті қос", "kk"))
        assertEquals("38", eval("25-ке 13-ті қос", "kk"))
        assertEquals("5", eval("минус беске онды қос", "kk"))
    }
    @Test fun kz_command_minus() {
        assertEquals("5", eval("оннан бесті азайт", "kk"))
    }

    @Test fun kz_command_mul_div() {
        assertEquals("96", eval("он екіні сегізге көбейт", "kk"))
        assertEquals("96", eval("он екі көбейту сегіз", "kk"))
        assertEquals("25", eval("жүзді төртке бөл", "kk"))
    }

    @Test fun kz_power() {
        assertEquals("2^8", expr("екінің сегізінші дәрежесі", "kk"))
        assertEquals("1024", eval("екінің оныншы дәрежесі", "kk"))
    }

    @Test fun kz_root() {
        assertEquals("sqrt(144)", expr("жүз қырық төрттің квадрат түбірі", "kk"))
        assertEquals("12", eval("жүз қырық төрттің квадрат түбірі", "kk"))
    }

    @Test fun kz_percent() {
        assertEquals("37.5", eval("екі жүз елу санның он бес пайызы", "kk"))
    }

    @Test fun kz_brackets() {
        assertEquals("20", eval("ашық жақша екі плюс үш жабық жақша көбейту төрт", "kk"))
    }

    @Test fun kz_mult() {
        assertEquals("250", eval("екі жүз елу", "kk"))
        assertEquals("1984", eval("мың тоғыз жүз сексен төрт", "kk"))
        assertEquals("125", eval("жүз жиырма бес", "kk"))
    }

    // ---------- Russian ----------

    @Test fun ru_infix() {
        assertEquals("15", eval("десять плюс пять", "ru"))
        assertEquals("3000", eval("двести пятьдесят умножить на двенадцать", "ru"))
        assertEquals("25", eval("сто разделить на четыре", "ru"))
    }

    @Test fun ru_command() {
        assertEquals("15", eval("к десяти прибавь пять", "ru"))
        assertEquals("5", eval("из десяти вычти пять", "ru"))
    }

    @Test fun ru_power_root() {
        assertEquals("256", eval("два в восьмой степени", "ru"))
        assertEquals("12", eval("квадратный корень из ста сорока четырех", "ru"))
    }

    @Test fun ru_percent() {
        assertEquals("42", eval("пятнадцать процентов от двухсот восьмидесяти", "ru"))
    }

    @Test fun ru_brackets_precedence() {
        assertEquals("14", eval("два плюс три умножить на четыре", "ru"))
        assertEquals("20", eval("открывается скобка два плюс три закрывается скобка умножить на четыре", "ru"))
    }

    @Test fun ru_mult() {
        assertEquals("125", eval("сто двадцать пять", "ru"))
    }

    // ---------- English ----------

    @Test fun en_infix() {
        assertEquals("15", eval("ten plus five", "en"))
        assertEquals("325", eval("twenty five times thirteen", "en"))
        assertEquals("25", eval("one hundred divided by four", "en"))
    }

    @Test fun en_command() {
        assertEquals("15", eval("add five to ten", "en"))
        assertEquals("5", eval("subtract five from ten", "en"))
        assertEquals("5", eval("add ten to negative five", "en"))
    }

    @Test fun en_power_root() {
        assertEquals("256", eval("two to the power of eight", "en"))
        assertEquals("12", eval("square root of one hundred forty four", "en"))
    }

    @Test fun en_percent() {
        assertEquals("42", eval("fifteen percent of two hundred eighty", "en"))
    }

    @Test fun en_precedence_brackets() {
        assertEquals("14", eval("two plus three times four", "en"))
        assertEquals("20", eval("open bracket two plus three close bracket times four", "en"))
    }

    @Test fun en_mult() {
        assertEquals("125", eval("one hundred twenty five", "en"))
        assertEquals("1.5", eval("one point five", "en"))
    }

    // ---------- number systems via voice ----------

    @Test fun convert_en() {
        val r = VoiceParser.parse("convert binary 101101 to decimal", "en")
        val c = r.intent
        assertTrue(c is VoiceParser.Intent.Convert)
        c as VoiceParser.Intent.Convert
        assertEquals(2, c.fromBase)
        assertEquals(10, c.toBase)
        assertEquals("101101", c.number)
    }

    @Test fun convert_ru() {
        val r = VoiceParser.parse("переведи 255 из десятичной в шестнадцатеричную", "ru")
        val c = r.intent
        assertTrue(c is VoiceParser.Intent.Convert)
        c as VoiceParser.Intent.Convert
        assertEquals(10, c.fromBase)
        assertEquals(16, c.toBase)
        assertEquals("255", c.number)
    }

    @Test fun convert_ru_binary_to_decimal() {
        val r = VoiceParser.parse("переведи двоичное 101101 в десятичную систему", "ru")
        val c = r.intent
        assertTrue(c is VoiceParser.Intent.Convert)
        c as VoiceParser.Intent.Convert
        assertEquals(2, c.fromBase)
        assertEquals(10, c.toBase)
        assertEquals("101101", c.number)
    }

    @Test fun base_arithmetic_ru() {
        val r = VoiceParser.parse("сложи двоичные числа 1010 и 1101", "ru")
        val c = r.intent
        assertTrue(c is VoiceParser.Intent.BaseArithmetic)
        c as VoiceParser.Intent.BaseArithmetic
        assertEquals(2, c.base)
        assertEquals('+', c.op)
        assertEquals(listOf("1010", "1101"), c.operands)
    }

    @Test fun auto_detect() {
        val r = VoiceParser.parse("десять плюс пять", "auto")
        assertEquals("ru", r.language)
        val r2 = VoiceParser.parse("ten plus five", "auto")
        assertEquals("en", r2.language)
    }

    // ---------- cross-language robustness ----------
    // The app tries the selected language first, then falls back to the others.
    // These phrases must parse in their own language even when another language
    // was selected/detected first.

    private fun exprAnyLang(text: String, firstLang: String): String? {
        val order = if (firstLang == "auto") listOf("auto", "kk", "ru", "en") else listOf(firstLang, "kk", "ru", "en").distinct()
        var parsed = VoiceParser.parse(text, order.first())
        if (parsed.intent == null) {
            for (lang in order.drop(1)) {
                val alt = VoiceParser.parse(text, lang)
                if (alt.intent != null) { parsed = alt; break }
            }
        }
        val e = parsed.intent ?: return null
        return (e as VoiceParser.Intent.Expression).expression
    }

    private fun evalExpr(expression: String): String =
        com.example.voicecalculator.math.Formatter.format(
            com.example.voicecalculator.math.Evaluator.evaluateExpression(expression)
        )

    @Test fun kz_phrase_understood_even_if_ru_selected() {
        assertEquals("1+1", exprAnyLang("бір қосу бір", "ru")?.replace(" ", ""))
        assertEquals("38", evalExpr(exprAnyLang("жиырма беске он үшті қос", "ru")!!))
    }

    @Test fun kz_phrase_understood_even_if_auto_picks_wrong() {
        assertEquals("1+1", exprAnyLang("бір қосу бір", "auto")?.replace(" ", ""))
        assertEquals("2", evalExpr(exprAnyLang("бір қосу бір", "auto")!!))
    }

    @Test fun ru_phrase_understood_even_if_kk_selected() {
        assertEquals("15", evalExpr(exprAnyLang("десять плюс пять", "kk")!!))
    }

    @Test fun en_phrase_understood_even_if_kk_selected() {
        assertEquals("15", evalExpr(exprAnyLang("ten plus five", "kk")!!))
    }

    @Test fun kz_basic_words_are_numbers() {
        // "бір" and "қосу" must classify cleanly: expression is exactly 1+1
        val e = expr("бір қосу бір", "kk").replace(" ", "")
        assertEquals("1+1", e)
    }

    @Test fun basic_voice_operations_in_each_language() {
        assertEquals("7", eval("он екі азайту бес", "kk"))
        assertEquals("24", eval("сегіз көбейту үш", "kk"))
        assertEquals("4", eval("жиырма бөлу бес", "kk"))
        assertEquals("9", eval("сексен бірдің түбірі", "kk"))
        assertEquals("9", eval("түбір асты сексен бір", "kk"))
        assertEquals("7", eval("двенадцать минус пять", "ru"))
        assertEquals("24", eval("восемь умножить на три", "ru"))
        assertEquals("4", eval("двадцать разделить на пять", "ru"))
        assertEquals("9", eval("корень из восьмидесяти одного", "ru"))
        assertEquals("7", eval("twelve minus five", "en"))
        assertEquals("24", eval("eight times three", "en"))
        assertEquals("4", eval("twenty divided by five", "en"))
        assertEquals("9", eval("square root of eighty one", "en"))
    }

    @Test fun repeated_commands_parse_independently() {
        assertEquals("15", eval("он қосу бес", "kk"))
        assertEquals("5", eval("он азайту бес", "kk"))
        assertEquals("50", eval("он көбейту бес", "kk"))
        assertEquals("2", eval("он бөлу бес", "kk"))
        assertEquals("15", eval("10 + 5", "kk"))
        assertEquals("5", eval("10 - 5", "ru"))
        assertEquals("50", eval("10 × 5", "en"))
        assertEquals("2", eval("10 / 5", "en"))
    }
}
