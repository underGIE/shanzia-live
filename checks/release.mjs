import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const allowed = new Set(['.html','.js','.css','.json','.webmanifest','.jpg','.png']);
const binary = new Set(['.jpg','.png','.mp4']);
const privateMaterial = /ContentPrivate|questions_thailand|\/Users\/[A-Za-z0-9_-]+\/|-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_[a-zA-Z0-9_]{16,}|gh[pousr]_[a-zA-Z0-9]{30,}|sk-proj-[a-zA-Z0-9_-]{20,}/;
const paths = new Set();
let bytes = 0;
async function inspect(directory) {
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    const file = path.join(directory,entry.name);
    const name = path.relative(root,file);
    assert(!entry.isSymbolicLink(), 'Unexpected link '+name);
    assert(!entry.name.startsWith('.') || name==='.nojekyll','Unexpected hidden path '+name);
    if (entry.isDirectory()) { await inspect(file); continue; }
    assert(entry.isFile(), 'Unexpected entry '+name);
    const suffix = path.extname(name);
    const introMovie = /^modules\/intro\/[a-z0-9-]+\.mp4$/.test(name);
    assert(allowed.has(suffix) || introMovie || name==='.nojekyll','Unexpected public file '+name);
    const data = await readFile(file);
    bytes += data.byteLength;
    paths.add(name);
    if (introMovie) {
      assert(data.length < 3*1024*1024 && data.subarray(4,8).toString()==='ftyp', 'Unexpected opening film '+name);
      assert(data.indexOf('moov')>0 && data.indexOf('moov')<data.indexOf('mdat'), 'Film metadata must precede frames '+name);
    }
    if (binary.has(suffix)) continue;
    const source = data.toString('utf8');
    assert(!privateMaterial.test(source),'Private material marker in '+name);
    if (suffix==='.json' || suffix==='.webmanifest') JSON.parse(source);
    if (suffix==='.js') {
      assert(!/\beval\s*\(|\bnew Function\s*\(/.test(source), 'Dynamic code execution in '+name);
      const imports = source.matchAll(/(?:from\s*|import\s*\(\s*)['"]([^'"]+)['"]/g);
      for (const [,target] of imports) {
        assert(target.startsWith('./') || target.startsWith('../'),'External import in '+name);
        const resolved = path.resolve(path.dirname(file),target);
        assert(resolved.startsWith(root),'Module outside public tree in '+name);
        await readFile(resolved);
      }
    }
  }
}
await inspect(root);
const load = async name => JSON.parse(await readFile(path.join(root,name),'utf8'));
const html = await readFile(path.join(root,'index.html'),'utf8');
assert(html.includes("script-src 'self'") && html.includes("object-src 'none'") && html.includes("base-uri 'none'"));
assert.deepEqual([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]),['./app.js']);
const questions = await load('data/quiz.json');
assert.equal(questions.length,140);
assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
for (const q of questions) assert(q.options.length===4 && Number.isInteger(q.answer) && q.answer>=0 && q.answer<4);
const records = await load('data/records.json');
assert.equal(records.length,20);
for (const r of records) assert(paths.has('assets/sleeves/sleeve_'+r.id+'.png'));
const gallery = await load('modules/world/gallery.json');
assert.equal(gallery.length,21);
for (const photo of gallery) {
  assert(photo.credit && photo.license && new URL(photo.sourceUrl).hostname==='commons.wikimedia.org');
  assert.equal(new URL(photo.licenseUrl).hostname,'creativecommons.org');
  assert(paths.has('modules/world/photographs/'+photo.id+'.jpg'));
}
const manifest = await load('modules/world/release-manifest.json');
for (const item of manifest.files) {
  const buffer = await readFile(path.join(root,'modules/world',item.path));
  assert.equal(buffer.length,item.bytes,item.path);
  assert.equal(createHash('sha256').update(buffer).digest('hex'),item.sha256,item.path);
}
console.log('Verified '+paths.size+' public files ('+(bytes/1048576).toFixed(1)+' MiB), module imports, publication boundaries, deck, records and photo credits.');
