# ml/classifier.py

from typing import Tuple # returns category and confidence score

CATEGORIES = [
    "urgent",
    "deadline",
    "bills",
    "college",
    "newsletter",
    "spam",
    "other"
]

class EmailClassifier:
    """
    Decides what CATEGORY an email belongs to.
    This is a temporary rule-based model.
    """

    def classify(self, subject: str, body: str) -> Tuple[str, float]:
        text = (subject + " " + body).lower()

        if "invoice" in text or "bill" in text or "payment" in text:
            return "bills", 0.8

        if "exam" in text or "assignment" in text or "class" in text or "submit" in text:
            return "college", 0.75

        if "unsubscribe" in text or "newsletter" in text or "offer" in text:
            return "newsletter", 0.7

        if "win money" in text or "lottery" in text or "prize" in text:
            return "spam", 0.95

        if "urgent" in text or "immediately" in text or "asap" in text:
            return "urgent", 0.85

        if "submit" in text and "by" in text:
            return "deadline", 0.8

        return "other", 0.6
