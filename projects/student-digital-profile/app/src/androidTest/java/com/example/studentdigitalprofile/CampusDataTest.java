package com.example.studentdigitalprofile;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.json.JSONArray;
import org.json.JSONObject;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class CampusDataTest {
    @Test public void weeklyScheduleContainsFifteenSortedNonOverlappingLessons() throws Exception {
        JSONObject data = CampusData.create(); assertTrue(data.getBoolean("sample")); assertEquals(15, data.getJSONArray("lessons").length());
        for (int day = 0; day < 5; day++) {
            int last = 0; assertEquals(3, CampusData.lessons(data, day).size());
            for (JSONObject lesson : CampusData.lessons(data, day)) {
                assertTrue(CampusData.minutes(lesson.getString("start")) >= last);
                last = CampusData.minutes(lesson.getString("end"));
            }
        }
        assertEquals(0, CampusData.lessons(data, 6).size());
        assertEquals(0, CampusData.weekday("2026-09-07"));
    }
    @Test public void attendanceExcludesUnknownAndExcusedAndHandlesEmptyData() throws Exception {
        assertEquals(-1, CampusData.attendancePercent(new JSONObject()));
        JSONObject records = new JSONObject().put("one", "present").put("two", "absent").put("three", "excused").put("four", "unknown");
        assertEquals(50, CampusData.attendancePercent(records));
    }
    @Test public void averageAndOverdueRespectSubjectAndCompletion() throws Exception {
        JSONArray marks = new JSONArray().put(new JSONObject().put("subject", "A").put("score", 80))
                .put(new JSONObject().put("subject", "A").put("score", 100)).put(new JSONObject().put("subject", "B").put("score", 30));
        assertEquals(90, CampusData.average(marks, "A"), 0.01);
        assertEquals(70, CampusData.average(marks, null), 0.01);
        JSONObject task = new JSONObject().put("due", "2026-09-10").put("done", false);
        assertTrue(CampusData.overdue(task, "2026-09-11"));
        task.put("done", true); assertFalse(CampusData.overdue(task, "2026-09-11"));
    }
    @Test public void timeRejectsInvalidValues() {
        for (String value : new String[]{"24:00", "09:72", "9:00", "abc"}) {
            try { CampusData.minutes(value); fail(value); } catch (IllegalArgumentException expected) { }
        }
    }
}
