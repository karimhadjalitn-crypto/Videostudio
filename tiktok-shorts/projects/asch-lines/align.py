# Word timings for the voiceover without a speech-to-text call.
# Sentence boundaries are chosen among the measured pauses (ffmpeg silencedetect) by a DP
# that makes the speaking rate (seconds per character) as even as possible across sentences.
# Words inside a sentence share its span in proportion to their length.
import json, math, re, subprocess, sys
from pathlib import Path

AUDIO = Path('/home/user/Videostudio/tiktok-shorts/projects/asch-lines/voice/voice.mp3')
OUT = Path('/home/user/Videostudio/tiktok-shorts/src/asch/words.json')

SENTENCES = [
 "Seven people look at three lines on a card.",
 "One of them matches the line on the left.",
 "The answer is obvious.",
 "Then the first person says B.",
 "The second says B.",
 "Every single person says B.",
 "And now it's your turn.",
 "In 1951, the psychologist Solomon Asch ran this test.",
 "Seven of the people in the room were planted by the experimenter.",
 "Only one was a real participant.",
 "The planted ones had been told to give the same wrong answer on purpose.",
 "In the first rounds, everyone answered correctly.",
 "Then the group started agreeing on the wrong line.",
 "The real participant looked at the card.",
 "Looked at the group.",
 "Looked back.",
 "Doubt crept in.",
 "About three in four participants gave at least one wrong answer to match the group.",
 "Across all the critical rounds, about a third of all answers followed the wrong majority.",
 "Some later admitted they knew the right answer, but didn't want to stand out.",
 "So the next time a room is sure about something, look at the line yourself.",
 "And be the one who says what you actually see.",
]

def duration():
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(AUDIO)],
                         capture_output=True, text=True, check=True).stdout
    return float(out)

def silences():
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(AUDIO), '-af', 'silencedetect=noise=-30dB:d=0.18',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    starts = [float(m) for m in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(m) for m in re.findall(r'silence_end: ([\d.]+)', err)]
    assert len(starts) == len(ends)
    return list(zip(starts, ends))

def main():
    D = duration()
    sil = silences()
    n_s = len(SENTENCES)
    chars = [len(s) + 1 for s in SENTENCES]  # +1 for the space after each sentence
    # the audio has n_s - 1 internal boundaries (one pause each)
    k_b = n_s - 1
    total_speech = D - sum(e - s for s, e in sil)
    mu = math.log(total_speech / sum(chars))

    # DP: choose k_b silences (in order) as boundaries, cost = squared log-rate deviation per sentence
    INF = float('inf')
    m = len(sil)
    mids = [(s + e) / 2 for s, e in sil]
    def seg_cost(a_time, b_time, c):
        dur = max(0.2, b_time - a_time)
        return (math.log(dur / c) - mu) ** 2
    # dp[k][j]: best cost for first k sentences where boundary k sits at silence j (k = 1..k_b)
    dp = [[INF] * m for _ in range(k_b + 1)]
    back = [[-1] * m for _ in range(k_b + 1)]
    for j in range(m):
        # sentence 0 spans 0 .. silence j start
        dp[1][j] = seg_cost(0.0, sil[j][0], chars[0])
    for k in range(2, k_b + 1):
        for j in range(m):
            for i in range(j):
                if dp[k - 1][i] == INF:
                    continue
                c = dp[k - 1][i] + seg_cost(sil[i][1], sil[j][0], chars[k - 1])
                if c < dp[k][j]:
                    dp[k][j] = c
                    back[k][j] = i
    best_j, best = -1, INF
    for j in range(m):
        if dp[k_b][j] == INF:
            continue
        c = dp[k_b][j] + seg_cost(sil[j][1], D, chars[-1])
        if c < best:
            best, best_j = c, j
    picks = [best_j]
    for k in range(k_b, 1, -1):
        picks.append(back[k][picks[-1]])
    picks.reverse()  # silences used as boundaries 1..k_b

    # spans per sentence
    spans = []
    t0 = 0.05
    for idx in range(k_b):
        j = picks[idx]
        spans.append((t0, sil[j][0] - 0.02))
        t0 = sil[j][1] + 0.02
    spans.append((t0, D - 0.15))

    words = []
    sentence_ends = []
    for si, (sent, (a, b)) in enumerate(zip(SENTENCES, spans)):
        ws = sent.split(' ')
        weights = [len(w) + 0.6 for w in ws]
        tot = sum(weights)
        cur = a
        for w, wt in zip(ws, weights):
            dur = (b - a) * wt / tot
            words.append({'w': w, 's': round(cur, 3), 'e': round(cur + dur, 3), 'sent': si})
            cur += dur
        sentence_ends.append(round(b, 3))
    OUT.write_text(json.dumps({'duration': round(D, 3), 'words': words, 'sentenceEnds': sentence_ends,
                               'pauses': [[round(s, 3), round(e, 3)] for s, e in sil]}, indent=1))
    print('duration', D, 'words', len(words), 'boundaries (pause start s)', [round(sil[j][0], 2) for j in picks])
    print('cost', round(best, 3))

if __name__ == '__main__':
    main()
