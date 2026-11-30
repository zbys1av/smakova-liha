const COLLECTION_PAGES=['dishes','rankings','settings'];
let collectionMode='taste',collectionOrigin='all',collectionCategory='all';
function collectionText(uk,en){return window.SMAKOVA_UI.getLang?.()==='en'?en:uk}
function collectionNav(){return COLLECTION_PAGES.map(p=>{const labels={dishes:['Страви','Dishes'],rankings:['Рейтинги','Rankings'],settings:['Налаштування','Settings']};return `<button data-page="${p}" title="${collectionText(...labels[p])}" aria-label="${collectionText(...labels[p])}" ${p===ui.page?'aria-current="page"':''} class="nav-button ${ui.page===p?'active':''}"><span class="nav-ico">${eIcon(p==='rankings'?'leaderboard':p)}</span><span class="nav-text">${collectionText(...labels[p])}</span></button>`}).join('')}
function formatRecipeLines(text,ordered){
 const out=[],tag=ordered?'ol':'ul';let items=[],n=0;
 const inline=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
 const flush=()=>{if(items.length){out.push('<'+tag+'>'+items.join('')+'</'+tag+'>');items=[]}};
 for(const raw of String(text||'').replace(/\r\n?/g,'\n').split('\n')){
  const line=raw.trim();if(!line)continue;
  let m;
  if((m=line.match(/^#{1,3}\s*(.+)$/))||(m=line.match(/^([^.!?]{1,60}):$/))){flush();n=0;out.push('<h4>'+inline(m[1].replace(/:$/,''))+'</h4>');continue}
  const body=line.replace(ordered?/^(?:\d{1,3}[.)]|[-*\u2022])\s*/:/^[-*\u2022]\s+/,'');
  n++;items.push(ordered?'<li data-n="'+n+'" value="'+n+'">'+inline(body)+'</li>':'<li>'+inline(body)+'</li>');
 }
 flush();return out.join('');
}
function recipeTextSection(d){const ing=String(d?.recipeIngredients||'').trim(),steps=String(d?.recipeSteps||'').trim();if(!ing&&!steps)return '';return `<section class="recipe-text" data-no-translate><h2>${collectionText('Рецепт','Recipe')}</h2>${ing?`<div class="recipe-part"><h3>${collectionText('Інгредієнти','Ingredients')}</h3>${formatRecipeLines(ing,false)}</div>`:''}${steps?`<div class="recipe-part"><h3>${collectionText('Приготування','Method')}</h3>${formatRecipeLines(steps,true)}</div>`:''}</section>`}
// Versions and tastings stay collapsed by default; once opened they stay open for that dish while its versions are browsed.
let cdVersionsOpen=null;
document.addEventListener('toggle',e=>{const el=e.target;if(el.classList?.contains('cd-more'))cdVersionsOpen=el.open?el.dataset.root:null},true);
function collectionDetail(d){
 if(!d)return '';
 const a=d.assessment||{},origin=a.origin||foodMode,score=tasteScore(a.taste),items=ratingDetails({...a,origin}),note=practicalNote({...a,origin}),calc=calculatedRating(a,origin);
 const tags=mergeTaste(Array.isArray(d.tasteTags)?d.tasteTags:[],d.tasteCustom||(!d.tasteTags?.length?d.taste:'')),hasPhoto=photoList(d).length>0,versions=recipeVersions(d);
 return `<div class="modal-backdrop" id="modalBackdrop"><article class="modal collection-detail cd" role="dialog" aria-modal="true" aria-labelledby="detailTitle" data-no-translate>
<div class="cd-hero${hasPhoto?' has-photo':''}">${renderDishIcon(d)}<button class="collection-close" data-action="closeModal" aria-label="${collectionText('Закрити','Close')}">✕</button>${score!==null?`<div class="cd-score tone-${scoreTone(score)}"><strong>${score}</strong><span>/10</span><em>${tasteCaption(score)}</em></div>`:''}</div>
<div class="cd-body">
<div class="cd-kicker"><span>${esc(d.category)}</span><span>${origin==='home'?collectionText('Домашня','Home cooking'):collectionText('Ресторанна','Dining out')}</span></div>
<h1 id="detailTitle">${esc(d.name)} ${cuisineFlag(d)}</h1>
${origin==='restaurant'?venueInfo(d):''}
${items.length?`<div class="cd-facts">${items.map(([label,value])=>`<span class="cd-fact"><i>${esc(label)}</i><b>${esc(value)}</b></span>`).join('')}</div>`:''}
${note?`<p class="cd-note">${esc(note)}</p>`:''}
${d.description?`<p class="collection-description">${esc(d.description)}</p>`:''}
${tags.length?`<div class="cd-tags">${tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}
${calc?`<details class="cd-factors"><summary>${collectionText('Математична оцінка','Calculated score')} <b>${calculatedLabel(a,origin)}</b></summary><p>${esc(calculatedFactors(a,origin))}</p></details>`:''}
${recipeTextSection(d)}
${photoGallery(d)}
<details class="cd-more" data-root="${esc(recipeRoot(d).id)}" ${cdVersionsOpen===recipeRoot(d).id?'open':''}><summary>${collectionText('Версії та дегустації','Versions and tastings')} · ${versions.length}</summary>${recipeDetail(d)}</details>
</div>
<div class="cd-actions"><button class="button secondary" data-action="closeModal">${collectionText('Закрити','Close')}</button><button class="button primary" data-action="editDish" data-id="${esc(d.id)}">${collectionText('Редагувати','Edit')}</button></div>
</article></div>`}
function collectionRankings(){
 const leaguesNow={...leagues,[foodMode]:state};const entries=Object.entries(leaguesNow).flatMap(([league,s])=>s.dishes.filter(d=>!d.archived).map(d=>({d,league,origin:d.assessment?.origin||league,a:d.assessment||{}})));
 const cats=[...new Set(entries.map(x=>x.d.category))].sort((a,b)=>a.localeCompare(b));
 const vals={good:0,fair:1,poor:2},again={yes:0,maybe:1,no:2};
 const modes=[['taste','За смаком','Taste'],['value','За цінністю','Value'],['practical','За практичністю','Practicality'],['again','Повторити','Again']];
 const filtered=entries.filter(x=>(collectionOrigin==='all'||x.origin===collectionOrigin)&&(collectionCategory==='all'||x.d.category===collectionCategory)).filter(x=>collectionMode==='taste'?tasteScore(x.a.taste)!==null:collectionMode==='value'?x.origin==='restaurant'&&x.a.restaurant?.value in vals:collectionMode==='again'?x.a[x.origin]?.again in again:x.origin==='home'&&['cost','difficulty','time','again'].every(k=>x.a.home?.[k]));
 const key=x=>{const a=x.a,p=a[x.origin]||{};if(collectionMode==='taste')return [-tasteScore(a.taste)];if(collectionMode==='value')return [vals[p.value],-(tasteScore(a.taste)??-1)];if(collectionMode==='again')return [again[p.again],-(tasteScore(a.taste)??-1)];return [({yes:0,maybe:1,no:2})[p.again],({cheap:0,moderate:1,expensive:2})[p.cost],({easy:0,medium:1,hard:2})[p.difficulty],({quick:0,medium:1,long:2})[p.time],-(tasteScore(a.taste)??-1)]};
 filtered.sort((a,b)=>{const x=key(a),y=key(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return a.d.name.localeCompare(b.d.name)});
 const caption=collectionMode==='practical'?collectionText('Порядок: бажання повторити, вартість, складність, час; потім смак. Показано страви із заповненими чотирма параметрами.','Order: repeat, cost, difficulty, time, then taste. All four practical fields are required.'):collectionText('Оцінки без заповнених даних не включаються.','Dishes without the relevant information are excluded.');
 return `<div data-no-translate><div class="eyebrow">${collectionText('ОСОБИСТІ ВПОДОБАННЯ','PERSONAL FAVORITES')}</div><h1 class="page-title">${collectionText('Рейтинги.','Rankings.')}</h1><p class="page-desc">${caption}</p><div class="collection-tabs">${modes.map(([id,uk,en])=>`<button data-collection-mode="${id}" aria-pressed="${collectionMode===id}">${collectionText(uk,en)}</button>`).join('')}</div><div class="controls collection-filters"><select class="select" id="collectionOrigin" aria-label="${collectionText('Походження','Origin')}">${[['all','Усі страви','All dishes'],['home','Домашня','Home cooking'],['restaurant','Ресторанна','Dining out']].map(([id,uk,en])=>`<option value="${id}" ${collectionOrigin===id?'selected':''}>${collectionText(uk,en)}</option>`).join('')}</select><select class="select" id="collectionCategory" aria-label="${collectionText('Категорія','Category')}"><option value="all">${collectionText('Усі категорії','All categories')}</option>${cats.map(c=>`<option value="${esc(c)}" ${collectionCategory===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div><div class="collection-list">${filtered.map((x,i)=>{const a=x.a,p=a[x.origin]||{},score=tasteScore(a.taste);const details=ratingDetails({...a,origin:x.origin});const relevant=collectionMode==='value'?details.filter(([l])=>[ratingText('Ціна','Price'),ratingLabel('restaurant','portion')].includes(l)):details;const primary=collectionMode==='taste'?`${score} / 10`:collectionMode==='value'?ratingText(...({good:['Вигідно','Good value'],fair:['Справедливо','Fair value'],poor:['Невигідно','Poor value']}[p.value])):collectionMode==='again'?ratingText(...({yes:['Так','Yes'],maybe:['Можливо','Maybe'],no:['Ні','No']}[p.again])):ratingText('Практична','Practical');return `<article class="collection-row"><span class="collection-place">${i+1}</span><div><strong>${esc(x.d.name)}</strong> ${cuisineFlag(x.d)}<div class="collection-meta">${esc(x.d.category)} · ${x.origin==='home'?collectionText('Домашня','Home'):collectionText('Ресторанна','Dining out')}${score!==null&&collectionMode!=='taste'?` · ${score}/10`:''}</div>${relevant.length?`<div class="collection-meta">${relevant.map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')}</div>`:''}</div><b>${esc(primary)}</b></article>`}).join('')||`<div class="empty">${collectionText('Поки немає страв із потрібними даними.','No dishes have the required information yet.')}</div>`}</div></div>`;
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-collection-mode]');if(button){collectionMode=button.dataset.collectionMode;render()}});
document.addEventListener('change',e=>{if(e.target.id==='collectionOrigin'){collectionOrigin=e.target.value;render()}if(e.target.id==='collectionCategory'){collectionCategory=e.target.value;render()}});
