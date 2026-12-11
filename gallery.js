import {works} from './works.js?v=cover-tone-1';
const main=document.querySelector('main'), menu=document.querySelector('#menu');
const categories={all:'All work',play:'Games',product:'Product design',motion:'Film',visual:'Art & space'};
const filters=document.querySelector('#filters');
filters.innerHTML=Object.entries(categories).map(([id,name])=>`<a href="#${id}" data-filter="${id}">${name}</a>`).join('');
let activeCategory='all', selectedFilm=0, pageNumber=1, lastWork='', homeY=0;
const workURL=w=>'#work/'+w.id;
const workRoute=()=>works.find(w=>location.hash===workURL(w));
function closeMenu(){document.body.classList.remove('menu-open');menu.setAttribute('aria-expanded','false');menu.textContent='Menu'}
menu.onclick=()=>{const open=document.body.classList.toggle('menu-open');menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'Close':'Menu'};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menu-open')){closeMenu();menu.focus()}});
document.querySelector('.sidebar').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus();main.scrollIntoView()};
const edition = w => w.assetVersion ? '?v='+encodeURIComponent(w.assetVersion) : '';
const coverYear = date => (date.match(/\b\d{4}\b/g) || []).join('–');
function grid(){
 const matches=works.filter(w=>activeCategory==='all'||w.type===activeCategory);
 return `<h1 class="sr">${categories[activeCategory]} by Spec Su</h1><div class="grid">${matches.map((w,i)=>`<a class="tile" data-id="${w.id}" href="${workURL(w)}"><img alt="" data-cover="${w.id}" src="./media/squares/${w.id}-480.webp${edition(w)}" srcset="./media/squares/${w.id}-480.webp${edition(w)} 480w, ./media/squares/${w.id}.webp${edition(w)} 900w" sizes="(max-width:700px) 48vw,(max-width:990px) 36vw,26vw" width="900" height="900" ${i===0?'fetchpriority="high"':'decoding="async"'} ${i<6?'':'loading="lazy"'}><span class="tile-info"><strong>${w.title}</strong><small>${coverYear(w.date)}</small></span></a>`).join('')}</div>`;
}
function films(w){
 const f=w.films[selectedFilm];
 return `<section class="block"><h2>Film${w.films.length>1?'s':''}</h2><video class="${w.id==='wanju'?'portrait-film':'wide-film'}" controls playsinline preload="metadata" poster="./media/posters/${f.id}.webp${edition(w)}" src="./media/film/${f.id}.mp4" aria-label="${f.title}"></video>${w.films.length>1?`<div class="playlist" aria-label="Select a film">${w.films.map((f,i)=>`<button data-film="${i}" aria-pressed="${i===selectedFilm}">${f.title}</button>`).join('')}</div>`:''}</section>`;
}
function book(w){
 return `<section class="block"><div class="section-head"><h2>Book</h2><a href="./media/books/${w.id}/book.pdf${edition(w)}" target="_blank" rel="noopener">Open PDF ↗</a></div><div class="book"><img id="page-image" alt=""></div><div class="pager"><button data-step="-1" aria-label="Previous page">←</button><select id="page" aria-label="Select a page">${Array.from({length:w.book},(_,i)=>`<option value="${i+1}">${i+1} / ${w.book}</option>`).join('')}</select><button data-step="1" aria-label="Next page">→</button></div></section>`;
}
function turn(w,n){
 pageNumber=Math.min(w.book,Math.max(1,n));const im=document.querySelector('#page-image');
 im.src=`./media/books/${w.id}/${String(pageNumber).padStart(2,'0')}.webp${edition(w)}`;im.alt=w.title+', page '+pageNumber;
 document.querySelector('#page').value=pageNumber;document.querySelector('[data-step="-1"]').disabled=pageNumber===1;document.querySelector('[data-step="1"]').disabled=pageNumber===w.book;
}
function detail(w){
 const series=works.filter(item=>activeCategory==='all'||item.type===activeCategory);const next=series.length>1?series[(series.indexOf(w)+1)%series.length]:works[(works.indexOf(w)+1)%works.length],demo=w.demo?'./demos/'+w.demo:'';
 const description=`<header class="work-head"><a class="back" href="#${activeCategory}">← Back to work</a><p class="meta"><span>${w.date}</span><span>${w.medium}</span></p><h1>${w.title}</h1><p class="description">${w.description}</p>${demo?`<div class="play-link"><a class="launch" href="${demo}">${w.action} ↗</a><p class="controls-note">${w.controls}</p></div>`:''}</header>`;
 const cover=`<img src="./media/squares/${w.id}.webp${edition(w)}" width="900" height="900" alt="${w.title}" class="lead-image" data-cover="${w.id}">`;
 const lead=!w.films||w.id==='wanju'?`<div class="lead">${demo?`<a href="${demo}" aria-label="${w.action}">${cover}</a>`:cover}</div>`:'';
 const stills=w.images?`<div class="stills">${w.images.map(im=>`<figure class="${im.layout || 'pair'}"><img loading="lazy" src="./${im.src}" alt="${im.title}"><figcaption>${im.title}</figcaption></figure>`).join('')}</div>`:'';
 const reader=w.book?book(w):'';
 const gallery=w.bookAfterImages?stills+reader:reader+stills;
 return (lead?'<div class="detail-intro">'+description+lead+'</div>':description)+gallery+(w.films?films(w):'')+`<a href="${workURL(next)}" class="next"><small>Next work</small><span>${next.title} →</span></a>`;
}
function render(){
 const w=workRoute();const key=location.hash.slice(1);if(!w)activeCategory=Object.hasOwn(categories,key)?key:'all';
 filters.querySelectorAll('a').forEach(a=>{if(a.dataset.filter===(w?w.type:activeCategory))a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
 document.title=(w?w.title:'Portfolio')+' — Spec Su';main.classList.toggle('detail',Boolean(w));main.innerHTML=w?detail(w):grid();if(w?.book)turn(w,pageNumber);
}
main.addEventListener('click',e=>{
 const a=e.target.closest('a,button');if(!a)return;
 if(a.matches('.tile')){lastWork=a.dataset.id;homeY=scrollY}
 if(a.hasAttribute('data-step'))turn(workRoute(),pageNumber+Number(a.dataset.step));
 if(a.hasAttribute('data-film')){selectedFilm=Number(a.dataset.film);const f=workRoute().films[selectedFilm],v=main.querySelector('video');v.poster='./media/posters/'+f.id+'.webp'+edition(workRoute());v.src='./media/film/'+f.id+'.mp4';v.setAttribute('aria-label',f.title);v.load();for(const btn of main.querySelectorAll('[data-film]'))btn.setAttribute('aria-pressed',String(a===btn));v.play().catch(()=>{})}
});
main.addEventListener('change',e=>{if(e.target.id==='page')turn(workRoute(),Number(e.target.value))});
let wasDetail=Boolean(workRoute());window.addEventListener('hashchange',()=>{closeMenu();pageNumber=1;selectedFilm=0;render();const detail=Boolean(workRoute());
 if(wasDetail&&!detail&&lastWork&&main.querySelector('[data-id="'+lastWork+'"]')){main.querySelector('[data-id="'+lastWork+'"]').focus({preventScroll:true});scrollTo(0,homeY)}else{main.focus({preventScroll:true});scrollTo(0,0)}wasDetail=detail;
});render();
