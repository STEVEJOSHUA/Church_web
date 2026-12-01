import asyncio

from mangum import Mangum

from main import app

_mangum = Mangum(app, lifespan="off")


def handler(event, context):
    try:
        loop = asyncio.get_event_loop()
        if loop.is_closed():
            raise RuntimeError("closed")
    except RuntimeError:
        asyncio.set_event_loop(asyncio.new_event_loop())
    return _mangum(event, context)
