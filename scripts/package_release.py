"""Empacota fonte Git e build conferido em diretório novo, sem dados locais."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile


ROOT = Path(__file__).resolve().parents[1]


def archive(path, members):
    with zipfile.ZipFile(path, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as output:
        for name, data in sorted(members.items()):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            output.writestr(info, data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    subprocess.run(['node', 'scripts/check.mjs'], cwd=ROOT, check=True)
    assert not subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT), 'Árvore fonte precisa estar limpa.'
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')[:-1]
    source = {}
    for name in names:
        path = Path(name)
        assert not path.is_absolute() and '..' not in path.parts
        assert not any(part in ('.git', '.env', '.openai', 'local', 'dist', 'node_modules', '.venv', '__pycache__') for part in path.parts)
        assert not any(part in ('questions', 'review', 'mocks') or part.startswith('.env.') for part in path.parts)
        assert not (ROOT / name).is_symlink()
        data = (ROOT / name).read_bytes()
        assert data == subprocess.check_output(['git', 'show', 'HEAD:' + name], cwd=ROOT), name
        source[name] = data
    build = {p.relative_to(ROOT / 'dist').as_posix(): p.read_bytes() for p in (ROOT / 'dist').rglob('*') if p.is_file()}
    args.out.mkdir(parents=True, exist_ok=False)
    archive(args.out / 'portaria-local-1.0.0-source.zip', source)
    archive(args.out / 'portaria-local-1.0.0-static.zip', build)
    (args.out / 'portaria-local-demo.json').write_bytes((ROOT / 'fixtures/portaria-local-demo.json').read_bytes())
    records = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(args.out.iterdir())}
    (args.out / 'SHA256SUMS').write_text(''.join(f'{digest}  {name}\n' for name, digest in records.items()), encoding='utf-8')
    print(json.dumps({'source_commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT).decode().strip(),
                      'source_files':len(source), 'static_files':len(build), 'assets':records}, indent=2))


if __name__ == '__main__':
    main()
