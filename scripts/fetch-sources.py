#!/usr/bin/env python3
"""Download the original, pinned inputs. Never silently accept a changed release."""
import argparse, hashlib, json, pathlib, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--source-dir', type=pathlib.Path, default=ROOT/'work/sources')
a = p.parse_args(); a.source_dir.mkdir(parents=True, exist_ok=True)
manifest = json.loads((ROOT/'data/source-manifest.json').read_text())
for item in manifest['files']:
    dest = a.source_dir/item['file']
    if not dest.exists():
        request = urllib.request.Request(item['url'], headers={'User-Agent':'MaterialEarth/1.0 (source verification)'})
        with urllib.request.urlopen(request, timeout=120) as response:
            payload = response.read()
        if hashlib.sha256(payload).hexdigest() != item['sha256']:
            raise SystemExit(f"Changed source: {item['file']}. Download rejected. Review the new release before replacing the manifest and curated values.")
        dest.write_bytes(payload)
    if hashlib.sha256(dest.read_bytes()).hexdigest() != item['sha256']:
        raise SystemExit(f"Hash mismatch: {dest}")
    print(f"Verified {dest.name} ({dest.stat().st_size:,} bytes)")
