"""Source-watch tests; fetches are faked and fixtures are synthetic."""
import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

import watch_sources

NOW = datetime(2026, 12, 31, 5, 0, tzinfo=timezone.utc)
SOURCE = {
    'id': 'test-rules',
    'url': 'https://new.kenyalaw.org/akn/ke/act/ln/test-only/eng@2024-01-01',
    'permission_reference': 'TEST-REF-1',
    'approved_sha256': 'a' * 64,
    'format': 'akn',
    'enabled': True,
}


def fake_fetch(sha: str, calls: list):
    def fetch(url: str, output: Path, permission_reference: str) -> dict:
        calls.append(url)
        output.write_bytes(b'synthetic')
        return {'sha256': sha}
    return fetch


def failing_fetch(url: str, output: Path, permission_reference: str) -> dict:
    raise ValueError('HTML/challenge response')


class WatchSourcesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())

    def test_disabled_source_is_never_fetched(self):
        calls = []
        report = watch_sources.check_sources({'sources': [{**SOURCE, 'enabled': False}]}, self.tmp, fake_fetch('a' * 64, calls), NOW)
        self.assertEqual(calls, [])
        self.assertEqual(report['sources'][0]['status'], 'disabled')
        self.assertIsNone(report['checked_at'])
        self.assertEqual(watch_sources.exit_code(report), 0)

    def test_unchanged_source_records_check_date(self):
        report = watch_sources.check_sources({'sources': [SOURCE]}, self.tmp, fake_fetch('a' * 64, []), NOW)
        self.assertEqual(report['sources'][0]['status'], 'unchanged')
        self.assertEqual(report['checked_at'], '2026-12-31T05:00:00Z')
        self.assertEqual(watch_sources.exit_code(report), 0)

    def test_changed_source_is_kept_for_review(self):
        report = watch_sources.check_sources({'sources': [SOURCE]}, self.tmp, fake_fetch('b' * 64, []), NOW)
        self.assertEqual(report['sources'][0]['status'], 'changed')
        self.assertEqual(report['sources'][0]['sha256'], 'b' * 64)
        self.assertIsNone(report['checked_at'])
        self.assertTrue((self.tmp / 'test-rules.xml').exists())
        self.assertEqual(watch_sources.exit_code(report), 3)

    def test_fetch_error_is_reported(self):
        report = watch_sources.check_sources({'sources': [SOURCE]}, self.tmp, failing_fetch, NOW)
        self.assertEqual(report['sources'][0]['status'], 'error')
        self.assertIn('challenge', report['sources'][0]['error'])
        self.assertIsNone(report['checked_at'])
        self.assertEqual(watch_sources.exit_code(report), 1)

    def test_no_enabled_sources_keeps_previous_check_date(self):
        out = self.tmp / 'source-check.json'
        out.write_text('{"checked_at": "2026-12-01T00:00:00Z"}\n')
        report = watch_sources.check_sources({'sources': []}, self.tmp, fake_fetch('a' * 64, []), NOW)
        watch_sources.write_source_check(report, out)
        self.assertEqual(json.loads(out.read_text())['checked_at'], '2026-12-01T00:00:00Z')
        self.assertEqual(watch_sources.exit_code(report), 0)

    def test_unchanged_check_updates_source_check_file(self):
        out = self.tmp / 'source-check.json'
        report = watch_sources.check_sources({'sources': [SOURCE]}, self.tmp, fake_fetch('a' * 64, []), NOW)
        watch_sources.write_source_check(report, out)
        self.assertEqual(json.loads(out.read_text()), {'checked_at': '2026-12-31T05:00:00Z'})


if __name__ == '__main__':
    unittest.main()
