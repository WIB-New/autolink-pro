"""Audit des liens internes du frontend : compare chaque cible (to=, href=,
navigate(), path:, location.href) aux routes actives déclarées dans App.jsx."""
import re, sys
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / 'frontend' / 'src'
app = (SRC / 'App.jsx').read_text(encoding='utf-8')
app = re.sub(r'\{/\*.*?\*/\}', '', app, flags=re.S)
routes = set(re.findall(r'<Route\s+path="([^"]+)"', app))
routes.update(re.findall(r"\[\s*['\"](/[^'\"]+)['\"]\s*,\s*['\"]/[^'\"]*['\"]\s*\]", app))
redirects = dict(re.findall(r'<Route\s+path="([^"]+)"\s+element=\{<Navigate\s+to="([^"]+)"', app))

def to_re(r):
    pattern = re.sub(r':[^/]+', '[^/]+', r.rstrip('/') or '/').replace('*', '.*')
    return re.compile('^' + pattern + '/?$')
route_res = [to_re(r) for r in routes if r != '*']

PATTERNS = [
    r'''\bto=\{?\s*["'`](/[^"'`$\s]*)''',
    r'''\bhref=\{?\s*["'`](/[^"'`$\s]*)''',
    r'''navigate\(\s*["'`](/[^"'`$\s]*)''',
    r'''\b(?:path|to|href|link|url)\s*:\s*["'`](/[^"'`$\s]*)''',
    r'''location\.href\s*=\s*["'`](/[^"'`$\s]*)''',
    r'''window\.location\.assign\(\s*["'`](/[^"'`$\s]*)''',
    r'''<a[^>]+href=\\?"(/[^"\\$]*)''',
    r'''\[\s*["'`](/[^"'`$\s]*)["'`]\s*,''',
]
SKIP = ('/api', '/media', '/static', '/assets', '/favicon', '/logo', '/manifest', '/images', '/img', '/fonts', '/apk', '/downloads')

broken = {}
for f in SRC.rglob('*'):
    # App.jsx contient la table LEGACY_ROUTES (anciens chemins volontaires)
    if f.suffix not in ('.js', '.jsx') or 'i18n' in f.parts or f.name == 'App.jsx':
        continue
    text = f.read_text(encoding='utf-8', errors='ignore')
    text = re.sub(r'(?m)^\s*//.*$', '', re.sub(r'\{?/\*.*?\*/\}?', '', text, flags=re.S))
    for pat in PATTERNS:
        for m in re.finditer(pat, text):
            raw = m.group(1)
            p = raw.split('?')[0].split('#')[0]
            if not p or p.startswith(SKIP) or p.startswith('//') or re.search(r'\.\w{2,4}$', p):
                continue
            if p.endswith('/') and len(p) > 1 and '${' in text[m.start():m.end() + 3]:
                p = p + 'x'  # template `/x/${id}` -> segment dynamique
            p = p.rstrip('/') or '/'
            if any(r.match(p) for r in route_res):
                continue
            line = text.count('\n', 0, m.start()) + 1
            broken.setdefault(p, []).append(f'{f.relative_to(SRC)}:{line}')

for p in sorted(broken):
    locs = broken[p]
    print(f'{p}  ({len(locs)})')
    for l in locs[:6]:
        print('   ', l)
    if len(locs) > 6:
        print('    …', len(locs) - 6, 'autres')
print('\nRoutes actives :', len(routes), '| liens cassés distincts :', len(broken))
