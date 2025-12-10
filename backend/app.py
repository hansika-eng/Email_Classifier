from fastapi import FastAPI, HTTPException  # create routes, handle requests and return responses. HTTPException - send clean error messages when email doesn't exist.
from fastapi.middleware.cors import CORSMiddleware  # to allow frontend (React) on a different port to call this backend
from pydantic import BaseModel  # data validation to check if json has correct fields and prevents invalid data
from datetime import datetime  # converts time to iso format
from typing import List, Optional  # type hints for lists - list of items and optional fields - something that can be there or not

# Import AI modules
from ml.classifier import EmailClassifier  # categorizing emails
from ml.extractor import extract_deadline_and_tasks  # extracting tasks and deadlines from email body
from ml.summarizer import summarize  # short preview of email content
from ml.priority import compute_priority  # calculating priority score

# THE APP OBJECT → Uvicorn needs this
app = FastAPI(
    title="Smart Inbox AI",
    description="AI Email Overload & Priority Manager",
    version="1.0.0"
)

# --------- CORS (to let frontend call backend) ---------
# Frontend (React) runs on http://localhost:5173
# Backend (FastAPI) runs on http://127.0.0.1:8000
# Different ports → browser blocks by default → so we enable CORS here.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*"  # dev only; later you can restrict it instead of "*"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------- "DATABASE" (TEMP IN-MEMORY) ---------
# This list will store processed emails as Python dicts.
emails_db: List[dict] = []
next_email_id: int = 1  # auto-increment id


# --------- MODELS ---------
class EmailIn(BaseModel):
    # shape of incoming email JSON from frontend / API client
    subject: str
    body: str
    from_email: str
    to_email: str
    received_at: datetime | None = None  # user can send or we use current time


class EmailOut(BaseModel):
    # shape of processed email that we return back to frontend
    id: int
    subject: str
    body: str
    from_email: str
    to_email: str
    received_at: str
    category: str
    priority_score: float
    has_deadline: bool
    deadline: Optional[str]
    tasks: List[str]
    summary: str


# --------- INIT AI COMPONENTS ---------
classifier = EmailClassifier()  # create one classifier object and reuse it


# --------- BASIC ROUTES ---------
@app.get("/")
def home():
    # simple check if backend is alive
    return {"message": "Smart Inbox AI is running!"}


@app.get("/health")
def health():
    # can be used by monitoring / deployment tools
    return {"status": "ok"}


# --------- CORE: INGEST + PROCESS EMAIL ---------
@app.post("/emails/ingest", response_model=EmailOut)
def ingest_email(email: EmailIn):
    """
    1. Takes raw email data
    2. Runs AI pipeline (classify, extract, summarize, priority)
    3. Stores result in in-memory DB with an auto id
    4. Returns the stored email object
    """

    global next_email_id

    # 1) Classify - classifier
    category, confidence = classifier.classify(email.subject, email.body)

    # 2) Extract tasks & deadline - extractor
    extracted = extract_deadline_and_tasks(email.body)

    # 3) Summarize - short summary
    short_summary = summarize(email.subject + ". " + email.body)

    # 4) Priority - score computation
    priority = compute_priority(
        category,
        confidence,
        extracted["has_deadline"],
        False  # is_important_sender (we'll enhance later)
    )

    # Example of raw email JSON coming in:
    # {
    #   "subject": "Pay bill by 15 Dec",  -- classification
    #   "body": "Hi, your electricity bill is due on 15 Dec.",  -- extractor
    #   "from_email": "electricity@service.com",
    #   "to_email": "you@gmail.com"
    # }

    # 5) Build processed email dict - saves the email in emails_db
    processed = {
        "id": next_email_id,
        "subject": email.subject,
        "body": email.body,
        "from_email": email.from_email,
        "to_email": email.to_email,
        "received_at": (email.received_at or datetime.utcnow()).isoformat(),
        "category": category,
        "priority_score": priority,
        "tasks": extracted["tasks"],
        "deadline": extracted["deadline"],
        "has_deadline": extracted["has_deadline"],
        "summary": short_summary,
    }

    # 6) Save to "DB" - returns the processed email with id
    emails_db.append(processed)
    next_email_id += 1

    return processed


# --------- LIST EMAILS (FOR INBOX VIEW) ---------
@app.get("/emails", response_model=List[EmailOut])
def list_emails(
    category: Optional[str] = None,
    sort_by: str = "priority"  # "priority" or "date"
):
    """
    Returns all stored emails, with optional:
    - category filter
    - sorting by priority or date
    This will be used by the frontend to render the Smart Inbox.
    """

    results = emails_db

    # Filter by category if provided
    if category:
        results = [e for e in results if e["category"] == category]

    # Sort
    if sort_by == "priority":
        results = sorted(results, key=lambda e: e["priority_score"], reverse=True)
    elif sort_by == "date":
        results = sorted(results, key=lambda e: e["received_at"], reverse=True)

    return results


# --------- GET SINGLE EMAIL BY ID ---------
@app.get("/emails/{email_id}", response_model=EmailOut)
def get_email(email_id: int):
    """
    Returns one email by its id.
    Used when user clicks on an email in the list to see full details.
    """
    for e in emails_db:
        if e["id"] == email_id:
            return e

    # if not found - send proper error
    raise HTTPException(status_code=404, detail="Email not found")
