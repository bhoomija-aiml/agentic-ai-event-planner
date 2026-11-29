
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from database import guests_col, events_col
from models import GuestCreate, GuestRsvpUpdate

router = APIRouter(prefix="/api/guests", tags=["Guests"])


@router.get("/{event_id}")
async def get_guests(event_id: str):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    guests = await guests_col.find(
        {"eventId": event_id}, {"_id": 0}
    ).to_list(1000)

    return guests


@router.post("/{event_id}", status_code=201)
async def add_guest(event_id: str, body: GuestCreate):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    guest = body.model_dump()
    guest["id"] = uuid.uuid4().hex[:16]
    guest["eventId"] = event_id
    guest["createdAt"] = datetime.now(timezone.utc).isoformat()

    await guests_col.insert_one(guest)
    guest.pop("_id", None)

    return guest


@router.patch("/{event_id}/{guest_id}")
async def update_guest_rsvp(
    event_id: str,
    guest_id: str,
    body: GuestRsvpUpdate
):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    result = await guests_col.update_one(
        {"id": guest_id, "eventId": event_id},
        {"$set": body.model_dump()}
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Guest not found")

    return {"message": "Guest RSVP updated successfully"}


@router.delete("/{event_id}/{guest_id}")
async def delete_guest(event_id: str, guest_id: str):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    result = await guests_col.delete_one(
        {"id": guest_id, "eventId": event_id}
    )

    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Guest not found")

    return {"message": "Guest deleted successfully"}
