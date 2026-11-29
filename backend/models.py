"""
models.py — Pydantic request/response models for EventOrbit API
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any


# ---- Agent config ----

class AgentConfig(BaseModel):
    venue:  bool = True
    vendor: bool = True
    budget: bool = True
    comms:  bool = True
    tasks:  bool = True


# ---- Events ----

class EventCreate(BaseModel):
    name:        str
    type:        str
    date:        str
    time:        Optional[str] = "18:00"
    location:    str
    description: Optional[str] = ""
    guests:      int
    budget:      float
    priority:    str = "balanced"
    agents:      Optional[AgentConfig] = None
    createdAt:   Optional[str] = None


# ---- Guests ----

class GuestCreate(BaseModel):
    name:  str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    rsvp:  str = "pending"


class GuestRsvpUpdate(BaseModel):
    rsvp: str


# ---- Expenses ----

class ExpenseCreate(BaseModel):
    description: str
    category:    str
    amount:      float


# ---- AI: Plan ----

class AiPlanEvent(BaseModel):
    name:        str
    type:        str
    date:        str
    time:        Optional[str] = "18:00"
    location:    str
    description: Optional[str] = ""
    guests:      int
    budget:      float
    priority:    str = "balanced"
    agents:      Optional[AgentConfig] = None


class AiPlanRequest(BaseModel):
    eventId: str
    event:   AiPlanEvent


# ---- AI: Reminders ----

class ReminderRequest(BaseModel):
    eventName:     str
    eventDate:     str
    eventLocation: str
    pendingCount:  int


# ---- AI: Budget Analysis ----

class CategoryBudget(BaseModel):
    allocated: float
    spent:     float


class BudgetAnalysisRequest(BaseModel):
    eventName:   str
    eventType:   str
    totalBudget: float
    totalSpent:  float
    categories:  Dict[str, CategoryBudget]


# ---- AI: Analytics Report ----

class ReportRequest(BaseModel):
    eventName:       str
    eventType:       str
    eventDate:       str
    eventLocation:   str
    expectedGuests:  int
    registeredGuests: int
    confirmedGuests: int
    totalBudget:     float
    totalSpent:      float
    aiPlanGenerated: bool
