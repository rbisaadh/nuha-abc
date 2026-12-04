"""Cut each generated batch recording into one mp3 per clip.

Usage: python3 tools/split-audio.py <folder with the batch mp3s> [batch names...]
(no names = every batch)
The boundary windows below come from the word timings ElevenLabs returned
(end of one item -> start of the next). Within each window we cut at the
quietest moment, then trim silence from both ends of every clip.
"""
import json, subprocess, sys, os
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WINDOWS = {
 'sounds': [(.4,2.093),(2.4,3.587),(3.76,5.013),(5.28,6.467),(6.72,8.56),(9.04,9.269),(9.68,10.64),(11.04,11.989),(12.4,13.36),(13.76,14.72),(15.12,16),(16.72,17.68),(18.48,19.36),(20.16,21.12),(21.6,22.4),(22.72,23.52),(23.92,24.8),(25.6,26.32),(27.04,27.76),(28.08,28.96),(29.36,30.366),(30.96,31.886),(32.08,32.949),(33.44,34.16),(34.64,35.349)],
 'words': [(1.48,2.4),(3.547,4.4),(5.64,6.48),(7.72,8.4),(9.547,10.48),(11.56,12.4),(13.547,14.48),(15.48,16.24),(17.82,18.48),(19.9,20.48),(21.72,22.64),(24,24.72),(26,26.72),(28.08,28.56),(30.32,30.96),(32.16,32.64),(34.24,34.8),(36.16,36.64),(38.08,38.72),(39.84,40.64),(42.12,42.56),(44.04,44.72),(46.08,46.64),(48.2,48.72),(50.2,50.64)],
 'cvc': [(.48,1.44),(2,2.8),(3.52,4.24),(4.8,5.6),(6.16,6.88),(7.6,8.48),(9.024,9.84),(10.267,11.2),(11.627,12.56),(13.248,14),(14.587,15.44),(16.064,16.88),(17.307,18.24),(18.747,19.6),(20.04,20.96),(21.568,22.32),(22.76,23.76),(24.2,25.12),(25.627,26.56),(27.08,28.08),(28.507,29.36),(29.947,30.8),(31.307,32.32),(32.827,33.68),(34.12,35.12),(35.547,36.56),(36.827,37.68)],
 'r1_en': [(.48,2.6),(3.12,5.36),(5.84,7.92),(8.4,10.4),(10.96,13.12),(13.6,15.44),(16.16,18.08),(18.8,20.72),(21.28,23.28),(23.84,25.8),(26.4,28.6),(28.96,30.92),(31.52,33.6),(34,36.12),(36.56,38.56),(39.12,41.28),(41.76,43.96),(44.32,46.48),(46.96,49),(49.44,51.6),(52.08,54.12),(54.64,56.8),(57.36,59.44),(60,62.08),(62.56,64.64),(65.16,67.28)],
 'r1_bn': [(1.48,1.84),(2.24,3.04),(5.76,6.144),(8.84,9.2),(11.96,12.32),(15.96,16.32),(18.64,19.024),(20.84,21.248),(22.32,22.64),(24.36,24.72),(27,27.344),(31.48,31.824),(36.08,36.4),(40.76,41.104),(44.88,45.2),(47.56,47.904),(51.68,52.08)],
 'bn': [(3.36,3.744),(5.92,6.624),(8.72,9.36),(13.2,13.584),(15.52,16.16),(19.36,19.92),(21.76,22.126),(24.36,24.72),(25.88,26.24),(27.4,27.76),(29.92,30.24),(32.84,33.2),(35.68,36.24),(37.6,38.0),(41.52,41.824)],
}

def decode(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'])
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768

def rms_db(x, win=int(SR * .01)):
    n = len(x) // win
    frames = x[:n * win].reshape(n, win)
    return 20 * np.log10(np.sqrt((frames ** 2).mean(1)) + 1e-9), win

def quietest(db, win, a, b):
    lo, hi = int(max(0, a - .12) * SR / win), int((b + .12) * SR / win)
    seg = db[lo:hi]
    # smooth a little so we cut in the middle of a quiet stretch
    sm = np.convolve(seg, np.ones(5) / 5, mode='same')
    return (lo + int(np.argmin(sm))) * win

def trim(x, db_floor=-42, pad=.04):
    db, win = rms_db(x)
    loud = np.where(db > db_floor)[0]
    if not len(loud): return x
    s = max(0, loud[0] * win - int(pad * SR)); e = min(len(x), (loud[-1] + 1) * win + int(pad * SR))
    y = x[s:e].copy()
    f = int(.015 * SR)
    if len(y) > 2 * f:
        y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y

def encode(y, out):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '64k', out], input=pcm, check=True)

def load_ids():
    return json.loads(subprocess.check_output(['node', '-e', '''
import("./tools/voice-batches.mjs").then(m => console.log(JSON.stringify(
  Object.fromEntries(Object.entries(m.batches).map(([k, b]) => [k, b.items.map(i => i[0])])))))
'''], cwd=ROOT))

if __name__ == '__main__':
    ids = load_ids()
    src = sys.argv[1]
    report = []
    only = sys.argv[2:]
    for batch, wins in WINDOWS.items():
        if only and batch not in only: continue
        x = decode(os.path.join(src, f'{batch}.mp3'))
        db, win = rms_db(x)
        cuts = [0] + [quietest(db, win, a, b) for a, b in wins] + [len(x)]
        names = ids[batch]
        assert len(names) == len(cuts) - 1, (batch, len(names), len(cuts) - 1)
        for name, s, e in zip(names, cuts, cuts[1:]):
            y = trim(x[s:e])
            encode(y, os.path.join(ROOT, 'audio', name + '.mp3'))
            report.append(f'{name:16s} {len(y) / SR:5.2f}s')
    print('\n'.join(report))
