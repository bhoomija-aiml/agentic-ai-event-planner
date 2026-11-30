
import os
import logging
import httpx

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List

from database import events_col, guests_col

router = APIRouter(prefix="/api/email", tags=["Email"])
logger = logging.getLogger(__name__)


class EmailReminderRequest(BaseModel):
    eventId: str
    guestIds: List[str]
    subject: str
    message: str


async def send_one_email(receiver, subject, message):
    script_url = os.getenv("GOOGLE_SCRIPT_URL")
    secret = os.getenv("GOOGLE_SCRIPT_SECRET")

    if not script_url or not secret:
        raise Exception("Google email service is not configured.")

    async with httpx.AsyncClient(
        timeout=30,
        follow_redirects=True
    ) as client:

        response = await client.post(
            script_url,
            json={
                "token": secret,
                "to": receiver,
                "subject": subject,
                "message": message
            }
        )

        response.raise_for_status()
        result = response.json()

    if not result.get("success"):
            error_message = result.get("message", "Unknown error")
            raise Exception(f"Google Apps Script error: {error_message}")


@router.post("/send-reminders")
async def send_email_reminders(body: EmailReminderRequest):

    if not os.getenv("GOOGLE_SCRIPT_URL") or not os.getenv("GOOGLE_SCRIPT_SECRET"):
        raise HTTPException(
            status_code=500,
            detail="Google email service is not configured."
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
                "message": "Email could not be sent. Check Google Apps Script configuration."
            })

    return {
        "message": "Email sending completed",
        "results": results
    }
