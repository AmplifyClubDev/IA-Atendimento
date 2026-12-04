"""Verify the complete reconciled source package before starting automation."""
import hashlib
import json
from pathlib import Path

RELEASE = 'bia-reconciliada-20261204-v1'
FEATURES = ('priority_profile_before_alert', 'single_priority_alert',
            'chat_qualification_provenance', 'contextual_turn_meaning',
            'stalled_journey_guards', 'registration_video_button',
            'stage_followup_5_10', 'existing_creator_gate',
            'shop_16004004', 'unlink_16004005', 'compact_slack')


def verify_release(root=None):
    root = Path(root) if root is not None else Path(__file__).resolve().parent
    manifest = json.loads((root / 'MANIFEST.json').read_text())
    if manifest.get('release') != RELEASE:
        raise RuntimeError('bia_release_manifest_mismatch')
    for entry in manifest['files']:
        path = root / entry['path']
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != entry['sha256']:
            raise RuntimeError('bia_release_source_mismatch:' + entry['path'])
    return {'version': RELEASE, 'integrity': 'verified', 'features': list(FEATURES)}
