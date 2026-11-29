
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from database import expenses_col, events_col
from models import ExpenseCreate

router = APIRouter(prefix="/api/expenses", tags=["Expenses"])


# Get all expenses for an event
@router.get("/{event_id}")
async def get_expenses(event_id: str):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    expenses = await expenses_col.find(
        {"eventId": event_id},
        {"_id": 0}
    ).to_list(1000)

    return {
        "items": expenses,
        "allocated": event.get("expenseAllocation", {})
    }


# Add a new expense
@router.post("/{event_id}", status_code=201)
async def add_expense(event_id: str, body: ExpenseCreate):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    expense = body.model_dump()

    expense["id"] = uuid.uuid4().hex[:16]
    expense["eventId"] = event_id
    expense["date"] = datetime.now(timezone.utc).isoformat()

    await expenses_col.insert_one(expense)

    expense.pop("_id", None)

    return expense


# Delete an expense from a specific event
@router.delete("/{event_id}/{expense_id}")
async def delete_expense(event_id: str, expense_id: str):
    event = await events_col.find_one({"id": event_id})

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    result = await expenses_col.delete_one({
        "id": expense_id,
        "eventId": event_id
    })

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Expense not found"
        )

    return {
        "message": "Expense deleted successfully"
    }
