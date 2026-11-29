
import os
import logging
import httpx

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List

from database import events_col, guests_col

router = APIRouter(prefix="/api/email", tags=["Email"])
logger = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"


class EmailReminderRequest(BaseModel):
    eventId: str
    guestIds: List[str]
    subject: str
    message: str


async def send_one_email(receiver, subject, body):
    api_key = os.getenv("RESEND_API_KEY")

    if not api_key:
        raise Exception("Resend API key is not configured.")

    payload = {
        "from": "EventOrbit <onboarding@resend.dev>",
        "to": [receiver],
        "subject": subject,
        "text": body
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            RESEND_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json=payload
        )

        response.raise_for_status()


@router.post("/send-reminders")
async def send_email_reminders(body: EmailReminderRequest):

    if not os.getenv("RESEND_API_KEY"):
        raise HTTPException(
            status_code=500,
            detail="Resend API key is not configured."
        )

    event = await events_col.find_one({"id": body.eventId})

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if not body.guestIds:
        raise HTTPException(status_code=400, detail="Select at least one guest")

    guests = await guests_col.find({
        "eventId": body.eventId,
        "id": {"$in": body.guestIds},
        "rsvp": "pending"
    }).to_list(1000)

    if len(guests) != len(set(body.guestIds)):
        raise HTTPException(
            status_code=400,
            detail="Some selected guests are invalid or are no longer pending."
        )

    results = []

    for guest in guests:
        receiver = (guest.get("email") or "").strip()

        if not receiver:
            results.append({
                "name": guest.get("name", "Guest"),
                "email": "",
                "status": "failed",
                "message": "No email address"
            })
            continue

        try:
            await send_one_email(
                receiver,
                body.subject,
                body.message
            )

            results.append({
                "name": guest.get("name", "Guest"),
                "email": receiver,
                "status": "sent",
                "message": "Email sent successfully"
            })

        except Exception:
            logger.exception("Email sending failed for %s", receiver)

            results.append({
                "name": guest.get("name", "Guest"),
                "email": receiver,
                "status": "failed",
                "message": "Email could not be sent. Check Resend configuration."
            })

    return {
        "message": "Email sending completed",
        "results": results
    }
