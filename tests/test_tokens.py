# Запуск из корня репозитория: python3 tests/test_tokens.py
import json, os, sys, tempfile, unittest
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "claude-ring@mrboot"))
import tokens


def row(id, time, **usage):
    return json.dumps({"type": "assistant", "timestamp": time, "requestId": id,
                       "message": {"id": id, "usage": usage}})


class TokensTest(unittest.TestCase):
    def test_weight(self):
        self.assertEqual(tokens.weight({"input_tokens": 10, "output_tokens": 2, "cache_read_input_tokens": 100,
            "cache_creation_input_tokens": 8, "cache_creation": {"ephemeral_1h_input_tokens": 4}}), 43)

    def test_collect(self):
        with tempfile.TemporaryDirectory() as root:
            os.mkdir(os.path.join(root, "a"))
            with open(os.path.join(root, "a", "x.jsonl"), "w") as f:
                f.write("\n".join([
                    row("old", "2026-12-13T10:00:00Z", input_tokens=1000),
                    row("dup", "2026-12-13T12:00:00Z", input_tokens=1),
                    row("dup", "2026-12-13T12:00:01Z", input_tokens=7),
                    '{"usage" broken', row("new", "2026-12-13T12:30:00.5Z", input_tokens=3)]))
            self.assertEqual(tokens.collect(root, 1797159600), 10)  # 2026-12-13T11:00Z


unittest.main()
