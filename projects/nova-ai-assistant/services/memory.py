class Memory:
    def __init__(self, db):
        self.db = db

    def remember(self, text):
        return self.db.add_note(text)
