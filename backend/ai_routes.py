
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from database import events_col, ai_plans_col
from models import (
    AiPlanRequest,
    ReminderRequest,
    BudgetAnalysisRequest,
    ReportRequest
)
from agents import AGENTS
from groq_service import call_groq, stream_groq


router = APIRouter(prefix="/api/ai", tags=["AI"])
@router.get("/plan-status/{event_id}")
async def get_plan_status(event_id: str):
    plan = await ai_plans_col.find_one(
        {"eventId": event_id},
        {"_id": 0, "eventId": 1}
    )

    return {
        "generated": plan is not None
    }

logger = logging.getLogger(__name__)


def send_sse(data):
    return f"data: {json.dumps(data, default=str, ensure_ascii=False)}\n\n"


# Build a coordinated prompt for each agent
def build_agent_prompt(agent, event, results):

    return f"""
Event Details:
{event.model_dump_json()}

Previous Agent Results:
{json.dumps(results, ensure_ascii=False)}

Your Agent ID:
{agent["id"]}

Your Task:
{agent["prompt"]}

Coordination Rules:
1. Use relevant results from previous agents.
2. The Budget Optimizer should consider Venue Scout recommendations.
3. Calculate expenses using the actual event budget.
4. The Vendor Negotiator should consider the budget allocations.
5. Guest Communication and Task Coordinator should use consistent event details.
6. Never invent confirmed prices, availability or bookings.
7. Clearly label estimated prices.
8. Never treat a recommendation as an approved booking.
9. Return a clear and useful response.
"""


# Generate a complete event plan using multiple agents
@router.post("/plan")
async def generate_plan(body: AiPlanRequest):

    event_exists = await events_col.find_one(
        {"id": body.eventId}
    )

    if not event_exists:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    async def generate():

        results = {}
        failed = []

        for agent in AGENTS:

            agent_id = agent["id"]

            # Check whether this agent is enabled
            if body.event.agents:
                enabled = getattr(
                    body.event.agents,
                    agent_id,
                    True
                )

                if not enabled:
                    yield send_sse({
                        "type": "agent_skip",
                        "agentId": agent_id
                    })
                    continue

            yield send_sse({
                "type": "agent_start",
                "agentId": agent_id,
                "label": agent["name"]
            })

            prompt = build_agent_prompt(
                agent,
                body.event,
                results
            )

            output = ""

            token_limit = 800 if agent_id == "tasks" else 600

            try:
                async for chunk in stream_groq(
                    agent["prompt"],
                    prompt,
                    token_limit
                ):

                    output += chunk

                    yield send_sse({
                        "type": "chunk",
                        "agentId": agent_id,
                        "chunk": chunk
                    })

                output = output.strip()

                if not output:
                    raise ValueError("Agent returned an empty response")

                # Share this result with the next agent
                results[agent_id] = output

                logger.info(
                    "Agent %s completed. Output length: %s",
                    agent_id,
                    len(output)
                )

                yield send_sse({
                    "type": "agent_done",
                    "agentId": agent_id
                })

            except Exception:
                logger.exception(
                    "Agent failed: %s",
                    agent_id
                )

                failed.append(agent_id)

                yield send_sse({
                    "type": "agent_error",
                    "agentId": agent_id,
                    "error": "Agent failed. Check backend logs."
                })

        # Prepare the final plan
        plan = {
            "eventId": body.eventId,
            **results,
            "status": "partial" if failed else "completed",
            "failedAgents": failed,
            "generatedAt": datetime.now(
                timezone.utc
            ).isoformat()
        }

        # Save the generated plan in MongoDB
        try:
            await ai_plans_col.update_one(
                {"eventId": body.eventId},
                {"$set": plan},
                upsert=True
            )

        except Exception:
            logger.exception("Could not save AI plan")

            yield send_sse({
                "type": "save_error",
                "message": "AI plan generated but could not be saved."
            })

        yield send_sse({
            "type": "complete",
            "plan": plan
        })

        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )


# Generate guest reminders
@router.post("/reminders")
async def reminders(body: ReminderRequest):

    try:
        result = await call_groq(
            "You are an event communication assistant.",
            body.model_dump_json(),
            800
        )

        return {
            "reminders": result
        }

    except Exception:
        logger.exception("Reminder generation failed")

        raise HTTPException(
            status_code=502,
            detail="Reminder generation failed"
        )


# Analyze the event budget
@router.post("/budget-analysis")
async def budget_analysis(body: BudgetAnalysisRequest):

    try:
        result = await call_groq(
            "You are an event budget analyst.",
            body.model_dump_json(),
            1000
        )

        return {
            "analysis": result
        }

    except Exception:
        logger.exception("Budget analysis failed")

        raise HTTPException(
            status_code=502,
            detail="Budget analysis failed"
        )


# Generate an event report
@router.post("/report")
async def report(body: ReportRequest):

    async def generate():

        try:
            async for chunk in stream_groq(
                
"""You are EventOrbit's professional event analytics assistant.

Generate a detailed, structured event performance report using only the supplied data.

Use these sections:

1. Executive Summary
   - Overall event performance
   - Key observations

2. Attendance and RSVP Analysis
   - Expected guests
   - Registered guests
   - Confirmed guests
   - Attendance and confirmation insights

3. Budget Performance
   - Total budget
   - Actual spending
   - Remaining budget
   - Budget utilization percentage

4. Event Efficiency
   - Evaluate performance using the available data.
   - Clearly explain any limitations.

5. Potential Risks
   - Identify possible attendance or budget risks.
   - Do not invent missing information.

6. Actionable Recommendations
   - Provide 4-5 practical recommendations.

Rules:
- Use clear headings and bullet points.
- Include calculations where possible.
- Never invent data or claim that an event has occurred if its date is in the future.
- If information is unavailable, explicitly mention it.
- Keep the tone professional and concise.
""",
body.model_dump_json(),
1800

            ):

                yield send_sse({
                    "chunk": chunk
                })

            yield "data: [DONE]\n\n"

        except Exception:
            logger.exception("Report generation failed")

            yield send_sse({
                "type": "error",
                "message": "Report generation failed"
            })

            yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )
