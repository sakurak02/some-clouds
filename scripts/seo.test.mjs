import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { finalizeSEO, SITE, renderFeed, jsonLd, imageSize } from './seo.mjs';
import { checkSEO } from './check-seo.mjs';
import { parseHTML, elements, text, meta } from './seo-html.mjs';
import { renderMarkdown } from './build-development.mjs';

async function fixture(t) {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'some-clouds-seo-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  async function write(name,data){await fs.mkdir(path.dirname(path.join(root,name)),{recursive:true});await fs.writeFile(path.join(root,name),data);}
  const png=Buffer.alloc(24);Buffer.from('89504e470d0a1a0a','hex').copy(png);png.writeUInt32BE(640,16);png.writeUInt32BE(320,20);
  await write('assets/ogp/ogp-top-20261005.png',png);
  await write('index.html','<!doctype html><html lang="ja"><head><meta name="google-site-verification" content="keep-me"><style>.cloud{aspect-ratio:2}</style></head><body><h1>some clouds</h1><a href="new/">新しいページ</a><img class="cloud" src="assets/ogp/ogp-top-20261005.png" alt="雲"><script>localStorage.getItem("unchanged")</script></body></html>');
  await write('new/index.html','<html><head><title>新しい作品</title><meta name="description" content="新しい作品の固有の説明文。"></head><body><h1>新しい作品</h1><a href="../#">戻る</a></body></html>');
  await write('private.html','<html><head><meta name="robots" content="noindex"></head><body><h1>下書き</h1></body></html>');
  await write('google123.html','google-site-verification: google123.html');
  return {root,write,read:name=>fs.readFile(path.join(root,name),'utf8')};
}

test('SEO discovers new pages, respects noindex/verification, preserves styles/scripts, and is idempotent',async t=>{
 const f=await fixture(t);const original=await f.read('index.html');
 await finalizeSEO({root:f.root});const first=await f.read('index.html');
 await checkSEO(f.root);
 assert.match(first,/<meta name="google-site-verification" content="keep-me">/);
 for(const pattern of [/<style>[\s\S]*?<\/style>/,/<script>localStorage[\s\S]*?<\/script>/])assert.equal(first.match(pattern)[0],original.match(pattern)[0]);
 assert.equal(await f.read('google123.html'),'google-site-verification: google123.html');
 assert.doesNotMatch(await f.read('private.html'),/seo:start/);
 const sitemap=await f.read('sitemap.xml');assert.match(sitemap,/\/new\//);assert.doesNotMatch(sitemap,/private|google123|lastmod/);
 await finalizeSEO({root:f.root});assert.equal(await f.read('index.html'),first);assert.equal(await f.read('sitemap.xml'),sitemap);
});

for(const [name,mutate,expected] of [
 ['missing anchor',s=>s.replace('href="new/"','href="new/#missing"'),/missing anchor/],
 ['missing asset',s=>s.replace('src="assets/ogp/ogp-top-20261005.png"','src="missing.png"'),/broken internal reference/],
 ['duplicate canonical',s=>s.replace('</head>',`<link rel="canonical" href="${SITE}"></head>`),/canonical must be unique/],
 ['missing alt',s=>s.replace('alt="雲"',''),/missing image alt/],
 ['skipped heading',s=>s.replace('</h1>','</h1><h3>飛び級</h3>'),/heading level skipped/],
 ['broken social image',s=>s.replace(/(property="og:image" content=")[^"]+/,`$1${SITE}missing.png`),/broken internal reference/],
])test(`Pre-deploy check rejects ${name}`,async t=>{
 const f=await fixture(t);await finalizeSEO({root:f.root});await f.write('index.html',mutate(await f.read('index.html')));await assert.rejects(checkSEO(f.root),expected);
});

test('Pre-deploy check rejects stale sitemap and duplicate descriptions',async t=>{
 const f=await fixture(t);await finalizeSEO({root:f.root});
 const sitemap=await f.read('sitemap.xml');await f.write('sitemap.xml',sitemap.replace(/<url><loc>[^<]+\/new\/<\/loc><\/url>/,''));
 await assert.rejects(checkSEO(f.root),/Sitemap: must exactly match/);
 await f.write('sitemap.xml',sitemap);const desc=meta(parseHTML(await f.read('index.html')),'description')[0].attrs.content;
 await f.write('new/index.html',(await f.read('new/index.html')).replace('content="新しい作品の固有の説明文。"',`content="${desc}"`));
 await assert.rejects(checkSEO(f.root),/duplicate metadata/);
});

test('Legacy Books redirects to the mathematics shop and is excluded from sitemap',async t=>{
 const f=await fixture(t);await f.write('books/index.html','<html><head><meta http-equiv="refresh" content="0;url=../shop/#books"></head><body><h1>Books</h1></body></html>');
 await finalizeSEO({root:f.root});assert.match(await f.read('books/index.html'),/0;url=https:\/\/sakurak02.github.io\/math-study-log\/shop\//);assert.doesNotMatch(await f.read('sitemap.xml'),/\/books\//);await checkSEO(f.root);
});

test('RSS uses journal dates, newest-first limit and XML escaping; JSON-LD cannot close script',()=>{
 const entries=Array.from({length:35},(_,i)=>({date:`2026-10-${String(i%28+1).padStart(2,'0')}`,year:'2026',slug:`d${i}`,title:'雲 & <空>',body:'**記録** & 本文'}));
 const feed=renderFeed(entries);assert.equal((feed.match(/<item>/g)||[]).length,30);assert.match(feed,/雲 &amp; &lt;空&gt;/);assert.match(feed,/Tue, 27 Oct 2026 15:00:00 GMT/);
 const encoded=jsonLd({value:'</script><script>alert(1)</script>'});assert.doesNotMatch(encoded,/<\/script>/);assert.equal(JSON.parse(encoded).value,'</script><script>alert(1)</script>');
});

test('Image dimensions and missing paired dimension preserve the intrinsic aspect ratio',async t=>{
 const f=await fixture(t);assert.deepEqual(await imageSize(path.join(f.root,'assets/ogp/ogp-top-20261005.png')),[640,320]);
 await f.write('new/index.html',(await f.read('new/index.html')).replace('</body>','<img src="../assets/ogp/ogp-top-20261005.png" alt="説明" width="100"></body>'));
 await finalizeSEO({root:f.root});assert.match(await f.read('new/index.html'),/width="100" height="50"/);await checkSEO(f.root);
});

test('Timeline fixes semantic heading gaps while preserving the original font-size class',()=>{
 assert.equal(renderMarkdown('### 最初\n##### 次', '', {headings:true,normalizeHeadings:true}),'<h2 class="source-h4">最初</h2>\n<h3 class="source-h6">次</h3>');
});

test('Hidden alternate language and decorative images do not pollute active document text',()=>{
 const doc=parseHTML('<h1>日本語<span hidden>English</span></h1><article hidden><h1>English</h1></article>');
 assert.equal(text(elements(doc,'h1')[0]),'日本語');assert.equal(elements(doc,'h1').filter(n=>!n.hidden).length,1);
});
