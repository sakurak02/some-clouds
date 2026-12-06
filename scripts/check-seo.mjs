import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT,SITE,discoverPages,pageURL,legacyCanonical } from './seo.mjs';
import { parseHTML,elements,text,meta,links,noindex,decode } from './seo-html.mjs';
const assert = (ok,message) => { if(!ok)throw new Error(message); };
const xmlText = (xml,tag) => [...xml.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([\\s\\S]*?)</${tag}>`,'g'))].map(m=>decode(m[1]));
function xmlSafe(xml) { assert(!/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-f]+;)/i.test(xml),'XML: unescaped ampersand'); }
export async function checkSEO(root=ROOT) {
 const files=await discoverPages(root);const docs=new Map();
 const titles=new Map(), descriptions=new Map();let references=0;const canonicalPages=[];
 const sitemap=await fs.readFile(path.join(root,'sitemap.xml'),'utf8');xmlSafe(sitemap);
 assert(sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'),'Sitemap: invalid root/namespace');
 const urls=xmlText(sitemap,'loc');assert(new Set(urls).size===urls.length,'Sitemap: duplicate URL');
 for(const file of files)docs.set(file,parseHTML(await fs.readFile(path.join(root,file),'utf8')));
 async function reference(value,current,file){
  if(!value || /^(data:|mailto:|tel:|javascript:)/i.test(value))return;
  const target=new URL(value,current);
  if(target.origin!==new URL(SITE).origin)return;
  // Other project sites on the same GitHub Pages host are external to this checkout.
  if(!target.pathname.startsWith(new URL(SITE).pathname))return;
  const relative=decodeURIComponent(target.pathname.slice(new URL(SITE).pathname.length));
  const destination=path.resolve(root,relative,target.pathname.endsWith('/')?'index.html':'');
  assert(destination.startsWith(path.resolve(root)+path.sep),`${file}: path escapes site: ${value}`);
  let stat;try{stat=await fs.stat(destination);}catch{throw new Error(`${file}: broken internal reference ${value}`);}
  assert(stat.isFile(),`${file}: link must use directory trailing slash: ${value}`);
  if(target.hash && destination.endsWith('.html')){
   const relativeFile=path.relative(root,destination).split(path.sep).join('/');
   const doc=docs.get(relativeFile) ?? parseHTML(await fs.readFile(destination,'utf8'));
   const id=decodeURIComponent(target.hash.slice(1));
   assert(elements(doc).some(n=>n.attrs?.id===id || (n.tag==='a'&&n.attrs.name===id)),`${file}: missing anchor ${value}`);
  }
  references++;
 }
 for(const [file,doc] of docs){
  const current=pageURL(file);const skip=noindex(doc);
  const canonical=links(doc,'canonical');
  if(!skip){
   assert(canonical.length===1,`${file}: canonical must be unique`);
   assert(canonical[0].attrs.href===(legacyCanonical(file)||current),`${file}: unexpected canonical`);
   assert(!elements(doc,'meta').some(n=>/^(robots|googlebot)$/i.test(n.attrs.name??'') && /\bnofollow\b/i.test(n.attrs.content??'')),`${file}: nofollow prevents internal discovery`);
   const tt=elements(doc,'title'), dd=meta(doc,'description');
   assert(tt.length===1 && text(tt[0]),`${file}: title must be nonempty and unique`);
   assert(dd.length===1 && dd[0].attrs.content?.trim(),`${file}: description must be nonempty and unique`);
   const h1=elements(doc,'h1').filter(n=>!n.hidden);
   assert(h1.length===1 && text(h1[0]),`${file}: exactly one active-language h1 required`);
   const headings=elements(doc).filter(n=>/^h[1-6]$/.test(n.tag)&&!n.hidden);let level=0;
   for(const h of headings){const next=Number(h.tag[1]);assert(next<=level+1,`${file}: heading level skipped at ${h.tag}`);level=next;}
   assert(links(doc,'alternate').some(n=>n.attrs.type==='application/rss+xml'&&n.attrs.href===SITE+'feed.xml'),`${file}: missing RSS discovery`);
   for(const [key,map] of [[text(tt[0]),titles],[dd[0].attrs.content,descriptions]]){
    assert(!map.has(key),`${file}: duplicate metadata with ${map.get(key)}`);map.set(key,file);
   }
   assert(meta(doc,'og:url')[0]?.attrs.content===(legacyCanonical(file)||current),`${file}: og:url / canonical mismatch`);
   assert(meta(doc,'og:title')[0]?.attrs.content===text(tt[0]),`${file}: og:title / title mismatch`);
   for(const name of ['og:image','twitter:image']){
    const image=meta(doc,name)[0]?.attrs.content;
    assert(image && /^https:\/\//.test(image),`${file}: missing absolute ${name}`);
    await reference(image,current,file);
   }
   if(!legacyCanonical(file))canonicalPages.push(current);
  }
  for(const n of elements(doc)){
   if(!n.attrs)continue;
   if(n.tag==='img'){
    assert(Object.hasOwn(n.attrs,'alt'),`${file}: missing image alt`);
    assert(n.attrs.alt.trim() || n.attrs['aria-hidden']==='true',`${file}: empty alt must be intentionally decorative`);
    assert((n.attrs.width&&n.attrs.height)||n.attrs.class?.split(' ').includes('cloud')||n.attrs.src?.startsWith('data:'),`${file}: image lacks intrinsic dimensions`);
   }
   if(n.tag==='script'&&n.attrs.type==='application/ld+json'){
    const value=n.raw.replace(/^<script[^>]*>/i,'').replace(/<\/script>$/i,'');const data=JSON.parse(value);
    assert(data['@context']==='https://schema.org',`${file}: invalid JSON-LD context`);
    for(const item of data['@graph']??[]){
     if(item['@type']==='ItemList')for(const e of item.itemListElement){assert(e.name && e.url,`${file}: incomplete ItemList`);await reference(e.url,current,file);}
     assert(!item.aggregateRating,`${file}: do not invent ratings`);
    }
   }
   const value= n.tag==='a'||n.tag==='link' ? n.attrs.href : ['img','script','source'].includes(n.tag)?n.attrs.src:null;
   await reference(value,current,file);
   if(n.attrs.srcset)for(const entry of n.attrs.srcset.split(','))await reference(entry.trim().split(/\s+/)[0],current,file);
   if(n.tag==='meta'&&n.attrs['http-equiv']?.toLowerCase()==='refresh'){
    const target=n.attrs.content?.match(/url=(.+)/i)?.[1];if(target)await reference(target,current,file);
    assert(!target || new URL(target,current).href===(legacyCanonical(file)||current),`${file}: refresh / canonical mismatch`);
   }
  }
  const ids=elements(doc).map(n=>n.attrs?.id).filter(Boolean);assert(new Set(ids).size===ids.length,`${file}: duplicate HTML id`);
 }
 assert(JSON.stringify([...canonicalPages].sort())===JSON.stringify([...urls].sort()),'Sitemap: must exactly match indexable canonical pages (no missing, legacy or extra URLs)');
 for(const url of urls){assert(url.startsWith(SITE) && !url.includes('#')&&!url.includes('?')&&!/\/index\.html$/.test(url),`Sitemap: invalid canonical URL ${url}`);await reference(url,SITE,'sitemap.xml');}
 const rss=await fs.readFile(path.join(root,'feed.xml'),'utf8');xmlSafe(rss);
 assert(rss.includes('<rss version="2.0"')&&rss.includes('</channel></rss>'),'RSS: invalid root/channel');
 assert(rss.includes(`<atom:link href="${SITE}feed.xml"`),'RSS: missing self link');
 const items=[...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)];assert(items.length<=30,'RSS: more than 30 items');
 const seen=new Set();let previous=Infinity;
 for(const [,item]of items){const url=xmlText(item,'link')[0];assert(urls.includes(url),'RSS: item not in sitemap');assert(!seen.has(url),'RSS: duplicate item');seen.add(url);
  const date=Date.parse(xmlText(item,'pubDate')[0]);assert(Number.isFinite(date)&&date<=previous,'RSS: invalid date/order');previous=date;
 }
 const result={pages:docs.size,sitemapURLs:urls.length,references,rssItems:items.length};
 console.log('SEO checks passed:',JSON.stringify(result));return result;
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)checkSEO().catch(e=>{console.error(e.message);process.exitCode=1;});
