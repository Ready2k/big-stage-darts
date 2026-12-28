"""Just enough of FastAPI for server.py and party.py to list their routes. phone_game.py calls them."""


class HTTPException(Exception):
    def __init__(self, status_code, detail=None):
        super().__init__(detail)
        self.status_code, self.detail = status_code, detail


class WebSocketDisconnect(Exception):
    pass


class Depends:
    def __init__(self, fn):
        self.fn = fn


class Request:
    pass


class WebSocket:
    pass


class FastAPI:
    def __init__(self, **_options):
        self.routes = {}        # (method, path) → (function, dependencies)

    def _route(self, method, path, dependencies=()):
        def keep(fn):
            self.routes[method, path] = (fn, dependencies)
            return fn
        return keep

    def get(self, path, **options):
        return self._route("GET", path, **options)

    def post(self, path, **options):
        return self._route("POST", path, **options)

    def websocket(self, _path):
        return lambda fn: fn

    def add_middleware(self, *_args, **_options):
        pass

    def mount(self, *_args, **_options):
        pass
