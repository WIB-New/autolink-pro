import fs from 'fs';
import path from 'path';

const sourceRoot = __dirname;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : /\.(js|jsx)$/.test(file) && !/\.test\./.test(file) ? [file] : [];
});
const app = fs.readFileSync(path.join(sourceRoot, 'App.jsx'), 'utf8');
const routes = [...app.matchAll(/<Route\s+path="([^"]+)"/g), ...app.matchAll(/\[\s*['"](\/[^'"]*)['"]\s*,\s*['"]\/[^'"]*['"]\s*\]/g)].map((match) => match[1]);
const routeMatches = (url) => routes.some((route) => route !== '*' && new RegExp(`^${route.replace(/:[^/]+/g, '[^/]+').replace(/\*/g, '.*')}/?$`, 'i').test(url.split(/[?#]/)[0]));
const assetExists = (url) => fs.existsSync(path.join(sourceRoot, '..', 'public', url.split(/[?#]/)[0].slice(1)));

test('all literal internal navigation targets resolve to a declared page', () => {
  const broken = [];
  for (const file of walk(sourceRoot)) {
    const source = fs.readFileSync(file, 'utf8');
    const targets = [...source.matchAll(/(?:\b(?:to|href|path)\s*[=:]\s*|\bnavigate\(\s*)['"](\/[^'"]*)['"]/g)];
    if (!file.includes(`${path.sep}services${path.sep}`)) targets.push(...source.matchAll(/['"](\/(?:client|owner|admin|driver|controller)\/[^'"]*)['"]/g));
    for (const match of targets) {
      const url = match[1];
      if (!url.includes('${') && !routeMatches(url) && !assetExists(url)) broken.push(`${path.relative(sourceRoot, file)}: ${url}`);
    }
  }
  expect([...new Set(broken)]).toEqual([]);
});
