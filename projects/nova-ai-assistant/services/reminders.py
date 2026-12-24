from datetime import datetime

class Reminders:
    def __init__(self, db):
        self.db = db

    def add(self, title, when):
        return self.db.add_reminder(title, when.isoformat(timespec="seconds"))

    def due(self):
        return self.db.claim_due_reminders(datetime.now().isoformat(timespec="seconds"))

    def pending(self):
        return self.db.reminders()
