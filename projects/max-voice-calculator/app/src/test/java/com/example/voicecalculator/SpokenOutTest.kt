package com.example.voicecalculator

import com.example.voicecalculator.voice.SpokenOut
import org.junit.Assert.assertEquals
import org.junit.Test

class SpokenOutTest {
    @Test fun kazakh_numbers_are_complete() {
        assertEquals("он", SpokenOut.kazakh("10"))
        assertEquals("жиырма төрт", SpokenOut.kazakh("24"))
        assertEquals("нөл бүтін жүзден жиырма бес", SpokenOut.kazakh("0.25"))
        assertEquals("минус үш бүтін мыңнан жүз жиырма бес", SpokenOut.kazakh("-3.125"))
    }
}
