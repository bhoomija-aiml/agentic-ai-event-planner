
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from database import events_col, guests_col, expenses_col, ai_plans_col
from models import EventCreate

router = APIRouter(prefix="/api/events", tags=["Events"])


# Get all events
@router.get("")
async def get_events():
    events = await events_col.find(
        {}, {"_id": 0}
    ).to_list(1000)

    return sorted(events, key=lambda event: event.get("date", ""))


# Create a new event
@router.post("", status_code=201)
async def create_event(body: EventCreate):
    event = body.model_dump()

    event["id"] = uuid.uuid4().hex[:16]
    event["createdAt"] = datetime.now(timezone.utc).isoformat()

    budget = event["budget"]

    event["expenseAllocation"] = {
        "venue": round(budget * 0.35),
        "catering": round(budget * 0.30),
        "decor": round(budget * 0.15),
        "av": round(budget * 0.10),
        "misc": round(budget * 0.10)
    }

    await events_col.insert_one(event)
    event.pop("_id", None)

    return event


# Update an existing event
@router.put("/{event_id}")
async def update_event(event_id: str, body: EventCreate):
    event = body.model_dump()

    budget = event["budget"]

    event["expenseAllocation"] = {
        "venue": round(budget * 0.35),
        "catering": round(budget * 0.30),
        "decor": round(budget * 0.15),
        "av": round(budget * 0.10),
        "misc": round(budget * 0.10)
    }

    event["updatedAt"] = datetime.now(timezone.utc).isoformat()

    result = await events_col.update_one(
        {"id": event_id},
        {"$set": event}
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    updated_event = await events_col.find_one(
        {"id": event_id},
        {"_id": 0}
    )

    return updated_event


# Delete an event
@router.delete("/{event_id}")
async def delete_event(event_id: str):
    result = await events_col.delete_one({"id": event_id})

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    await guests_col.delete_many({"eventId": event_id})
    await expenses_col.delete_many({"eventId": event_id})
    await ai_plans_col.delete_one({"eventId": event_id})

    return {
        "message": "Event deleted successfully"
    }
