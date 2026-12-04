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
 'r2_bn': [(.76,1.04),(2.0,2.06),(2.32,2.88),(7.44,7.5),(10.64,10.76),(12.8,12.92),(14.56,14.64),(16.4,16.46),(19.52,19.58),(21.28,21.813),(22.56,22.64),(23.76,24.267),(25.04,25.52)],
 'r3_dua_ar': [(.88,1.467),(2.96,3.253),(4.8,5.387),(6.88,7.28),(8.88,9.253),(10.72,11.24),(12.4,12.773),(13.92,14.28),(16.24,16.64),(17.92,18.133),(19.52,19.893),(21.6,21.893),(22.8,23.16),(24.56,24.92),(26.4,26.773),(28.64,29.067)],
 'r3_ar_names': [(.48,.68),(1.36,1.68),(2.16,2.48),(2.96,3.28),(3.84,4.16),(4.72,4.96),(5.68,5.76),(6.48,6.56),(7.28,7.36),(8.08,8.16),(8.88,8.96),(9.68,9.76),(10.48,10.56),(11.28,11.36),(12.08,12.16),(12.8,12.88),(13.52,13.6),(14.32,14.4),(15.12,15.2),(15.84,15.92),(16.56,16.64),(17.44,17.68),(18.24,18.28),(18.96,19.04),(19.68,19.76),(20.48,20.56),(21.2,21.28)],
 'r3_bn': [(2.92,3.253),(3.96,4.32),(7.333,7.653),(11.76,11.84),(14.0,14.06),(16.16,16.24),(17.52,17.58),(18.88,18.94)],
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

def auto_cuts(x, n_items, floor=-38):
    """Cut points at the n_items-1 longest silences (for batches with short separators)."""
    db, win = rms_db(x)
    sm = np.convolve(db, np.ones(3) / 3, mode='same')
    quiet = sm < floor
    runs, start = [], None
    for i, q in enumerate(quiet):
        if q and start is None: start = i
        if (not q or i == len(quiet) - 1) and start is not None:
            end = i if not q else i + 1
            if start > 0 and end < len(quiet): runs.append((end - start, start, end))  # inner silences only
            start = None
    runs.sort(reverse=True)
    pick = sorted(runs[:n_items - 1], key=lambda r: r[1])
    if len(pick) < n_items - 1: raise SystemExit(f'only {len(pick)} gaps for {n_items} items')
    shortest = min(r[0] for r in pick) * win / SR
    return [0] + [((a + b) // 2) * win for _, a, b in pick] + [len(x)], shortest

def speech_runs(x, floor=-40, min_gap=.09):
    """(start, end) sample ranges of speech, split at silences of at least min_gap s."""
    db, win = rms_db(x)
    loud = np.convolve(db, np.ones(3) / 3, mode='same') > floor
    runs, i, n = [], 0, len(loud)
    while i < n:
        if not loud[i]: i += 1; continue
        j = i
        while j < n:
            if loud[j]: j += 1; continue
            k = j
            while k < n and not loud[k]: k += 1
            if (k - j) * win / SR >= min_gap or k == n: break
            j = k
        runs.append((i * win, j * win)); i = j
    return [r for r in runs if (r[1] - r[0]) / SR > .05]

def align_cuts(x, texts):
    """Group speech pieces into len(texts) items so each group's length best fits
    its text length (dynamic programming). Returns cut points (samples)."""
    runs = speech_runs(x)
    weight = [len(t.replace(' ', '')) + 3 * len(t.split()) for t in texts]
    total = sum(r[1] - r[0] for r in runs)
    exp = [w / sum(weight) * total for w in weight]
    R, T = len(runs), len(texts)
    if R < T: raise SystemExit(f'only {R} speech pieces for {T} items')
    INF = float('inf')
    cost = [[INF] * (R + 1) for _ in range(T + 1)]; back = [[0] * (R + 1) for _ in range(T + 1)]
    cost[0][0] = 0
    for t in range(1, T + 1):
        for r in range(t, R - (T - t) + 1):
            for k in range(t - 1, r):
                if cost[t - 1][k] == INF: continue
                dur = runs[r - 1][1] - runs[k][0]
                # also prefer cutting at long gaps
                gap = (runs[k][0] - runs[k - 1][1]) / SR if k > 0 else 1
                c = cost[t - 1][k] + ((dur - exp[t - 1]) / exp[t - 1]) ** 2 - 0.6 * min(gap, .6)
                if c < cost[t][r]: cost[t][r] = c; back[t][r] = k
    bounds, r = [], R
    for t in range(T, 0, -1):
        k = back[t][r]; bounds.append((k, r)); r = k
    bounds.reverse()
    cuts = [0]
    for (k, r), (k2, _) in zip(bounds, bounds[1:]):
        cuts.append((runs[r - 1][1] + runs[k2][0]) // 2)
    cuts.append(len(x))
    return cuts

if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[2] == '--align':
    # python3 tools/split-audio.py <folder> --align batch ...   (texts from voice-batches.mjs)
    texts = json.loads(subprocess.check_output(['node', '-e', '''
import("./tools/voice-batches.mjs").then(m => console.log(JSON.stringify(
  Object.fromEntries(Object.entries(m.batches).map(([k, b]) => [k, b.items.map(i => i[1])])))))
'''], cwd=ROOT))
    ids = load_ids()
    for batch in sys.argv[3:]:
        x = decode(os.path.join(sys.argv[1], f'{batch}.mp3'))
        cuts = align_cuts(x, texts[batch])
        print(f'== {batch}')
        for name, txt, a, b in zip(ids[batch], texts[batch], cuts, cuts[1:]):
            y = trim(x[a:b])
            encode(y, os.path.join(ROOT, 'audio', name + '.mp3'))
            print(f'{name:16s} {len(y) / SR:5.2f}s  {txt}')
    sys.exit(0)

if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[2] == '--auto':
    # python3 tools/split-audio.py <folder> --auto batch1 batch2 ...
    ids = load_ids()
    for batch in sys.argv[3:]:
        x = decode(os.path.join(sys.argv[1], f'{batch}.mp3'))
        names = ids[batch]
        cuts, shortest = auto_cuts(x, len(names))
        print(f'== {batch}: {len(names)} clips, shortest gap {shortest:.2f}s')
        for name, a, b in zip(names, cuts, cuts[1:]):
            y = trim(x[a:b])
            encode(y, os.path.join(ROOT, 'audio', name + '.mp3'))
            print(f'{name:18s} {len(y) / SR:5.2f}s')
    sys.exit(0)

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
