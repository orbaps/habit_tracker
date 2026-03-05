import re
from collections import Counter


def summarize_text(text: str, max_sentences: int = 3) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    if not sentences:
        return ""

    words = re.findall(r"[a-zA-Z0-9]{3,}", text.lower())
    freq = Counter(words)

    ranked: list[tuple[int, str]] = []
    for sentence in sentences:
        score = sum(freq[w] for w in re.findall(r"[a-zA-Z0-9]{3,}", sentence.lower()))
        ranked.append((score, sentence))

    top = sorted(ranked, key=lambda x: x[0], reverse=True)[:max_sentences]
    top_sentences = {sentence for _, sentence in top}
    ordered = [s for s in sentences if s in top_sentences]
    return " ".join(ordered[:max_sentences])
