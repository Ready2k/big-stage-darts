async def run_in_threadpool(fn, *args):
    return fn(*args)            # there are no threads on a phone
