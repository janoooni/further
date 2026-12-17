#!/usr/bin/env python3
"""Build further.html: the whole game in one file you can double-click.
Each module is wrapped in its own scope, so names never collide.
The photo is inlined too. Three.js still loads from the web (it needs an internet connection)."""
import re, pathlib, base64

ROOT = pathlib.Path(__file__).resolve().parent
ORDER = ['util', 'config', 'icons', 'tex', 'agave', 'maze', 'world', 'bat3d', 'play', 'map', 'scan', 'tour', 'store', 'main']

def convert(name, src):
    exports = []
    def imp_named(m):
        return 'const {%s} = __m_%s;' % (m.group(1).replace(' as ', ': '), m.group(2))
    src = re.sub(r"^import\s*\{([^}]*)\}\s*from\s*'\./(\w+)\.js';", imp_named, src, flags=re.M)
    src = re.sub(r"^import\s*\*\s*as\s*(\w+)\s*from\s*'\./(\w+)\.js';", r"const \1 = __m_\2;", src, flags=re.M)
    if re.search(r"^import\s", src, flags=re.M):
        raise SystemExit(f'{name}.js: unhandled import')
    def exp(m):
        exports.append(m.group(2))
        return m.group(1)
    src = re.sub(r"^export\s+((?:async\s+)?(?:function\*?|class|const|let|var)\s+)(\w+)", lambda m: (exports.append(m.group(2)) or m.group(1) + m.group(2)), src, flags=re.M)
    if re.search(r"^export\s", src, flags=re.M):
        raise SystemExit(f'{name}.js: unhandled export')
    if re.search(r"^export\s+(const|let|var)\s[^;]*?,\s*\w+\s*=", src, flags=re.M):
        raise SystemExit(f'{name}.js: declare one exported name per line')
    EXPORTS[name] = exports
    return f"const __m_{name} = (() => {{\n{src}\nreturn {{ {', '.join(exports)} }};\n}})();\n"

EXPORTS = {}

def check(name, src):
    """Every name a module imports must be exported by the module it names."""
    for names, mod in re.findall(r"^import\s*\{([^}]*)\}\s*from\s*'\./(\w+)\.js';", src, flags=re.M):
        for n in [x.split(' as ')[0].strip() for x in names.split(',') if x.strip()]:
            if n not in EXPORTS.get(mod, ()):
                raise SystemExit(f'{name}.js imports {n} from {mod}.js, which the build did not export')

def main():
    html = (ROOT / 'index.html').read_text()
    css = (ROOT / 'css/style.css').read_text()
    parts = []
    for n in ORDER:
        src = (ROOT / f'js/{n}.js').read_text()
        check(n, src)
        parts.append(convert(n, src))
    js = ''.join(parts)
    # the game loads the level code on demand; in one file it is already there
    js = js.replace("(await import('./play.js'))", "__m_play")
    assert "import('./" not in js
    for p in sorted((ROOT / 'assets').glob('*.jpeg')):
        uri = 'data:image/jpeg;base64,' + base64.b64encode(p.read_bytes()).decode()
        js = js.replace(f"'assets/{p.name}'", f"'{uri}'")
    assert "'assets/" not in js
    js = js.replace('</script', '<\\/script')
    inline = lambda p: '<script>\n' + (ROOT / p).read_text().replace('</script', '<\\/script') + '\n</script>'
    html = re.sub(r'<link rel="stylesheet" href="css/style\.css(\?v=[^"]*)?">', lambda m: '<style>\n' + css + '\n</style>', html)
    html = html.replace('<script src="data/geo.js"></script>', inline('data/geo.js'))
    html = html.replace('<script src="data/relief.js"></script>', inline('data/relief.js'))
    html = re.sub(r'<script type="module" src="js/main\.js(\?v=[^"]*)?"></script>', lambda m: '<script type="module">\n' + js + '</script>', html)
    for bad in ('href="css/', 'src="data/', 'src="js/'):
        assert bad not in html, bad
    out = ROOT / 'further.html'
    out.write_text(html)
    print(f'wrote {out.name} ({out.stat().st_size // 1024} KB)')

if __name__ == '__main__':
    main()
