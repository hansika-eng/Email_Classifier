# ml/extractor.py
#extracting the deadlined tasks from email body
# This is the function that:
# Reads the email body
# Returns
# list of task sentences
# deadline date/time (if detected)
# whether it has a deadline
# And we send this result back to the frontend.


import re #split text into sentences(at punctuation marks)
import dateutil.parser as date_parser #This turns a sentence into a real datetime object.
from typing import List, Dict, Any #type hints for lists-tasks,dicts-return,and any type-values

KEYWORDS = ["by", "before", "on", "due", "last date", "deadline"]

def extract_deadline_and_tasks(text: str) -> Dict[str, Any]:
    """
    Extracts:
      - Task-like sentences
      - Deadlines (dates/times)
    """
    sentences = re.split(r'(?<=[.!?])\s+', text.strip())
    tasks: List[str] = []
    deadline = None

    for s in sentences:
        lower = s.lower()

        if any(k in lower for k in KEYWORDS):
            tasks.append(s.strip())
            if deadline is None:
                try:
                    dt = date_parser.parse(s, fuzzy=True)
                    deadline = dt.isoformat()
                except:
                    pass

    return {
        "tasks": tasks,
        "has_deadline": deadline is not None,
        "deadline": deadline
    }
