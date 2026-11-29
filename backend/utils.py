
import uuid
from datetime import datetime, timezone


def generate_id():
    """Generate a unique ID."""
    return uuid.uuid4().hex[:16]


def current_time():
    """Return the current UTC time."""
    return datetime.now(timezone.utc).isoformat()


def clean_document(document):
    """Remove MongoDB's internal ID before returning data."""
    if document:
        document.pop("_id", None)

    return document
