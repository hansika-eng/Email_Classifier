# ml/summarizer.py
def summarize(text: str, max_chars: int = 200) -> str:
    """
    Simple fallback summarizer.
    Later replaced by a real transformer model.
    """
    text = text.replace("\n", " ").strip() #removes line breaks and extra spaces
    return text if len(text) <= max_chars else text[:max_chars] + "..."
#This line is doing two things:
#if the email is short, it returns the whole email as summary.
#if the email is long, it truncates it to max_chars and adds "..." at the end.