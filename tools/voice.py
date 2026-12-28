"""Records the agent's lines. python3 tools/voice.py <kokoro folder> [voice]   Needs kokoro-onnx, soundfile, ffmpeg and node."""
import sys, json, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); d = sys.argv[1]; v = sys.argv[2] if len(sys.argv) > 2 else 'am_michael'
lines = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require("./lines.js").lines)'], cwd=root)); k = Kokoro(d + '/kokoro-v1.0.onnx', d + '/voices-v1.0.bin'); out = os.path.join(root, 'voice'); tmp = tempfile.mkdtemp()
for f in os.listdir(out): os.remove(os.path.join(out, f))
def save(i, a, sr):
    w = f'{tmp}/{i}.wav'; sf.write(w, np.concatenate([a, np.zeros(int(sr * .12), dtype=a.dtype)]), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7', '-ar', '24000', '-ac', '1', '-b:a', '48k', f'{out}/{i}.mp3'], check=True)
for i, t in lines.items(): save(i, *k.create(t, voice=v, speed=1.04, lang='en-us'))
print(len(lines), 'lines', sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out)) // 1024, 'KB')
