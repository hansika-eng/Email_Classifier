# ml/priority.py

def compute_priority(category: str,
                     confidence: float,
                     has_deadline: bool,
                     is_important_sender: bool) -> float:

    score = 0.0

    if category in ["urgent", "deadline"]:
        score += 0.5
    elif category in ["bills", "college"]:
        score += 0.35
    elif category == "newsletter":
        score += 0.15
    elif category == "spam":
        score -= 0.4

    score += confidence * 0.3

    if has_deadline:
        score += 0.2

    if is_important_sender:
        score += 0.2

    return max(0.0, min(1.0, score))
