"""Make a Finder-ready build kit from the tested web distribution and native wrapper."""
import json
import stat
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'release/desktop'
DEST.mkdir(parents=True, exist_ok=True)
manifest = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))
lock = json.loads((ROOT / 'package-lock.json').read_text(encoding='utf-8'))
kit = {key: manifest[key] for key in ('name', 'version', 'private')}
kit['scripts'] = {'desktop:mac:bundle': manifest['scripts']['desktop:mac:bundle']}
kit['devDependencies'] = {'@tauri-apps/cli': manifest['devDependencies']['@tauri-apps/cli']}
lock['packages'] = {k: v for k, v in lock['packages'].items() if k.startswith('node_modules/@tauri-apps/cli')}
lock['packages'][''] = {k: kit[k] for k in ('name', 'version', 'devDependencies')}
archive = DEST / f"SlimeFable-{kit['version']}-Mac-build-kit.zip"
prefix = PurePosixPath('SlimeFable-Mac')

def put(z, name, data, executable=False):
    entry = ZipInfo(str(prefix / name))
    entry.create_system = 3
    entry.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
    z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=6)

with ZipFile(archive.with_suffix('.tmp'), 'w') as z:
    for name, obj in [('package.json', kit), ('package-lock.json', lock)]:
        put(z, name, json.dumps(obj, ensure_ascii=False, indent=2))
    for name in ('dist/index.html', 'dist/level.html', 'src-tauri/notices/THIRD_PARTY_NOTICES.txt'):
        if not (ROOT / name).is_file():
            raise FileNotFoundError(f'请先构建网页并运行 npm run desktop:prepare。缺少 {name}')
    for name in ('dist', 'src-tauri/src', 'src-tauri/icons', 'src-tauri/notices'):
        for file in sorted((ROOT / name).rglob('*')):
            if file.is_file():
                put(z, file.relative_to(ROOT).as_posix(), file.read_bytes())
    for name in ('Cargo.toml', 'Cargo.lock', 'build.rs', 'tauri.conf.json'):
        file = ROOT / 'src-tauri' / name
        put(z, f'src-tauri/{name}', file.read_bytes())
    script = ROOT / 'scripts/desktop/制作Mac试玩包.command'
    put(z, script.name, script.read_bytes().replace(b'\r\n', b'\n'), True)
    put(z, '先读我.txt', '在 Mac 上解压整个文件夹，双击「制作Mac试玩包.command」。首次构建需要联网、Node.js 20+、Rust（rustup）和 Xcode 命令行工具。若系统提示验证来源，请确认文件来源后在「隐私与安全性」中允许本次打开。构建完成会在 Finder 选中 DMG，把该 DMG 发给玩家即可。玩家无需安装构建工具。\n')
with ZipFile(archive.with_suffix('.tmp')) as z:
    if z.testzip():
        raise RuntimeError('Mac 构建包校验失败')
archive.with_suffix('.tmp').replace(archive)
print(archive.name)
