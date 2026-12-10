import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseHTML, elements, text, meta, links, noindex, attributes, escape } from './seo-html.mjs';
export const ROOT = fileURLToPath(new URL('../',import.meta.url));
export const SITE = 'https://sakurak02.github.io/some-clouds/';
const excluded = new Set(['assets','scripts','templates','node_modules']);
export const verification = file => /^(google[a-z\d_-]*|BingSiteAuth)\.html$/i.test(path.basename(file));
export async function discoverPages(root = ROOT, directory = '') {
  const result = [];
  for (const entry of await fs.readdir(path.join(root,directory),{withFileTypes:true})) {
    if (entry.name.startsWith('.') || excluded.has(entry.name)) continue;
    const name = path.posix.join(directory,entry.name);
    if (entry.isDirectory()) result.push(...await discoverPages(root,name));
    else if (entry.name.endsWith('.html') && !verification(name) && entry.name !== '404.html') result.push(name);
  }
  return result.sort();
}
export const pageURL = file => new URL(file.replace(/(^|\/)index\.html$/, '$1'),SITE).href;
export const legacyCanonical = file => file === 'books/index.html' ? 'https://sakurak02.github.io/math-study-log/shop/' : null;
const settings = {
 'index.html':['some clouds｜数学・電験の学習記録と、こくもたちの作品','数学・電験の学習記録、こくもたちの漫画・キャラクター、Webアプリ・ゲームと壁紙商品。小さな雲たちと過ごす、sakurak02の個人サイトです。'],
 'about/index.html':['About｜このサイトと管理人について — some clouds','64歳から数学を学び直すsakurak02と、雲たちが暮らすsome cloudsについて。学習記録や小さな作品、制作を手伝うAIのぶろを紹介します。'],
 'apps/index.html':['Apps & Games｜こくものWebアプリ・ゲーム — some clouds','小さなアプリとゲームをつくっています。AppsとGamesの作品一覧、Webアプリ「こくもログ」「こくもタイム」への入口、感想フォーム、OFUSEの応援窓口をご案内します。'],
 'apps/kokumo-log/index.html':['こくもログ｜毎日の記録を雲とためる無料Webアプリ — some clouds','1日ひとつの記録を瓶のこくもと積み重ねる無料Webアプリ。使い方、ホーム画面への追加、記録の保存とバックアップについて紹介します。'],
 'apps/kokumo-time/index.html':['こくもタイム｜毎日のがんばりを記録する無料タイマー — some clouds','5つのカテゴリーで毎日のがんばりを計測し、日・週・月・年の記録を振り返る無料・登録不要のタイマーアプリ。使い方と記録の保存について紹介します。'],
 'apps/kokumo-log/backup.html':['こくもログ｜バックアップ・復元の注意事項 — some clouds','こくもログのバックアップファイルをiPhone・iPad・Androidで保存する方法と、復元時の注意事項。大切な記録を引き継ぐ前にご確認ください。'],
 'characters/index.html':['Meet the Clouds｜クーモとこくもたちの紹介 — some clouds','クーモ、こくも、くもみ、ここくも、くもくも、くろくも、ぶろ、ジョリー、カピー。some cloudsに登場する小さな仲間たちの名前や性格をご紹介します。'],
 'kokumo/index.html':['Kokumo｜こくもの漫画とショップ — some clouds','漫画「こくものまいにち」と、こくもたちの商品への入口。こくもの世界を漫画で楽しみ、壁紙セットなどの商品はShopからご覧いただけます。'],
 'shop/index.html':['Shop｜こくもたちの壁紙セット — some clouds','こくもと暮らす壁紙セットを紹介するsome cloudsのショップ。スマートフォン・PC向け、iPhone 17向けの壁紙画像や内容、価格とBOOTHへのリンクを掲載しています。'],
 'books/index.html':['旧Books｜数学教材ショップへのご案内 — some clouds','旧Booksページをご利用の方へ。数学教材は「ひたすら数学」のShopで紹介しています。'],
 'development/index.html':['Development｜作品づくりの記録とTimeline — some clouds','some cloudsのアプリや作品づくりの記録。Timelineと開発日記から、小さな作品ができるまでの出来事をたどれます。'],
 'development/journal/index.html':['開発日記｜アプリと作品ができるまで — some clouds','some cloudsのアプリや作品づくりを日付順にまとめた開発日記。制作中の出来事や試行錯誤を記録しています。'],
 'reading/index.html':['Reading｜読んだ本と読書ノート — some clouds','sakurak02が読んだ本の記録と、ページごとの気づきを残す読書ノート。著者・読書期間・読書状況とともに紹介します。'],
};
function metadata(file, doc, developmentEntries, readingEntries) {
  if (settings[file]) return settings[file];
  const entry = developmentEntries.find(e => file === `development/journal/${e.year}/${e.slug}.html`);
  if (entry) return [`${entry.title}｜${entry.date}の開発日記 — some clouds`, `${entry.date}の開発日記「${entry.title}」。${excerpt(entry.body) || 'some cloudsのアプリや作品づくりの記録です。'}`];
  const book = readingEntries.find(b => file === `reading/notes/${b.slug}.html`);
  if (book) return [`${book.title}｜読書ノート — some clouds`, `${book.author}『${book.title}』の読書ノート。${book.start}に読み始めた本の、ページごとの気づきや学びを記録しています。`];
  const title = text(elements(doc,'title')[0]) || `${text(elements(doc,'h1').find(n => !n.hidden))} — some clouds`;
  const intro = elements(doc,'p').find(n => !n.hidden && text(n).length >= 20);
  const description = meta(doc,'description')[0]?.attrs.content || `${title}。${text(intro).slice(0,140)}`;
  if (!title.trim() || !description.trim()) throw new Error(`${file}: title / descriptionを設定してください`);
  return [title,description];
}
export function excerpt(markdown) {
  return markdown.replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/^[#>*\-]+\s*/gm,'').replace(/\s+/g,' ').trim().slice(0,150);
}
export function jsonLd(value) { return JSON.stringify(value).replaceAll('<','\\u003c'); }
async function localAsset(root, source, currentURL) {
  if (!source || source.startsWith('data:')) return null;
  const url = new URL(source,currentURL);
  if (!url.href.startsWith(SITE)) return null;
  const file = path.resolve(root,decodeURIComponent(url.pathname.slice(new URL(SITE).pathname.length)));
  if (!file.startsWith(path.resolve(root)+path.sep)) throw new Error('Asset outside site');
  return file;
}
export async function imageSize(file) {
  const bytes = await fs.readFile(file);
  if (bytes.length >= 24 && bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a') return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
  if (bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') {
    const kind=bytes.toString('ascii',12,16);
    if(kind==='VP8X')return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
    if(kind==='VP8 ')return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
    if(kind==='VP8L'){const n=bytes.readUInt32LE(21);return [(n&0x3fff)+1,((n>>>14)&0x3fff)+1];}
  }
  if(bytes[0]===255 && bytes[1]===216){
    let i=2;
    while(i+8<bytes.length){if(bytes[i]!==255){i++;continue;}const kind=bytes[i+1];if(kind===217||kind===218)break;
      const size=bytes.readUInt16BE(i+2);if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(kind))return [bytes.readUInt16BE(i+7),bytes.readUInt16BE(i+5)];if(size<2)break;i+=size+2;}
  }
  if(path.extname(file)==='.svg'){
    const svg=bytes.toString();const a=attributes(svg.match(/<svg\b[^>]*>/)?.[0] ?? '');
    if(a.viewbox){const box=a.viewbox.split(/[\s,]+/).map(Number);return [box[2],box[3]];}
    if(parseFloat(a.width)&&parseFloat(a.height))return [parseFloat(a.width),parseFloat(a.height)];
  }
  return null;
}
async function images(root, html, currentURL, file) {
  const tags = [...html.matchAll(/<img\b[^>]*>/gi)];
  for (const [original] of tags) {
    let tag=original;const a=attributes(tag);
    // Extract the existing 800KB inline logo byte-for-byte; do not redraw it.
    if(file==='about/index.html' && /^data:image\/png;base64,/.test(a.src ?? '')){
      await fs.mkdir(path.join(root,'assets/brand'),{recursive:true});
      await fs.writeFile(path.join(root,'assets/brand/k-project.png'),Buffer.from(a.src.split(',')[1],'base64'));
      tag=tag.replace(/src="[^"]*"/,'src="../assets/brand/k-project.png"');a.src='../assets/brand/k-project.png';
    }
    const asset=await localAsset(root,a.src,currentURL);
    if(asset && !(a.width && a.height) && !(a.class ?? '').split(' ').includes('cloud')){
      const size=await imageSize(asset);
      if(size){
        const width=a.height ? Math.round(Number(a.height)*size[0]/size[1]) : size[0];
        const height=a.width ? Math.round(Number(a.width)*size[1]/size[0]) : size[1];
        if(!a.width)tag=tag.replace(/>$/,` width="${width}">`);
        if(!a.height)tag=tag.replace(/>$/,` height="${height}">`);
      }
    }
    if(!a.decoding)tag=tag.replace(/>$/,' decoding="async">');
    // Below-the-fold character cards. Keep the first image eager and preserve every crop/style.
    if(file==='characters/index.html' && /character-image/.test(a.class ?? '') && !/\/kuumo\.png$/.test(a.src) && !a.loading)tag=tag.replace(/>$/,' loading="lazy">');
    if(a.alt==='' && !a['aria-hidden'])tag=tag.replace(/>$/,' aria-hidden="true">');
    html=html.replace(original,tag);
  }
  return html;
}
function lists(doc, url, file) {
  const groups = file==='characters/index.html' ? elements(doc,'article').filter(n=>(n.attrs.class ?? '').split(' ').includes('character-card'))
    : file==='shop/index.html' ? elements(doc,'article').filter(n=>(n.attrs.class ?? '').split(' ').includes('book'))
    : file==='apps/index.html' ? elements(doc,'a').filter(n=>n.attrs.class==='app-card-link') : [];
  return groups.map((n,i)=>{
    const h=elements(n).find(e=>/^h[23]$/.test(e.tag)&&!e.hidden);
    const link=elements(n,'a').find(e=>e.attrs.href);
    const img=elements(n,'img')[0];
    return {'@type':'ListItem',position:i+1,name:text(h),url:link ? new URL(link.attrs.href,url).href : `${url}#${n.attrs.id}`, ...(img ? {image:new URL(img.attrs.src,url).href}: {})};
  });
}
function structured(doc, url, title, description, file) {
  const graph=[{'@type':'WebSite','@id':`${SITE}#website`,url:SITE,name:'some clouds',inLanguage:'ja'},
    {'@type':file==='index.html'?'WebPage':(['apps/index.html','characters/index.html','shop/index.html','kokumo/index.html'].includes(file)?'CollectionPage':'WebPage'),'@id':`${url}#webpage`,url,name:title,description,inLanguage:'ja',isPartOf:{'@id':`${SITE}#website`}}];
  const items=lists(doc,url,file);if(items.length)graph.push({'@type':'ItemList',itemListElement:items});
  if(file==='apps/kokumo-log/index.html')graph.push({'@type':'WebApplication',name:'こくもログ',url:'https://kokumo-log.pages.dev/',applicationCategory:'LifestyleApplication',operatingSystem:'Web browser',isAccessibleForFree:true,description});
  if(file==='apps/kokumo-time/index.html')graph.push({'@type':'WebApplication',name:'こくもタイム',url:'https://kokumo-time.pages.dev/',applicationCategory:'ProductivityApplication',operatingSystem:'Web browser',isAccessibleForFree:true,description});
  return {'@context':'https://schema.org','@graph':graph};
}
function modified(root,file,developmentEntries,readingEntries) {
  const sources=[file];
  if(file==='development/index.html')sources.push('development/timeline','scripts/build-development.mjs');
  if(file==='development/journal/index.html')sources.push('development/journal','scripts/build-development.mjs');
  const entry=developmentEntries.find(e=>file===`development/journal/${e.year}/${e.slug}.html`);
  if(entry)sources.push(`development/journal/${entry.year}/${entry.date.slice(5,7)}/${entry.slug}.md`,'scripts/build-development.mjs');
  if(file==='reading/index.html'||readingEntries.some(e=>file===`reading/notes/${e.slug}.html`))sources.push('reading/books','scripts/build-reading.mjs');
  try { const d=execFileSync('git',['log','-1','--format=%cI','--',...sources],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();return /^\d{4}-\d{2}-\d{2}T/.test(d)?d:''; } catch {return '';}
}
export function renderSitemap(pages) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p=>`  <url><loc>${escape(p.url)}</loc>${p.lastmod?`<lastmod>${escape(p.lastmod)}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`;
}
export function renderFeed(entries) {
  const items=[...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(e=>{
    const url=new URL(`development/journal/${e.year}/${e.slug}.html`,SITE).href;
    return `<item><title>${escape(e.title)}</title><link>${escape(url)}</link><guid isPermaLink="true">${escape(url)}</guid><pubDate>${new Date(`${e.date}T00:00:00+09:00`).toUTCString()}</pubDate><description>${escape(excerpt(e.body))}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>some clouds 開発日記</title><link>${SITE}development/journal/</link><description>アプリや小さな作品づくりの記録</description><language>ja</language><atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>${items.join('')}</channel></rss>\n`;
}
export async function finalizeSEO({root=ROOT,developmentEntries=[],readingEntries=[]}={}) {
  const pages=[];
  for(const file of await discoverPages(root)){
    const full=path.join(root,file);let html=await fs.readFile(full,'utf8');let doc=parseHTML(html);
    if(noindex(doc))continue;
    const url=pageURL(file);const canonical=legacyCanonical(file) || url;
    const [title,description]=metadata(file,doc,developmentEntries,readingEntries);
    if(file==='books/index.html')html=html.replace(/<meta\b[^>]*http-equiv="refresh"[^>]*>/i,`<meta http-equiv="refresh" content="0;url=${canonical}">`);
    if(file==='characters/index.html'){
      html=html.replace(/(<article class="character-card")>/g,(all,prefix,offset)=>{
        const source=html.slice(offset).match(/<img[^>]*src="([^"]*)"/)?.[1] ?? '';
        return `${prefix} id="character-${path.basename(source,'.png')}">`;
      });
    }
    html=await images(root,html,url,file);doc=parseHTML(html);
    const ogImage=elements(doc,'img').find(n=>n.attrs.alt && !n.hidden && /\.(png|jpe?g|webp)$/i.test(n.attrs.src ?? ''))?.attrs.src;
    const imageURL=ogImage?new URL(ogImage,url).href:`${SITE}assets/ogp/ogp-top-20261005.png`;
    const managed=`<!-- seo:start -->\n<title>${escape(title)}</title>\n<meta name="description" content="${escape(description)}">\n<link rel="canonical" href="${canonical}">\n<meta property="og:title" content="${escape(title)}">\n<meta property="og:description" content="${escape(description)}">\n<meta property="og:url" content="${canonical}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="some clouds">\n<meta property="og:image" content="${imageURL}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${escape(title)}">\n<meta name="twitter:description" content="${escape(description)}">\n<meta name="twitter:image" content="${imageURL}">\n<link rel="alternate" type="application/rss+xml" title="some clouds 開発日記" href="${SITE}feed.xml">\n<script type="application/ld+json">${jsonLd(structured(doc,canonical,title,description,file))}</script>\n<!-- seo:end -->`;
    html=html.replace(/<head>([\s\S]*?)<\/head>/i,(_,head)=>{
      head=head.replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->\s*/g,'').replace(/<title\b[^>]*>[\s\S]*?<\/title>\s*/gi,'');
      head=head.replace(/<(meta|link)\b[^>]*>\s*/gi,(tag)=>{const a=attributes(tag);return (a.name==='description'||a.name?.startsWith('twitter:')||a.property?.startsWith('og:')||a.rel==='canonical'||(a.rel==='alternate'&&a.type==='application/rss+xml'))?'':tag;});
      return `<head>${head.trimEnd()}\n${managed}\n</head>`;
    });
    if(await fs.readFile(full,'utf8')!==html)await fs.writeFile(full,html);
    if(canonical===url)pages.push({file,url,lastmod:modified(root,file,developmentEntries,readingEntries)});
  }
  await fs.writeFile(path.join(root,'sitemap.xml'),renderSitemap(pages));
  await fs.writeFile(path.join(root,'feed.xml'),renderFeed(developmentEntries));
  console.log(`SEO updated: ${pages.length} canonical pages; ${Math.min(developmentEntries.length,30)} RSS entries.`);
  return pages;
}
