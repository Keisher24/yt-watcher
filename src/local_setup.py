#!/usr/bin/env python3
"""Explicit local video setup. This module never reads or changes LLM credentials."""
import argparse
import platform
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'vendor' / 'watch'))

def platform_error():
    if platform.system() == 'Darwin' and platform.machine() != 'arm64':
        return 'Intel Macs are unsupported in this release: WhisperX 3.8.6 requires PyTorch wheels available only for Apple Silicon on macOS.'
    return None

def check():
    from config import get_config
    from setup import _check_binaries, _whisperx_status
    cfg = get_config(backend_override='whisperx')
    missing = _check_binaries()
    whisperx = _whisperx_status(cfg, detailed=False)
    return {'ready': not platform_error() and not missing and whisperx, 'platformError': platform_error(), 'whisperxReady': whisperx,
            'whisperxModel': cfg['whisperx_model'], 'missingTools': missing,
            'backend': 'whisperx', 'engine': 'local'}

def install():
    if platform_error():
        raise RuntimeError(platform_error())
    from setup import cmd_install
    return cmd_install(backend='whisperx', detail='balanced', engine='local')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true', help='Install media dependencies and the managed WhisperX environment/model.')
    args = parser.parse_args()
    if args.install:
        print('Installing local video tools and WhisperX. About 1.5 GB of downloads, 3 GB disk and 8 GB RAM are required. No cloud transcription fallback is selected.', file=sys.stderr)
        code = install()
        if code:
            return code
    result = check()
    print(json.dumps(result, indent=2))
    return 0 if result['ready'] else 2

if __name__ == '__main__':
    try:
        sys.exit(main())
    except (Exception, SystemExit) as exc:
        if isinstance(exc, SystemExit) and isinstance(exc.code, int):
            raise
        print(str(exc), file=sys.stderr)
        sys.exit(1)
