import json, re
# Sentence boundaries from ffmpeg silencedetect (speech spans), one per sentence.
spans = [(0.0,6.33),(6.82,11.69),(12.32,16.39),(16.82,19.35),(19.76,22.80),(23.30,26.27),(26.85,29.72),(30.26,32.90),(33.37,38.09),(38.62,41.11),(41.67,45.27),(45.69,50.14),(50.73,56.81),(57.50,59.86),(60.25,63.42),(63.93,66.23),(66.73,72.03),(72.50,73.27),(73.68,75.33),(75.76,77.95)]
sentences = [
 "The last emperor of the Western Roman Empire was a teenager, and he got a villa for his retirement.",
 "It is the year 476, in Ravenna, in what is now northern Italy.",
 "For five centuries, Rome has ruled the western Mediterranean.",
 "Its army is mostly Germanic soldiers.",
 "They were promised land in Italy, and they want it now.",
 "Their commander, Odoacer, marches on the city.",
 "The emperor's father, Orestes, says no.",
 "On the fourth of September, the city falls.",
 "The emperor, a teenager named Romulus Augustulus, gives up his crown.",
 "Luckily, Odoacer spares his life.",
 "Unluckily, Odoacer does not want the title of emperor.",
 "He sends the crown jewels to Constantinople, and he rules Italy as king.",
 "Think of it like a company where the last manager gets fired, and nobody notices the staff left years ago.",
 "An empire does not fall in one day.",
 "It falls when the people holding it up have already gone.",
 "There is no emperor in the West after that.",
 "The Eastern Roman Empire goes on in Constantinople for almost another thousand years.",
 "And Romulus?",
 "He gets his villa in Campania.",
 "Nobody knows for sure what else he got.",
]
assert len(spans) == len(sentences) == 20
words = []
for (a, b), sent in zip(spans, sentences):
    toks = sent.split()
    weights = [max(1, len(re.sub(r'[^A-Za-z]', '', t))) + (0.8 if re.search(r'[.,?!]$', t) else 0) for t in toks]
    total = sum(weights)
    t = a
    for tok, w in zip(toks, weights):
        d = (b - a) * w / total
        words.append({"word": tok, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
json.dump({"approximate": True, "method": "silence-based sentence spans + length-weighted words", "words": words}, open("words.json", "w"), indent=1)
print(len(words), "words; last end", words[-1]["end"])
