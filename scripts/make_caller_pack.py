"""Record the caller's fixed lines: every score, every finish, the walk-ons and
celebrations, and the commentator's lines without a name in them.

Making a line takes the browser a few seconds, which is too slow for a score, so
these ship with the app as frontend/public/voices/<voice>.bin (one small mp3
after another) and <voice>.json (which bytes hold which line). Run it again after changing the wording
in scoreSpeech.js, showSpeech.js, gameSpeech.js, turnSpeech.js, commentary.js or
gameRules.js, a name in appSpeech.js, or a speed in voices.js: only
new lines are recorded, the others are kept (add --all to record every one
again). A line that isn't in a pack still works; it is just made on the spot.

The iPhone and iPad app can't make a line at all, so what it needs besides, the
names in first_names.txt among them, goes in ios/voices/<voice>.app.{bin,json}.

Needs ffmpeg, node, `npm install` done in frontend/, and
    pip install kokoro-onnx soundfile
plus the free model (310 MB), given as the first argument:
    https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx

    python3 scripts/make_caller_pack.py kokoro-v1.0.onnx bm_george bf_emma
"""

import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import espeakng_loader
import numpy as np
import onnxruntime
import phonemizer
from kokoro_onnx.config import DEFAULT_VOCAB
from phonemizer.backend.espeak.wrapper import EspeakWrapper

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
OUT = FRONTEND / "public" / "voices"
APP = ROOT / "ios" / "voices"
RATE = 24000
sys.path.insert(0, str(ROOT / "src"))
import checkout  # noqa: E402

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())


def lines():
    """Two lists of [{text, speed}] as the app will ask for them: for everybody,
    and what only the iPhone and iPad app needs."""
    routes = {tuple(r) for double_out in (True, False) for score in range(1, 181) for darts in (1, 2, 3)
              if (r := checkout.suggest(score, darts, double_out))}
    script = """
        import { appLines, nameParts, setLines } from './src/cinematic/appSpeech.js'
        import { callerLines } from './src/cinematic/scoreSpeech.js'
        import { showLines } from './src/cinematic/showSpeech.js'
        import { commentatorLines } from './src/cinematic/commentary.js'
        import { partsOf } from './src/cinematic/ssml.js'
        const [routes, names] = JSON.parse(process.argv[1])
        const all = [...callerLines(routes), ...showLines(), ...commentatorLines()].flatMap((l) => partsOf(l.text, l))
        console.log(JSON.stringify([[...all, ...setLines()], [...appLines(), ...nameParts(names)]]))"""
    names = (ROOT / "scripts" / "first_names.txt").read_text("utf-8").split()
    out = subprocess.run(["node", "--input-type=module", "-e", script, json.dumps([sorted(routes), names])],
                         cwd=FRONTEND, check=True, capture_output=True, text=True).stdout
    everybody, app = json.loads(out)
    said = {x["text"] for x in everybody}
    return ([*{(x["text"], x["speed"]): x for x in everybody}.values()],
            [*{(x["text"], x["speed"]): x for x in app if x["text"] not in said}.values()])


# Names the rules for reading English get wrong, spelled the way they sound.
SOUNDS = {"niamh": "neeve", "sian": "sharn", "gerwyn": "gurwin", "evie": "eevee", "viv": "vivv", "jacqueline": "jackaleen",
          "johan": "yohan", "leah": "leea", "keira": "keera", "rene": "renay"}


def phonemes(text, lang):
    text = re.sub(r"\w+", lambda m: SOUNDS.get(m[0], m[0]), text)
    parts = re.split(r"([;:,.!?—…]+\s*)", text)
    said = "".join(p if i % 2 or not p.strip() else
                   phonemizer.phonemize(p, lang, with_stress=True).strip() for i, p in enumerate(parts))
    return said.replace("r", "ɹ").replace("ʲ", "j").replace("x", "k").strip()


def trim(pcm):
    """Drop the silence around a clip, keeping a breath of it."""
    loud = np.flatnonzero(np.abs(pcm) > 0.01)
    return pcm[max(0, loud[0] - 480):loud[-1] + 1200] if len(loud) else pcm


def mp3(pcm):
    return subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                           "-b:a", "40k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"],
                          input=pcm.tobytes(), check=True, capture_output=True).stdout


def recorded(file):
    """The clips already made: {"speed|text": mp3}."""
    if not Path(f"{file}.json").exists():
        return {}
    data = Path(f"{file}.bin").read_bytes()
    index = json.loads(Path(f"{file}.json").read_text("utf-8"))
    return {key: data[at:at + size] for key, (at, size) in index.items()}


def record(model, voice, lines, file, everything=False):
    style = np.fromfile(FRONTEND / f"node_modules/kokoro-js/voices/{voice}.bin", np.float32).reshape(-1, 1, 256)
    lang = "en-gb" if voice[0] == "b" else "en-us"
    wanted = {f"{x['speed']}|{x['text']}": x for x in lines}
    kept = {} if everything else {k: v for k, v in recorded(file).items() if k in wanted}
    todo = [(k, x["speed"], phonemes(x["text"], lang)) for k, x in wanted.items() if k not in kept]
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 1
    session = onnxruntime.InferenceSession(model, options)

    def make(item):
        _, speed, said = item
        ids = [DEFAULT_VOCAB[c] for c in said if c in DEFAULT_VOCAB]
        return trim(session.run(None, {"tokens": [[0, *ids, 0]], "style": style[len(ids)],
                                       "speed": np.array([speed], np.float32)})[0].ravel())

    with ThreadPoolExecutor(os.cpu_count()) as pool:
        for n, ((key, *_), clip) in enumerate(zip(todo, pool.map(lambda x: mp3(make(x)), todo))):
            kept[key] = clip
            if n % 100 == 0:
                print(f"{voice}: {n} of {len(todo)}", flush=True)
    index, clips, at = {}, [], 0
    for key in wanted:
        index[key] = [at, len(kept[key])]
        clips.append(kept[key])
        at += len(kept[key])
    file.parent.mkdir(parents=True, exist_ok=True)
    Path(f"{file}.bin").write_bytes(b"".join(clips))
    Path(f"{file}.json").write_text(json.dumps(index, separators=(",", ":")), "utf-8")
    print(f"{file.name}: {len(todo)} new of {len(index)} lines, {at / 1e6:.1f} MB")


if __name__ == "__main__":
    model_path, *names = [a for a in sys.argv[1:] if a != "--all"]
    everybody, app = lines()
    for name in names:
        record(model_path, name, everybody, OUT / name, everything="--all" in sys.argv)
        record(model_path, name, app, APP / f"{name}.app", everything="--all" in sys.argv)
