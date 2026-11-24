#!/usr/bin/env python3
"""Check every normalized site against the retained original MRDS fields."""
import csv, json, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
d=json.loads((root/'src/data/snapshot.json').read_text())
with (root/'data/mrds-selected.csv').open(newline='') as f: raw={'mrds-'+r['dep_id']:r for r in csv.DictReader(f)}
lookup={m['name'].casefold():m['id'] for m in d['materials'] if m['kind']=='element'};lookup['graphite']='graphite'
covered=set()
for site in d['sites']:
    expected=set()
    for sid in [site['id']]+site.get('duplicateSourceIds',[]):
        original=raw[sid];covered.add(sid)
        assert float(original['latitude'])==site['lat'],sid
        assert float(original['longitude'])==site['lon'],sid
        assert original['site_name'].casefold()==site['name'].casefold(),sid
        commodities={c.strip().casefold().replace('niobium (columbium)','niobium') for key in ['commod1','commod2','commod3'] for c in original[key].split(',')}
        expected.update(lookup[c] for c in commodities if c in lookup)
    assert expected==set(site['materials']),site['id']
assert covered==set(raw),'Every retained source record must resolve to one site'
print(f'Validated {len(d["sites"])} sites against {len(raw)} original records: exact coordinates, names, co-commodities and duplicate lineage.')
