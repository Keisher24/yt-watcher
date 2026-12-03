"""Fetch a pinned Sparkle distribution and verify it before extraction."""
import hashlib
import json
from pathlib import Path
import shutil
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent

def fetch():
    config = json.loads((ROOT / 'updates/config.json').read_text())
    version = config['sparkleVersion']
    base = ROOT / '.runtime' / 'sparkle'
    base.mkdir(parents=True, exist_ok=True)
    archive = base / f'Sparkle-{version}.tar.xz'
    expected = config['sparkleSHA256']
    if not archive.exists() or hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
        temporary = archive.with_suffix('.download')
        try:
            with urllib.request.urlopen(f'https://github.com/sparkle-project/Sparkle/releases/download/{version}/Sparkle-{version}.tar.xz', timeout=90) as response, temporary.open('wb') as output:
                shutil.copyfileobj(response, output)
            if hashlib.sha256(temporary.read_bytes()).hexdigest() != expected:
                raise ValueError('Sparkle download checksum mismatch; refusing to extract it.')
            temporary.replace(archive)
        finally:
            temporary.unlink(missing_ok=True)
    destination = base / version
    if not (destination / 'Sparkle.framework').exists():
        staging = base / (version + '.extracting')
        if staging.exists():
            shutil.rmtree(staging)
        staging.mkdir()
        with tarfile.open(archive) as package:
            package.extractall(staging, filter='data')
        staging.replace(destination)
    return destination

if __name__ == '__main__':
    print(fetch())
