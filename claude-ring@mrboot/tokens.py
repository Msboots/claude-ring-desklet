#!/usr/bin/env python3
"""Сумма токенов Claude на этом компьютере с момента START_MS.

Читает из журналов ~/.claude/projects только счётчики usage. Виды токенов
приведены к входным по соотношению цен: выходной = 5, запись в кэш = 1.25
(5 минут) или 2 (1 час), чтение из кэша = 0.1. В таком виде сумма растёт
пропорционально проценту лимита, простая сумма этого не даёт.
"""
import json
import os
import sys
from datetime import datetime


def weight(usage):
    def n(source, key):
        return source.get(key) or 0
    written = n(usage, "cache_creation_input_tokens")
    hour = n(usage.get("cache_creation") or {}, "ephemeral_1h_input_tokens")
    return (n(usage, "input_tokens") + 5 * n(usage, "output_tokens")
            + 1.25 * (written - hour) + 2 * hour
            + 0.1 * n(usage, "cache_read_input_tokens"))


def collect(root, start):
    seen = {}
    for folder, _, names in os.walk(root):
        for name in names:
            path = os.path.join(folder, name)
            try:
                if not name.endswith(".jsonl") or os.path.getmtime(path) < start:
                    continue
                with open(path, encoding="utf-8", errors="ignore") as log:
                    for line in log:
                        if '"usage"' not in line:
                            continue
                        try:
                            row = json.loads(line)
                            if row.get("type") != "assistant":
                                continue
                            stamp = datetime.fromisoformat(row["timestamp"].replace("Z", "+00:00"))
                            if stamp.timestamp() < start:
                                continue
                            message = row["message"]
                            # один ответ записан несколькими строками, берём последнюю
                            seen[(message.get("id"), row.get("requestId"))] = weight(message["usage"])
                        except (ValueError, KeyError, TypeError, AttributeError):
                            continue
            except OSError:
                continue
    return round(sum(seen.values()))


if __name__ == "__main__":
    base = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    print(collect(os.path.join(base, "projects"), int(sys.argv[1]) / 1000))
