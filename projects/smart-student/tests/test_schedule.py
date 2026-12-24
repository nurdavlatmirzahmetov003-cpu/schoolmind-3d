"""Сабақтың басталу және аяқталу шекараларын тексеру."""

import unittest
from unittest.mock import patch

from utils.helpers import get_schedule_overview


class ScheduleStatusTests(unittest.TestCase):
    def test_running_lesson_changes_at_time_boundaries(self):
        lessons = [
            {"time": "09:00", "end": "10:00", "subject": "Python"},
            {"time": "10:30", "end": "11:20", "subject": "Database"},
        ]
        with patch("utils.helpers.now_minutes", return_value=8 * 60 + 59):
            running, upcoming = get_schedule_overview(lessons)
            self.assertIsNone(running)
            self.assertEqual(upcoming["subject"], "Python")
        with patch("utils.helpers.now_minutes", return_value=9 * 60):
            running, upcoming = get_schedule_overview(lessons)
            self.assertEqual(running["subject"], "Python")
            self.assertEqual(upcoming["subject"], "Database")
        with patch("utils.helpers.now_minutes", return_value=10 * 60):
            running, upcoming = get_schedule_overview(lessons)
            self.assertIsNone(running)
            self.assertEqual(upcoming["subject"], "Database")


if __name__ == "__main__":
    unittest.main()
