#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_MODE="dev"
[[ "${DARTS_FRONTEND_MODE:-}" == "production" ]] && FRONTEND_MODE="production"
DEMO="${DARTS_DEMO:-0}"
COMPARE="${DARTS_COMPARE:-0}"
for arg in "$@"; do
    case "$arg" in
        --production) FRONTEND_MODE="production" ;;
        --demo) DEMO=1 ;;     # arcade mode: throw on the screen, no board needed
        --compare) COMPARE=1 ;;  # our cameras next to Autodarts, see src/compare.py
        *) echo "Unknown option: $arg. Use --demo, --compare or --production."; exit 1 ;;
    esac
done

echo "Checking for old processes..."
"$SCRIPT_DIR/stop.sh"

if [[ "$DEMO" == "1" ]]; then
    echo "Demo Mode: no cameras needed."
elif echo "Checking darts cameras..." && ! "$SCRIPT_DIR/scripts/check_cameras.sh"; then
    echo ""
    echo "⚠️  Camera check failed — not all 3 darts cameras are connected."
    if [ -t 0 ]; then
        echo "Demo Mode is the arcade game: you throw with the mouse or on a phone."
        read -r -p "Start in Demo Mode? [y = yes, b = play on the real board anyway, N = stop] " ans
        case "$ans" in
            [Yy]) DEMO=1; echo "Starting in Demo Mode..." ;;
            [Bb]) echo "Starting for the real board..." ;;
            *) echo "Aborting startup."; exit 1 ;;
        esac
    else
        echo "Non-interactive shell: continuing for the real board. Use --demo for Demo Mode."
    fi
fi
export DARTS_DEMO="$DEMO"
export DARTS_COMPARE="$COMPARE"

# An update can bring new packages.
if [[ "$SCRIPT_DIR/frontend/package-lock.json" -nt "$SCRIPT_DIR/frontend/node_modules/.package-lock.json" ]]; then
    echo "Installing Frontend packages..."
    (cd "$SCRIPT_DIR/frontend" && npm install)
    touch "$SCRIPT_DIR/frontend/node_modules/.package-lock.json"
fi

echo "Building the phone pages..."
(cd "$SCRIPT_DIR/frontend" && npm run build:phone -- --logLevel error) \
    || echo "⚠️  Could not build the phone pages. Everything else still works."

if [[ "$FRONTEND_MODE" == "production" ]]; then
    echo "Building optimized Frontend..."
    (cd "$SCRIPT_DIR/frontend" && npm run build)
fi

echo "Starting Backend (FastAPI)..."
cd "$SCRIPT_DIR"
python3 src/server.py &
BACKEND_PID=$!

echo "Starting Frontend ($FRONTEND_MODE)..."
cd "$SCRIPT_DIR/frontend"
if [[ "$FRONTEND_MODE" == "production" ]]; then
    npm run preview -- --port 5173 --strictPort &
else
    npm run dev &
fi
FRONTEND_PID=$!

echo ""
echo "==========================================================="
if [[ "$DEMO" == "1" ]]; then
    echo "Big Stage Darts is running in Demo Mode (arcade)!"
    echo "Results are kept in the arcade folder, apart from your real ones."
else
    echo "Big Stage Darts is running!"
fi
echo "Backend:  http://localhost:8000"
echo "Frontend: http://localhost:5173 (Open this in your browser)"
echo "Phones:   choose \"Play with phones\" on that page. If macOS asks whether"
echo "          Python may accept incoming connections, choose Allow."
echo "Press Ctrl+C to stop both."
echo "==========================================================="

cleanup() {
    echo "Stopping services..."
    "$SCRIPT_DIR/stop.sh"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Poll until either process exits (e.g. the in-app "Exit & stop server" button
# kills the backend), then tear down both so the frontend doesn't linger.
# (bash 3.2 on macOS has no `wait -n`, so poll with kill -0.)
while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
    sleep 1
done
cleanup
