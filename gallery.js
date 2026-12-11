import {works, categories} from './works.js';
const main = document.querySelector('main');
const get = (key, fallback) => { try {return localStorage.getItem('spec-portfolio-'+key) || fallback} catch {return fallback} };
const set = (key, value) => {try {localStorage.setItem('spec-portfolio-'+key,value)} catch {}};
let lang = get('lang', navigator.language.startsWith('zh') ? 'zh' : 'en');
let layout = get('layout','grid');
let filter = 'all', homeY = 0, lastId = '', prevRoute = '';
const tr = (zh,en) => lang === 'zh' ? zh : en;
const t = words => tr(...words);
const number = w => String(works.indexOf(w)+1).padStart(2,'0');
const url = w => '#work/'+w.id;
const route = () => works.find(w => location.hash === url(w));
const demoUrl = w => './demos/'+w.demo;
const mediaTitle = (zh,en) => '<h2 class="section-title">'+tr(zh,en)+'</h2>';
function chrome(){
  document.documentElement.lang=tr('zh-CN','en');
  document.querySelector('.home-link').textContent=tr('作品','Work');
  const language=document.querySelector('#language'); language.textContent=tr('EN','中文');language.setAttribute('aria-label',tr('Switch to English','切换至中文'));
  document.querySelector('#top').textContent=tr('回到顶部 ↑','Back to top ↑');
  document.querySelector('#skip').textContent=tr('跳到作品','Skip to work');
}
function listBlock(){
  const filtered=works.filter(w=>filter==='all'||w.type===filter);
  const grid=layout==='grid';
  return '<div id="work-list" class="'+(grid?'gallery':'index')+'">'+filtered.map((w,i)=>{
    const img='<img src="./'+w.cover+'" alt="" decoding="async" '+(i>1?'loading="lazy"':'')+'>';
    const body='<span class="number">'+number(w)+'</span><h2>'+t(w.title)+'</h2><small>'+t(w.label)+'</small>';
    if(grid) return '<a class="card" data-id="'+w.id+'" href="'+url(w)+'"><div class="picture">'+img+'<span class="open-arrow" aria-hidden="true">↗</span></div><div class="caption">'+body+'</div></a>';
    return '<a class="index-row" data-id="'+w.id+'" href="'+url(w)+'"><span class="number">'+number(w)+'</span>'+img+'<h2>'+t(w.title)+'</h2><small>'+t(w.label)+'</small><span aria-hidden="true">↗</span></a>';
  }).join('')+'</div>';
}
function home(){
  const btn=(mode,zh,en,icon)=>'<button data-view="'+mode+'" aria-pressed="'+(layout===mode)+'" aria-label="'+tr(zh,en)+'"><span class="'+icon+'icon" aria-hidden="true">'+(mode==='grid'?'<i></i>'.repeat(4):'<i></i>'.repeat(3))+'</span><span class="view-label">'+tr(zh,en)+'</span></button>';
  main.innerHTML='<section class="hero"><h1>'+tr('作品选集','Selected work')+'<sup>('+works.length+')</sup></h1><p class="hero-copy">'+tr('从纸上的线条，到屏幕里可以游玩的世界。','Drawings on paper, stories on screen, and little worlds to play in.')+'</p></section><div class="bar"><nav class="filters" aria-label="'+tr('作品分类','Filter works')+'">'+Object.entries(categories).map(([id,label])=>'<button data-filter="'+id+'" aria-pressed="'+(filter===id)+'">'+t(label)+'</button>').join('')+'</nav><div class="view" role="group" aria-label="'+tr('浏览方式','Display mode')+'">'+btn('grid','画廊','Gallery','grid')+btn('list','目录','Index','list')+'</div></div>'+listBlock();
}
let activeFilm=0,bookPage=1;
function filmPlayer(w){
  const f=w.films[activeFilm];
  return '<section class="media-block"><div class="section-bar">'+mediaTitle('影像','Film')+'</div><div class="film-stage"><video controls playsinline preload="metadata" poster="./media/posters/'+f.id+'.webp" src="./media/film/'+f.id+'.mp4" aria-label="'+t(f.title)+'"></video></div>'+
  (w.films.length>1?'<div class="playlist" role="group" aria-label="'+tr('选择影片','Select film')+'">'+w.films.map((f,i)=>'<button data-film="'+i+'" aria-pressed="'+(i===activeFilm)+'">'+String(i+1).padStart(2,'0')+'　'+t(f.title)+'</button>').join('')+'</div>':'')+'</section>';
}
function book(w){
  return '<section class="media-block"><div class="section-bar">'+mediaTitle('图册','Book')+'<a class="text-link" target="_blank" rel="noopener" href="./media/books/'+w.id+'/book.pdf">'+tr('打开 PDF ↗','Open PDF ↗')+'</a></div><div class="reader"><img id="book-image" alt=""></div><div class="reader-controls"><button data-page="-1" aria-label="'+tr('上一页','Previous page')+'">←</button><select id="book-page" aria-label="'+tr('选择页码','Select page')+'">'+Array.from({length:w.book},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' / '+w.book+'</option>').join('')+'</select><button data-page="1" aria-label="'+tr('下一页','Next page')+'">→</button></div></section>';
}
function turnPage(w,n){
  bookPage=Math.min(w.book,Math.max(1,n));
  const img=document.querySelector('#book-image');
  img.src='./media/books/'+w.id+'/'+String(bookPage).padStart(2,'0')+'.webp';img.alt=t(w.title)+' · '+tr('第 '+bookPage+' 页','Page '+bookPage);
  document.querySelector('#book-page').value=bookPage;
  document.querySelector('[data-page="-1"]').disabled=bookPage===1;
  document.querySelector('[data-page="1"]').disabled=bookPage===w.book;
}
function detail(w){
  const next=works[(works.indexOf(w)+1)%works.length];
  const action=w.demo?'<p><a class="action" href="'+demoUrl(w)+'">'+t(w.action)+' <span aria-hidden="true">↗</span></a></p>':'';
  const hero='<img alt="'+t(w.title)+'" src="./'+w.cover+'">';
  const gallery=w.images?'<section class="stills">'+w.images.map(im=>'<figure class="still"><img loading="lazy" src="./'+im.src+'" alt="'+t(im.title)+'"><figcaption>'+t(im.title)+'</figcaption></figure>').join('')+'</section>':'';
  main.innerHTML='<a class="back" href="#">← '+tr('所有作品','All work')+'</a><section class="project-head"><div><div class="kicker"><span class="number">'+number(w)+' / '+String(works.length).padStart(2,'0')+'</span><span>'+t(w.label)+'</span></div><h1>'+t(w.title)+'</h1></div><div class="summary"><p>'+t(w.desc)+'</p>'+action+'</div></section>'+
  (w.demo?'<div class="stage"><a href="'+demoUrl(w)+'" aria-label="'+t(w.action)+'">'+hero+'</a></div>':!w.films||w.id==='wanju'?'<figure class="project-cover">'+hero+'</figure>':'')+
  (w.films?filmPlayer(w):'')+(w.book?book(w):'')+gallery+'<a class="next" href="'+url(next)+'"><span>'+tr('下一件作品','Next work')+'</span><span>'+t(next.title)+' →</span></a>';
  if(w.book)turnPage(w,bookPage);
}
function render(){
  chrome();const w=route();document.title=(w?t(w.title):tr('作品选集','Selected work'))+' — Spec Su';
  if(w)detail(w);else home();
}
main.addEventListener('click',e=>{
  const target=e.target.closest('button,a');
  if(!target)return;
  if(target.hasAttribute('data-filter')||target.hasAttribute('data-view')){
    if(target.dataset.filter)filter=target.dataset.filter;
    if(target.dataset.view){layout=target.dataset.view;set('layout',layout)}
    const attr=target.dataset.view?'data-view':'data-filter',value=target.getAttribute(attr);
    home();main.querySelector('['+attr+'="'+value+'"]').focus({preventScroll:true});
  }else if(target.hasAttribute('data-page'))turnPage(route(),bookPage+Number(target.dataset.page));
  else if(target.hasAttribute('data-film')){
    const w=route();activeFilm=Number(target.dataset.film);const f=w.films[activeFilm],v=main.querySelector('video');
    v.poster='./media/posters/'+f.id+'.webp';v.src='./media/film/'+f.id+'.mp4';v.setAttribute('aria-label',t(f.title));v.load();
    for(const b of main.querySelectorAll('[data-film]'))b.setAttribute('aria-pressed',String(b===target));
    v.play().catch(()=>{});
  }else if(target.matches('.card,.index-row')){homeY=scrollY;lastId=target.dataset.id}
});
main.addEventListener('change',e=>{if(e.target.id==='book-page')turnPage(route(),Number(e.target.value))});
document.querySelector('#language').onclick=()=>{
  const old=main.querySelector('video'),time=old?.currentTime||0,playing=old&&!old.paused;
  lang=lang==='zh'?'en':'zh';set('lang',lang);render();
  const v=main.querySelector('video');if(v&&time)v.addEventListener('loadedmetadata',()=>{v.currentTime=time;if(playing)v.play().catch(()=>{})},{once:true});
};
document.querySelector('#skip').onclick=e=>{e.preventDefault();main.focus();main.scrollIntoView()};
document.querySelector('#top').onclick=()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
window.addEventListener('hashchange',()=>{
  const w=route();activeFilm=0;bookPage=1;render();
  if(!w&&prevRoute&&lastId){const card=main.querySelector('[data-id="'+lastId+'"]');card?.focus({preventScroll:true});window.scrollTo(0,homeY)}
  else {main.focus({preventScroll:true});window.scrollTo(0,0)}
  prevRoute=w?.id||'';
});
prevRoute=route()?.id||'';render();
