
import os
import asyncio
import smtplib
import logging

from email.message import EmailMessage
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


def send_one_email(receiver, subject, body):
    sender = os.getenv("SMTP_EMAIL")
    password = os.getenv("SMTP_APP_PASSWORD")

    email = EmailMessage()
    email["From"] = sender
    email["To"] = receiver
    email["Subject"] = subject
    email.set_content(body)

    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
        server.login(sender, password)
        server.send_message(email)


@router.post("/send-reminders")
async def send_email_reminders(body: EmailReminderRequest):

    sender = os.getenv("SMTP_EMAIL")
    password = os.getenv("SMTP_APP_PASSWORD")

    if not sender or not password:
        raise HTTPException(
            status_code=500,
            detail="Gmail SMTP credentials are not configured."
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
            await asyncio.to_thread(
                send_one_email,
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
                "message": "Email could not be sent"
            })

    return {
        "message": "Email sending completed",
        "results": results
    }
