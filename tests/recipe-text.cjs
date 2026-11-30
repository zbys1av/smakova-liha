// Recipe = two optional free-text fields (ingredients, method): saved with the dish, inherited by
// versions, shown formatted in the dish card, always escaped.
const assert=require('node:assert/strict');
const {boot}=require('./sections.cjs');
const app=boot(),run=app.run;
const submit=data=>app.events.submit({target:{id:'dishForm',data},preventDefault(){}});
const base={name:'Тестова',category:'Десерт',description:'опис'};

// formatter: ingredients -> bullets, method -> numbered steps, "Title:" -> subheading, **bold**
const ing=run("formatRecipeLines('Тісто:\\n- 200 г борошна\\n* **2** яйця\\n\\nКрем:\\nсметана',false)");
assert.equal(ing,'<h4>Тісто</h4><ul><li>200 г борошна</li><li><strong>2</strong> яйця</li></ul><h4>Крем</h4><ul><li>сметана</li></ul>');
const steps=run("formatRecipeLines('1. Змішати\\nДодати яйця\\n3) Випікати 25 хв',true)");
assert.equal(steps,'<ol><li data-n="1" value="1">Змішати</li><li data-n="2" value="2">Додати яйця</li><li data-n="3" value="3">Випікати 25 хв</li></ol>');
assert.equal(run("formatRecipeLines('',true)"),'');
const evil=run("formatRecipeLines('<img src=x onerror=alert(1)>\\n<script>alert(2)</script>',false)");
assert.doesNotMatch(evil,/<img|<script/);assert.match(evil,/&lt;script&gt;/);

// the form has two separate, optional fields
run("ui.modal={type:'add'};render()");
const form=app.element.innerHTML;
assert.match(form,/id="dishIngredients"[^>]*name="recipeIngredients"/);
assert.match(form,/id="dishSteps"[^>]*name="recipeSteps"/);
assert.doesNotMatch(form,/name="recipeText"/);
for(const f of ['dishIngredients','dishSteps'])assert.doesNotMatch(form,new RegExp('id="'+f+'"[^>]*required'),'recipe fields are optional');

// a dish can be saved with none, one, or both
submit(base);
assert.equal(run('state.dishes.at(-1).recipeIngredients'),'');assert.equal(run('state.dishes.at(-1).recipeSteps'),'');
const id1=run('state.dishes.at(-1).id');
assert.doesNotMatch(run(`collectionDetail(dish(${JSON.stringify(id1)}))`),/class="recipe-text"/,'no recipe block when both empty');
run("ui.modal={type:'add'}");submit({...base,name:'Лише інгредієнти',recipeIngredients:'  мука\r\nяйця  '});
assert.equal(run('state.dishes.at(-1).recipeIngredients'),'мука\nяйця');assert.equal(run('state.dishes.at(-1).recipeSteps'),'');
let detail=run('collectionDetail(state.dishes.at(-1))');
assert.match(detail,/Інгредієнти/);assert.doesNotMatch(detail,/Приготування/);
run("ui.modal={type:'add'}");submit({...base,name:'Лише кроки',recipeSteps:'Змішати\nЗапекти'});
detail=run('collectionDetail(state.dishes.at(-1))');
assert.match(detail,/Приготування/);assert.doesNotMatch(detail,/<h3>Інгредієнти/);assert.match(detail,/<ol><li data-n="1"/);
run("ui.modal={type:'add'}");submit({...base,name:'Обидва',recipeIngredients:'борошно',recipeSteps:'1. Змішати\n2. Запекти'});
const id=run('state.dishes.at(-1).id');
detail=run(`collectionDetail(dish(${JSON.stringify(id)}))`);
assert.match(detail,/class="recipe-text"/);assert.match(detail,/<ul><li>борошно<\/li><\/ul>/);assert.match(detail,/<ol><li data-n="1"/);
assert.equal(run("state.dishes.filter(d=>d.recipeIngredients||d.recipeSteps).length"),3,'other dishes untouched');

// edit shows current values, changes and clears them
run(`ui.modal={type:'edit',id:${JSON.stringify(id)}};render()`);
assert.match(app.element.innerHTML,/>борошно<\/textarea>/);
submit({...base,name:'Обидва',recipeIngredients:'борошно, цукор',recipeSteps:''});
assert.equal(run(`dish(${JSON.stringify(id)}).recipeIngredients`),'борошно, цукор');assert.equal(run(`dish(${JSON.stringify(id)}).recipeSteps`),'');

// a new version starts from the parent's recipe and may change it
run(`ui.modal={type:'edit',id:${JSON.stringify(id)}}`);submit({...base,name:'Обидва',recipeIngredients:'основа',recipeSteps:'крок'});
run(`recipeAction('recipeNew',{dataset:{id:${JSON.stringify(id)}}})`);
const vform=run('renderModal()');assert.match(vform,/>основа<\/textarea>/);assert.match(vform,/>крок<\/textarea>/);
submit({...base,name:'Обидва',recipeVersionName:'v2',recipeIngredients:'основа + сіль',recipeSteps:'крок'});
assert.equal(run('state.dishes.at(-1).recipeIngredients'),'основа + сіль');
assert.equal(run(`dish(${JSON.stringify(id)}).recipeIngredients`),'основа','parent keeps its own text');

// search covers every written field, all words must match, stems tolerate word endings
run("ui.modal={type:'add'}");submit({name:'Борщ',category:'Перше',description:'густий',recipeIngredients:'буряк\nкартопля\nсметана',recipeSteps:'Варити годину',tasteCustom:'димне'});
const found=q=>{app.ctx.q=q;return run("ui.search=q;state.dishes.filter(matchesSearch).map(d=>d.name)")};
assert.ok(found('картопля').includes('Борщ'),'ingredient is searchable');
assert.ok(found('картоплі').includes('Борщ'),'word endings are tolerated');
assert.ok(found('варити годину').includes('Борщ'),'method text is searchable');
assert.ok(found('димне').includes('Борщ'),'custom taste tags are searchable');
assert.ok(found('густий борщ').includes('Борщ'),'words may come from different fields');
assert.ok(!found('картопля ананас').includes('Борщ'),'every word must match');
assert.ok(found('картопля').length>1,'seed descriptions mentioning potatoes are found too');
assert.equal(found('').length,run('state.dishes.length'),'empty query shows everything');
assert.ok(found('БОРЩ').includes('Борщ'),'case-insensitive');
run("ui.search='';state.dishes.pop()");

// persists through cloud snapshot / reload; Worker-side validation accepts it
const backup=JSON.parse(run('JSON.stringify(cloudSnapshot())'));
const other=boot(backup);
assert.equal(other.run('state.dishes.at(-1).recipeIngredients'),'основа + сіль');
assert.equal(other.run('validState('+JSON.stringify(backup)+')'),true);

// clicking outside only closes the read-only card, never a form
app.ctx.backdropClick=()=>{const fn=app.eventsAll.click.at(-1);fn({target:{id:'modalBackdrop',closest:()=>null}})};
for(const type of ['edit','add','createVersion']){run(`ui.modal={type:'${type}',id:${JSON.stringify(id)}}`);app.ctx.backdropClick();assert.equal(run('ui.modal?.type'),type,type+' stays open')}
run(`ui.modal={type:'detail',id:${JSON.stringify(id)}}`);app.ctx.backdropClick();assert.equal(run('ui.modal'),null,'read-only card closes on outside click');
console.log('PASS: ingredients + method fields (optional), formatting, escaping, save/edit/clear, versions, detail card, cloud round-trip, backdrop never closes a form, full-text search');
