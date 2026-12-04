import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from recovery_release import RELEASE, verify_release


class RecoveryReleaseTests(unittest.TestCase):
    def test_actual_reconciled_package_is_complete(self):
        result = verify_release()
        self.assertEqual(result['integrity'], 'verified')
        self.assertIn('priority_profile_before_alert', result['features'])
        self.assertIn('unlink_16004005', result['features'])

    def test_missing_or_changed_source_prevents_start(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            content = b'approved source'
            (root / 'source.py').write_bytes(content)
            manifest = {'release': RELEASE, 'files': [{'path': 'source.py',
                        'sha256': hashlib.sha256(content).hexdigest()}]}
            (root / 'MANIFEST.json').write_text(json.dumps(manifest))
            self.assertEqual(verify_release(root)['integrity'], 'verified')
            (root / 'source.py').write_bytes(b'old source')
            with self.assertRaisesRegex(RuntimeError, 'source_mismatch'):
                verify_release(root)
            (root / 'source.py').unlink()
            with self.assertRaisesRegex(RuntimeError, 'source_mismatch'):
                verify_release(root)

    def test_old_release_is_not_accepted_as_reconciled(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'MANIFEST.json').write_text(json.dumps({'release': 'old', 'files': []}))
            with self.assertRaisesRegex(RuntimeError, 'manifest_mismatch'):
                verify_release(root)
