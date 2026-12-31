#!/usr/bin/env python3
"""Check permitted official sources for changes. Proposes review; never imports or publishes.

Exit codes: 0 all enabled sources unchanged (or none enabled), 3 a source changed, 1 a fetch failed.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import fetch_legal_source

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / 'server' / 'data' / 'watched-sources.json'
SOURCE_CHECK = ROOT / 'client' / 'public' / 'content' / 'source-check.json'
EXTENSIONS = {'akn': '.xml', 'pdf': '.pdf'}
Fetch = Callable[[str, Path, str], dict]


def iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')


def check_sources(manifest: dict, workdir: Path, fetch: Fetch, now: datetime) -> dict:
    """Fetch each enabled source and compare it with the lawyer-approved hash."""
    workdir.mkdir(parents=True, exist_ok=True)
    results = []
    for source in manifest.get('sources', []):
        if not source.get('enabled'):
            results.append({'id': source['id'], 'status': 'disabled'})
            continue
        output = workdir / f"{source['id']}{EXTENSIONS.get(source.get('format', ''), '.bin')}"
        try:
            evidence = fetch(source['url'], output, source['permission_reference'])
        except Exception as error:  # Report every failure; never guess a result.
            results.append({'id': source['id'], 'status': 'error', 'error': str(error)})
            continue
        if evidence['sha256'] == source.get('approved_sha256'):
            output.unlink(missing_ok=True)
            output.with_suffix(output.suffix + '.provenance.json').unlink(missing_ok=True)
            results.append({'id': source['id'], 'status': 'unchanged', 'sha256': evidence['sha256']})
        else:
            results.append({'id': source['id'], 'status': 'changed', 'sha256': evidence['sha256']})
    enabled = [item for item in results if item['status'] != 'disabled']
    all_unchanged = bool(enabled) and all(item['status'] == 'unchanged' for item in enabled)
    return {'checked_at': iso(now) if all_unchanged else None, 'sources': results}


def exit_code(report: dict) -> int:
    statuses = {item['status'] for item in report['sources']}
    if 'error' in statuses:
        return 1
    if 'changed' in statuses:
        return 3
    return 0


def write_source_check(report: dict, path: Path) -> None:
    """Only a complete, unchanged check moves the public 'sources last checked' date."""
    if report['checked_at'] is None:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({'checked_at': report['checked_at']}, indent=2) + '\n')


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workdir', type=Path, required=True, help='Scratch folder for fetched files and the report')
    parser.add_argument('--manifest', type=Path, default=MANIFEST)
    parser.add_argument('--source-check', type=Path, default=SOURCE_CHECK)
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text())
    report = check_sources(manifest, args.workdir, fetch_legal_source.download, datetime.now(timezone.utc))
    (args.workdir / 'source-watch-report.json').write_text(json.dumps(report, indent=2) + '\n')
    write_source_check(report, args.source_check)
    for item in report['sources']:
        print(f"{item['id']}: {item['status']}")
    return exit_code(report)


if __name__ == '__main__':
    sys.exit(main())
