package com.example.voicecalculator

import com.example.voicecalculator.voice.SpeechPlan
import com.example.voicecalculator.voice.VoiceLanguage
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class SpeechPlanTest {
    @Test fun numericTranscriptUsesTheActualRecognitionOrSelectedLanguage() {
        assertEquals("ru", VoiceLanguage.resolve("8 + 10", "auto", null, "ru", "en"))
        assertEquals("ru", VoiceLanguage.resolve("8 + 10", "auto", null, "system", "ru"))
        assertEquals("en", VoiceLanguage.resolve("8 + 10", "auto", "en-US", "ru", "ru"))
        assertEquals("kk", VoiceLanguage.resolve("8 + 10", "kk", "ru-RU", "ru", "ru"))
        assertEquals("kk", VoiceLanguage.resolve("сегіз қосу он", "auto", null, "ru", "ru"))
        assertEquals("ru", VoiceLanguage.resolve("восемь плюс десять", "auto", null, "kk", "kk"))
        assertEquals("en", VoiceLanguage.resolve("eight plus ten", "auto", null, "kk", "kk"))
    }

    @Test fun calculationAndAnswerHaveACompletePlanInEveryLanguage() {
        for (language in listOf("kk", "ru", "en")) {
            assertEquals(SpeechPlan.Utterance(language, listOf("n8", "plus", "n10", "equals", "n18")),
                SpeechPlan.answer("18", language, "8 + 10"))
            assertEquals(listOf("n8", "minus", "n10", "equals", "negative", "n2"),
                SpeechPlan.answer("-2", language, "8 - 10").clips)
            assertEquals(listOf("n8", "multiply", "n10", "equals", "n80"),
                SpeechPlan.answer("80", language, "8 × 10").clips)
            assertEquals(listOf("n20", "divide", "n5", "equals", "n4"),
                SpeechPlan.answer("4", language, "20 ÷ 5").clips)
            assertEquals(listOf("sqrt", "n81", "equals", "n9"),
                SpeechPlan.answer("9", language, "sqrt(81)").clips)
        }
    }

    @Test fun fractionsAndScientificNotationKeepEveryDisplayedDigit() {
        assertEquals(listOf("negative", "n3", "point", "n0", "n0", "n1", "n2", "n3", "n4", "n5", "n0"),
            SpeechPlan.number("-3.00123450", "kk"))
        assertEquals(listOf("n1", "point", "n2", "n5", "multiply", "n10", "power", "negative", "n12"),
            SpeechPlan.number("1.25×10^-12", "en"))
        assertEquals(SpeechPlan.number("1.25×10^-12", "en"), SpeechPlan.number("1.25e-12", "en"))
    }

    @Test fun largeNumbersAndRussianThousandFormsDoNotOverflow() {
        assertEquals(listOf("n20", "n1_f", "scale3", "n5"), SpeechPlan.number("21005", "ru"))
        assertEquals(listOf("n12", "scale3_many"), SpeechPlan.number("12000", "ru"))
        assertEquals(listOf("n2_f", "scale3_few"), SpeechPlan.number("2000", "ru"))
        assertEquals(listOf("n1", "scale12"), SpeechPlan.number("1000000000000", "kk"))
        assertEquals(30, SpeechPlan.number("9".repeat(30), "kk")!!.size)
    }

    @Test fun unsupportedExpressionStillSpeaksTheCorrectAnswer() {
        assertEquals(listOf("answer", "n1"), SpeechPlan.answer("1", "en", "sin(90)").clips)
        assertEquals(listOf("err_zero"), SpeechPlan.answer("Нөлге бөлуге болмайды", "kk").clips)
        assertEquals(listOf("err_zero"), SpeechPlan.answer("Деление на ноль недопустимо", "ru").clips)
        assertEquals(listOf("err_zero"), SpeechPlan.answer("Division by zero is not allowed", "en").clips)
    }

    @Test fun allGeneratedNumberPlansHaveRealAudioAssets() {
        val root = File("src/main/assets/speech")
        assertTrue("Bundled speech directory missing", root.isDirectory)
        for (language in listOf("kk", "ru", "en")) {
            val clips = mutableSetOf<String>()
            for (n in 0..999) {
                for (scale in listOf("", "000", "000000", "000000000", "000000000000")) {
                    clips += SpeechPlan.number("$n$scale", language)!!
                }
            }
            clips += SpeechPlan.answer("-0.123456789", language, "sqrt(81) + 8 * 10 / 5 - 4^2").clips
            clips += listOf("err_invalid", "err_zero", "err_domain", "err_large", "err_factorial", "err_brackets", "err_understood")
            for (clip in clips) {
                val asset = File(root, "$language/$clip.pcm")
                assertTrue("Missing/silent asset: $asset", asset.isFile && asset.length() > 4000 && asset.length() % 2L == 0L)
            }
        }
    }
}
