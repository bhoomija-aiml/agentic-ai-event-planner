import asyncio
from database import events_col

async def test():
    events = await events_col.find(
        {},
        {"_id": 0}
    ).to_list(1000)

    print(events)

asyncio.run(test())