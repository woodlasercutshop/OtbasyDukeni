// Сборка: для каждого магазина своя папка с server.mjs и db/. Код функций fn/*.ts не меняется.
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), NM = process.env.NODE_MODULES || path.join(ROOT, 'node_modules'); const { build } = createRequire(NM + '/')('esbuild');
// Магазин: какие функции в него входят и из каких файлов состоит его база.
export const APPS = {
  jasmin: { fn: ['jasmin-push', 'jasmin-barcode'], db: ['base', 'jasmin', 'watch-jasmin'] },
  bot: { fn: ['site-bot'], db: ['base', 'bot'] },
  zharnama: { fn: [], db: ['base', 'zharnama'] },
};
const fn = app => ({ name: 'fn', setup(b) {
  b.onResolve({ filter: /^app:/ }, a => ({ path: a.path, namespace: 'app' }));
  b.onLoad({ filter: /.*/, namespace: 'app' }, () => ({ contents: APPS[app].fn.map((n, i) => `import { start as f${i} } from 'fn:${n}';`).join('\n') + `\nexport const parts = { ${APPS[app].fn.map((n, i) => `'${n}': f${i}`).join(', ')} };`, loader: 'js' }));
  b.onResolve({ filter: /^fn:/ }, a => ({ path: a.path.slice(3), namespace: 'fn' }));
  b.onLoad({ filter: /.*/, namespace: 'fn' }, a => {
    let t = fs.readFileSync(`${ROOT}/fn/${a.path}.ts`, 'utf8'); const imp = []; t = t.replace(/^import .*;$/gm, x => { imp.push(x); return ''; }).replace(/^export /gm, '').replace(/import\.meta\.main|\(import\.meta as Any\)\.main/g, 'true');
    // Каждая функция получает свои настройки (Deno) и свой fetch.
    return { contents: `${imp.join('\n')}\nexport function start(Deno: any, fetch: any) {\n${t}\n}`, loader: 'ts', resolveDir: ROOT };
  });
  b.onResolve({ filter: /^npm:/ }, a => { const n = a.path.slice(4).replace(/(?<=.)@[^/]*$/, ''); return n === '@supabase/supabase-js' ? { path: HERE + '/tiny-client.mjs' } : b.resolve(n, { resolveDir: path.dirname(NM), kind: 'import-statement' }); });
} });
for (const app of Object.keys(APPS)) {
const OUT = `${ROOT}/${app}`; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/db', { recursive: true });
APPS[app].db.forEach((n, i) => fs.copyFileSync(`${ROOT}/db/${n}.sql`, `${OUT}/db/0${i + 1}0_${n.replace(/-/g, '_')}.sql`));
const r = await build({ entryPoints: [HERE + '/server.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: OUT + '/server.mjs', define: { APP: JSON.stringify(app) }, plugins: [fn(app)], nodePaths: [NM], legalComments: 'none', charset: 'utf8',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
console.log(app, fs.statSync(OUT + '/server.mjs').size, r.warnings.length);
}
// Приложения без базы.
fs.rmSync(`${ROOT}/scanner`, { recursive: true, force: true }); fs.mkdirSync(`${ROOT}/scanner`, { recursive: true }); fs.copyFileSync(HERE + '/static.mjs', `${ROOT}/scanner/server.mjs`);
