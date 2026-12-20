"""Data-tool regression tests; fixtures are synthetic and never production content."""
import tempfile
from email.message import Message
from io import BytesIO
import json
import fetch_legal_source
from audit_traffic_snapshot import content_digest
from verify_data import verify_review
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from urllib.request import HTTPSHandler
from urllib.response import addinfourl
import import_akn
import prepare_legal_content
from traffic_snapshot import parse_snapshot, normalise_space

class SourceToolsTest(unittest.TestCase):
    def test_xml_retains_conditions_and_stays_unverified(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'source.xml'
            path.write_text('''<akomaNtoso xmlns="http://docs.oasis-open.org/legaldocml/ns/akn/3.0"><act><body><section eId="sec_1"><num>1.</num><heading>TEST ONLY</heading><subsection><num>(1)</num><content><p>Original conditional wording or another alternative.</p></content></subsection></section></body></act></akomaNtoso>''')
            bundle = import_akn.prepare(path, 'test-2024', 'TEST ONLY', '2024', 'https://new.kenyalaw.org/akn/test', 'Synthetic fixture')
            provision = bundle['provisions'][0]
            self.assertIn('(1)', provision['text'])
            self.assertIn('or another alternative.', provision['text'])
            self.assertEqual(provision['position'], 1)
            self.assertIsNone(provision['verified_at'])
            self.assertNotIn('publication_status', provision)
            self.assertEqual(provision['source_url'], 'https://new.kenyalaw.org/akn/test#sec_1')

    def test_html_or_error_pages_are_not_laws(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'error.xml'
            path.write_text('<html><body>Blocked</body></html>')
            with self.assertRaises(ValueError):
                import_akn.prepare(path, 'test', 'TEST', '2024', 'https://new.kenyalaw.org/test', '')

    def test_pdf_excludes_schedule_and_preserves_section_order(self):
        raw = 'Legislation as at 26 April 2024\nThere is no copyright on the legislative content\n'
        raw += '\n1. Short title\nTEST source.\n'
        for number in [42, 43, 44, 47, 49, 52, 120]:
            raw += f'\n{number}. TEST heading\nTEST conditional wording.\n'
        raw += '\nSCHEDULE [s. 117A]\nDo not append this table to Section 120.\n'
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            pdf = root / 'test.pdf'; pdf.write_bytes(b'TEST ONLY')
            with patch.object(prepare_legal_content, 'ROOT', root), patch.object(prepare_legal_content.subprocess, 'run', return_value=SimpleNamespace(stdout=raw)):
                bundle = prepare_legal_content.prepare(pdf)
            self.assertNotIn('SCHEDULE', bundle['provisions'][-1]['text'])
            self.assertEqual(bundle['provisions'][-1]['number'], 'Section 120')
            self.assertEqual([p['position'] for p in bundle['provisions']], list(range(1, 9)))
            self.assertTrue(all(p['verified_at'] is None for p in bundle['provisions']))


    def test_wrapped_heading_uses_toc_and_does_not_enter_body(self):
        raw = """Legislation as at 26 April 2024
Contents
1. Short title ........ 2
48. A wrapped heading continued title ........ 7
120. End ........ 8
1. Short title
TEST source.
48. A wrapped heading
    continued title
(1) TEST body.
120. End
TEST ending.
"""
        sections = parse_snapshot(raw)
        self.assertEqual(sections[1].heading, 'A wrapped heading continued title')
        self.assertEqual(sections[1].text, '(1) TEST body.')

    def test_body_numbers_and_uppercase_survive_page_cleanup(self):
        raw = """Legislation as at 26 April 2024
1. Short title
TEST source.
48. TEST heading
(1) Value follows:
123
                RETAIN THIS BODY TEXT
              8Traffic Act (Cap. 403) Kenya
Continued body.
120. End
TEST ending.
              9"""
        section = parse_snapshot(raw)[1]
        self.assertIn('123', section.text)
        self.assertIn('RETAIN THIS BODY TEXT', section.text)
        self.assertNotIn('Traffic Act (Cap.', section.text)
        self.assertEqual(section.first_page, 1)
        self.assertEqual(section.last_page, 2)
        self.assertNotIn('8', section.text)

    def test_toc_disagreement_fails_instead_of_inventing_heading(self):
        raw = """Legislation as at 26 April 2024
Contents
1. Short title ........ 2
48. Different title ........ 7
120. End ........ 8
1. Short title
TEST source.
48. Actual heading
TEST body.
120. End
TEST ending.
"""
        with self.assertRaisesRegex(ValueError, 'differs from the TOC'):
            parse_snapshot(raw)


    def test_fetch_requires_permission_before_network_access(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(HTTPSHandler, 'https_open') as request:
            with self.assertRaisesRegex(ValueError, 'permission reference'):
                fetch_legal_source.download('https://new.kenyalaw.org/source.pdf', Path(directory) / 'source.pdf', '')
            request.assert_not_called()

    def test_redirects_are_checked_before_the_next_request(self) -> None:
        source = 'https://new.kenyalaw.org/source.pdf'
        allowed = 'https://new.kenyalaw.org/version.pdf'
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'source.pdf'
            for blocked_url in (
                'https://example.org/source.pdf',
                'http://new.kenyalaw.org/source.pdf',
                'https://new.kenyalaw.org/source.pdf?download=1',
            ):
                with self.subTest(blocked_url=blocked_url):
                    headers = Message()
                    headers['Location'] = '/version.pdf'
                    first = addinfourl(BytesIO(), headers, source, 302)
                    first.msg = 'Found'
                    headers = Message()
                    headers['Location'] = blocked_url
                    second = addinfourl(BytesIO(), headers, allowed, 302)
                    second.msg = 'Found'
                    with patch.object(HTTPSHandler, 'https_open', side_effect=[first, second]) as request:
                        with self.assertRaisesRegex(ValueError, 'approved official HTTPS'):
                            fetch_legal_source.download(source, output, 'TEST ONLY')
                    self.assertEqual([call.args[0].full_url for call in request.call_args_list], [source, allowed])
                    self.assertFalse(output.exists())
                    self.assertFalse(output.with_suffix('.pdf.provenance.json').exists())

    def test_source_provenance_is_saved_and_challenges_are_rejected(self):
        class Response(BytesIO):
            headers = {'Content-Type': 'application/pdf'}
            def geturl(self):
                return 'https://new.kenyalaw.org/source.pdf'
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'source.pdf'
            with patch.object(fetch_legal_source, 'build_opener') as build_opener:
                build_opener.return_value.open.return_value = Response(b'%PDF-synthetic-fixture')
                fetch_legal_source.download('https://new.kenyalaw.org/source.pdf', output, 'TEST ONLY permission reference')
            evidence = json.loads(output.with_suffix('.pdf.provenance.json').read_text())
            self.assertEqual(evidence['legal_verification'], 'not_performed')
            self.assertEqual(evidence['permission_reference'], 'TEST ONLY permission reference')
            challenge = Response(b'<html>Verification required</html>')
            challenge.headers = {'Content-Type': 'text/html'}
            with patch.object(fetch_legal_source, 'build_opener') as build_opener:
                build_opener.return_value.open.return_value = challenge
                with self.assertRaisesRegex(ValueError, 'challenge'):
                    fetch_legal_source.download('https://new.kenyalaw.org/source.pdf', Path(directory) / 'challenge.pdf', 'TEST ONLY')
            self.assertFalse((Path(directory) / 'challenge.pdf').exists())

    def test_audit_binding_detects_changed_legal_text(self):
        data = {'provisions': [{'id': 'test-section', 'instrument_id': 'test-law', 'heading': 'TEST ONLY heading', 'text': 'TEST original conditional wording'}]}
        evidence = {'scope': 'local_snapshot_text_alignment_only', 'publication_ready': False, 'instrument_id': 'test-law', 'provisions': [{'id': 'test-section', 'content_sha256': content_digest('TEST ONLY heading', 'TEST original conditional wording'), 'layout_raw_alignment': True, 'draft_alignment': True}]}
        self.assertEqual(verify_review(data, evidence), [])
        data['provisions'][0]['text'] = 'TEST altered penalty'
        self.assertTrue(any('stale' in error for error in verify_review(data, evidence)))

if __name__ == '__main__':
    unittest.main()
