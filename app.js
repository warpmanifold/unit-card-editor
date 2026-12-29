{
const $=i=>document.getElementById(i), FACTIONS=['Human','Alien','Natural'], KINDS=['','Reaction','Response','Passive'], MAX=5;
const SIZES={Small:'330px',Medium:'540px',Large:'820px'};
const STATS=[['health','Health'],['armor','Armor'],['move','Move'],['respawn','Respawn']];
// base: what GitHub holds, id -> {card, sha}. cards: what is on screen. The id is the file name without .yaml.
const cards=new Map(), base=new Map(), clash=new Set();
let live=false, readOnly=false, failed='', busy='', saving=false, one=null, undoS=[], redoS=[], head='', unread=[];
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('uce-'+k);localStorage.setItem('uce-'+k,v)}catch{return null}};
let filter=pref('filter')||'All', size=SIZES[pref('size')]?pref('size'):'Medium';

const h=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const k in props){const v=props[k];if(v===undefined||v===false)continue;if(k==='on')for(const n in v)e.addEventListener(n,v[n]);else if(k==='class')e.className=v;else e.setAttribute(k,v===true?'':v)}e.append(...kids.filter(k=>k!=null&&k!==false));return e};
const s=v=>v==null?'':String(v);
// one fixed shape, whatever order or types the store returns
const norm=c=>({name:s(c.name),points:s(c.points),faction:s(c.faction),role:s(c.role),art:s(c.art),health:s(c.health),armor:s(c.armor),move:s(c.move),respawn:s(c.respawn),version:s(c.version),extra:c.extra&&typeof c.extra==='object'?c.extra:{},
  abilities:(Array.isArray(c.abilities)?c.abilities:[]).map(a=>({kind:s(a.kind),name:s(a.name),costs:(a.costs||[]).map(s),nums:(a.nums||[]).map(n=>({label:s(n.label),value:s(n.value)})),text:s(a.text)}))});
const J=JSON.stringify, same=(a,b)=>J(a)===J(b), copy=c=>JSON.parse(J(c));
const content=c=>{const x=tidy(copy(c));return x};
const tidy=c=>{for(const k in c)if(typeof c[k]==='string')c[k]=c[k].trim();for(const a of c.abilities){a.name=a.name.trim();a.text=a.text.trim();a.costs=a.costs.map(x=>x.trim()).filter(Boolean);a.nums=a.nums.map(n=>({label:n.label.trim(),value:n.value.trim()})).filter(n=>n.label||n.value)}return c};
const get=(c,p)=>p.split('.').reduce((o,k)=>o?.[k],c);
const put=(c,p,v)=>{const ks=p.split('.'),l=ks.pop();ks.reduce((o,k)=>o[k],c)[l]=v};
const activeField=()=>document.activeElement?.closest?.('.e');
const activeId=()=>activeField()?.closest('.unit')?.dataset.id;

/* ---- history and saving ---- */
function change(id,after,key=null){
  const before=cards.has(id)?copy(cards.get(id)):null;
  if(same(before,after))return;
  const last=undoS.at(-1),now=Date.now();
  if(key&&last&&last.id===id&&last.key===key&&now-last.t<1500){last.after=copy(after);last.t=now}
  else undoS.push({id,before,after:after&&copy(after),key,t:now});
  if(undoS.length>300)undoS.shift();
  redoS=[];apply(id,after);
}
function apply(id,c){if(c)cards.set(id,copy(c));else cards.delete(id);keepDrafts();chrome()}
function travel(from,to,k){
  document.activeElement?.blur?.();
  const x=from.pop();if(!x)return;to.push(x);x.key=null;
  apply(x.id,x[k]);if(one&&!cards.has(one))one=null;drawAll();
  document.querySelector(`.unit[data-id="${CSS.escape(x.id)}"]`)?.scrollIntoView({block:'nearest'});
}

/* ---- drawing ---- */
function field(tag,cls,id,p,v,label,ph=''){
  const e=h(tag,{class:cls+' e','data-p':p,'data-ph':ph,'aria-label':label});e.textContent=v;
  if(live&&!readOnly){e.setAttribute('role','textbox');e.spellcheck=p.endsWith('text');e.contentEditable='true';try{e.contentEditable='plaintext-only'}catch{}}
  return e;
}
function drawCard(id,c,focusP){
  const f=(t,k,p,v,l,ph)=>field(t,k,id,p,v,l,ph);
  const isNum=c.points.length<3;
  const pick=h('b',{class:'e','data-p':'faction',role:'button',tabindex:live&&!readOnly?0:undefined,'aria-label':'Faction'});pick.textContent=c.faction;
  const n=c.abilities.length;
  return h('div',{class:'card '+(FACTIONS.includes(c.faction)?c.faction.toLowerCase():'')+(n>=5?' five':'')},
    h('div',{class:'header'},f('div','name','name',c.name,'Unit name','Unit name'),h('div',{class:'points'},f(isNum?'b':'span',isNum?'':'word','points',c.points,'Points','0'),isNum?'points':null)),
    h('div',{class:'art'},'Art'),
    h('div',{class:'strip'},h('div',{class:'role'},pick,f('span','','role',c.role,'Role','Role')),
      ...STATS.filter(([k])=>k!=='respawn'||c.respawn||focusP==='respawn').map(([k,l])=>h('div',{class:'stat'},h('span',{},l),f('b','',k,c[k],l,'0')))),
    h('div',{class:'abilities'},...c.abilities.map((a,i)=>{const p='abilities.'+i+'.',showText=a.text||focusP===p+'text';
      return h('div',{class:'ability'+((i>>1)===((n-1)>>1)?' last':''),'data-i':i},
        h('div',{class:'line'},a.kind?h('span',{class:'kind'},a.kind):null,f('span','aname',p+'name',a.name,'Ability name','Ability name'),
          a.nums.length?h('span',{class:'nums'},...a.nums.map((x,j)=>h('span',{},f('span','',p+`nums.${j}.label`,x.label,'Number label','Label'),f('b','',p+`nums.${j}.value`,x.value,x.label||'Number','0')))):null),
        a.costs.length||showText?h('div',{class:'text'},...a.costs.map((x,j)=>f('span','cost',p+'costs.'+j,x,'Cost','Cost')),showText?f('span','',p+'text',a.text,'Rules text','Rules text'):null):null)})),
    f('div','version','version',c.version,'Version','Version'));
}
function drawUnit(id){
  const c=cards.get(id);
  return h('article',{class:'unit','data-id':id,'aria-label':c.name},h('div',{class:'frame'},drawCard(id,c)),
    h('div',{class:'bar'},h('span',{class:'note'}),h('button',{'data-act':'ability'},'Add ability'),
      one?h('button',{'data-act':'duplicate'},'Duplicate'):null,one?h('button',{'data-act':'delete'},'Delete unit'):null,
      one?null:h('button',{'data-act':'open'},'Enlarge')),
    one?h('div',{class:'diff'}):null);
}
const unitEl=id=>document.querySelector(`.unit[data-id="${CSS.escape(id)}"]`);
function redraw(id,focusP,sel){
  const u=unitEl(id),c=cards.get(id);if(!u||!c)return;
  swapping=true;u.querySelector('.frame').replaceChildren(drawCard(id,c,focusP));swapping=false;
  notes(id);
  const e=focusP&&u.querySelector(`[data-p="${focusP}"]`);
  if(e){e.focus({preventScroll:true});if(e.isContentEditable){const r=document.createRange();r.selectNodeContents(e);if(!sel)r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}tools(e)}else if(focusP)tools(null);
}
let swapping=false;
const sorted=()=>[...cards].sort((a,b)=>(a[1].name!=='Basic Unit')-(b[1].name!=='Basic Unit')||(a[1].points==='Minion')-(b[1].points==='Minion')||a[1].name.localeCompare(b[1].name));
const groupOf=c=>FACTIONS.includes(c.faction)?c.faction:'Other';
const shown=()=>['Human','Alien','Natural','Other'].flatMap(g=>filter==='All'||filter===g?sorted().filter(([,c])=>groupOf(c)===g).map(([id])=>id):[]);
function drawAll(){
  document.body.classList.toggle('one',!!one);
  document.documentElement.style.setProperty('--w',SIZES[size]);
  const list=$('list');swapping=true;
  if(one)list.replaceChildren(h('div',{class:'grid'},drawUnit(one)));
  else list.replaceChildren(...[...FACTIONS,'Other'].filter(g=>filter==='All'||filter===g).map(g=>{
    const ids=sorted().filter(([,c])=>groupOf(c)===g).map(([id])=>id);
    if(g==='Other'&&!ids.length||!live&&!ids.length)return null;
    return h('section',{},h('div',{class:'sh'},h('h2',{},g),g!=='Other'&&live&&!readOnly?h('button',{'data-new':g},'Add unit'):null),
      ids.length?h('div',{class:'grid'},...ids.map(drawUnit)):h('p',{class:'empty'},'No units yet.'))}).filter(Boolean));
  swapping=false;cards.forEach((_,id)=>notes(id));chrome();
}
function problems(id,c,u){
  const out=[],card=u.querySelector('.card');
  const ab=card.querySelector('.abilities');
  if(ab.scrollHeight>ab.clientHeight+2)out.push('Too much text: the bottom is cut off');
  if([...card.querySelectorAll('.header,.line,.strip')].some(e=>e.scrollWidth>e.clientWidth+2))out.push('A line is too wide');
  if(!c.name||!c.points||!c.role||!c.health||!c.armor||!c.move)out.push('A name, role or stat is empty');
  if(c.abilities.some(a=>!a.name))out.push('An ability has no name');
  if(c.abilities.some(a=>a.nums.some(n=>!n.label!==!n.value)))out.push('A number is missing its label or value');
  if([...cards].some(([i,x])=>i!==id&&x.name.trim().toLowerCase()===c.name.trim().toLowerCase()))out.push('Another unit has this name');
  return out;
}
const flat=c=>{const o={Name:c.name,Points:c.points,Faction:c.faction,Role:c.role,Health:c.health,Armor:c.armor,Move:c.move,Respawn:c.respawn,Version:c.version};
  c.abilities.forEach((a,i)=>{o['Ability '+(i+1)]=[(a.kind?a.kind+': ':'')+a.name,a.costs.join(', '),a.nums.map(n=>n.label+' '+n.value).join(', '),a.text].filter(Boolean).join('. ')});return o};
const isChanged=id=>{const b=base.get(id),c=cards.get(id);return b&&c?!same(content(c),content(b.card)):!!b!==!!c};
const changedIds=()=>[...new Set([...cards.keys(),...base.keys()])].filter(isChanged);
function notes(id){
  const u=unitEl(id),c=cards.get(id);if(!u||!c)return;
  const n=u.querySelector('.note'),p=problems(id,c,u);
  n.classList.toggle('bad',!!p.length);
  n.textContent=p[0]||(!base.has(id)?'New unit, not saved':isChanged(id)?'Changed, not saved':'');
  u.querySelector('.clash')?.remove();
  if(clash.has(id))u.querySelector('.bar').after(h('div',{class:'clash'},'This unit was also changed on GitHub since you started editing it.',h('button',{'data-act':'mine'},'Keep my version'),h('button',{'data-act':'theirs'},'Use the GitHub version')));
  const b=u.querySelector('[data-act=ability]');b.disabled=!live||readOnly||c.abilities.length>=MAX;b.title=c.abilities.length>=MAX?'The card layout holds five abilities':'';
  const d=u.querySelector('.diff');
  if(d){const rows=[];if(base.has(id)){const a=flat(content(base.get(id).card)),z=flat(content(c));for(const k of new Set([...Object.keys(a),...Object.keys(z)]))if((a[k]||'')!==(z[k]||''))rows.push(h('li',{},k+': ',h('s',{},a[k]||'none'),' → '+(z[k]||'none')))}
    d.replaceChildren(...(rows.length?[h('h3',{},'Changes not saved to GitHub yet'),h('ul',{},...rows),h('p',{},h('button',{'data-act':'revert'},'Go back to the saved version'))]:[]))}
}
function chrome(){
  const st=$('status'),n=changedIds().length;st.classList.toggle('bad',!!failed||!!clash.size);
  st.textContent=failed||busy||(clash.size?(clash.size===1?'1 unit needs':clash.size+' units need')+' a choice':!live?'':n?n+(n===1?' unit':' units')+' not saved':'Saved');
  $('save').disabled=!live||readOnly||saving||!n||!!clash.size;
  $('undo').disabled=!undoS.length||saving;$('redo').disabled=!redoS.length||saving;
  $('filter').hidden=$('size').hidden=!!one;$('oneNav').hidden=!one;
  for(const b of $('filter').children)b.setAttribute('aria-pressed',b.textContent===filter);
  for(const b of $('size').children)b.setAttribute('aria-pressed',b.textContent===size);
  $('repo').textContent=!live?'':(readOnly?'You can view these cards but not save changes.':'Click anything on a card to change it. Changes stay in this browser until you press Save to GitHub.')+(unread.length?' Could not read: '+unread.join(', ')+'. These files are left alone.':'');
}

/* ---- tools for the field being edited ---- */
const steppable=(p,v)=>/\d/.test(v)&&/^(points|health|armor|move|respawn)$|\.value$|\.costs\.\d+$/.test(p);
function stepped(p,v,d){
  const min=/costs/.test(p)?1:0;
  return v.replace(/\d+/,x=>Math.max(min,+x+d)).replace(/^(\d+) cards?$/i,(_,x)=>x+(x==='1'?' card':' cards'));
}
function step(id,p,d){const c=copy(cards.get(id)),v=get(c,p);if(!steppable(p,v))return;put(c,p,stepped(p,v,d));change(id,c,p+'#');redraw(id,p)}
function tools(e){
  document.querySelectorAll('.tools').forEach(t=>t.remove());
  if(!e||!live||readOnly)return;
  const u=e.closest('.unit'),id=u.dataset.id,p=e.dataset.p,c=cards.get(id),out=[];
  const B=(t,fn,o={})=>h('button',{type:'button','aria-pressed':o.on===undefined?undefined:s(o.on),disabled:o.off,'aria-label':o.label,on:{click:fn}},t);
  const edit=(fn,fp=p,sel)=>()=>{const x=copy(cards.get(id));fn(x);change(id,x);redraw(id,fp,sel)};
  if(steppable(p,get(c,p)))out.push(h('div',{class:'set'},B('−',()=>step(id,p,-1),{label:'Lower'}),B('+',()=>step(id,p,1),{label:'Raise'})));
  if(p==='faction')out.push(h('div',{class:'set'},...FACTIONS.map(f=>B(f,()=>{const x=copy(cards.get(id));x.faction=f;change(id,x);drawAll();redraw(id,p)},{on:c.faction===f}))));
  if(p==='points')out.push(h('div',{class:'set'},B('Costs points',edit(x=>x.points='2'),{on:c.points.length<3}),B('Minion',edit(x=>x.points='Minion'),{on:c.points==='Minion'})));
  if(STATS.some(([k])=>k===p))out.push(c.respawn?B('Remove respawn',edit(x=>x.respawn='','move')):B('Add respawn',edit(x=>x.respawn='1','respawn',true)));
  const m=p.match(/^abilities\.(\d+)\./);
  if(m){const i=+m[1],q=`abilities.${i}.`,a=c.abilities[i],to=j=>p.replace(/\d+/,j);
    out.push(h('div',{class:'set'},...KINDS.map(k=>B(k||'Normal',edit(x=>x.abilities[i].kind=k),{on:a.kind===k}))));
    const card=a.costs.some(x=>/card/i.test(x)),rec=a.costs.some(x=>/recovery/i.test(x));
    out.push(B('Add cost',edit(x=>x.abilities[i].costs.push(!card?'1 card':!rec?'recovery 1':''),q+'costs.'+a.costs.length,true)));
    const has=l=>a.nums.some(x=>x.label===l);
    out.push(B('Add number',edit(x=>x.abilities[i].nums.push({label:!has('Damage')?'Damage':!has('Range')?'Range':'',value:'1'}),q+`nums.${a.nums.length}.`+(has('Damage')&&has('Range')?'label':'value'),true)));
    if(!a.text)out.push(B('Add text',()=>redraw(id,q+'text')));
    const cm=p.match(/costs\.(\d+)$/),nm=p.match(/nums\.(\d+)\./);
    if(cm)out.push(B('Remove cost',edit(x=>x.abilities[i].costs.splice(+cm[1],1),q+'name')));
    if(nm)out.push(B('Remove number',edit(x=>x.abilities[i].nums.splice(+nm[1],1),q+'name')));
    const mv=j=>edit(x=>{const l=x.abilities;[l[i],l[j]]=[l[j],l[i]]},to(j));
    out.push(h('div',{class:'set'},B('Move back',mv(i-1),{off:i===0}),B('Move on',mv(i+1),{off:i===c.abilities.length-1})));
    out.push(B('Remove ability',()=>{const x=copy(cards.get(id));x.abilities.splice(i,1);change(id,x);redraw(id);tools(null)}));
  }
  if(!out.length)return;
  const t=h('div',{class:'tools',role:'toolbar','aria-label':'Edit this field',on:{pointerdown:ev=>ev.preventDefault(),mousedown:ev=>ev.preventDefault()}},...out);
  const bar=u.querySelector('.bar');u.append(t);t.style.top=bar.offsetTop+'px';t.style.marginTop='4px';
}

/* ---- events ---- */
const list=$('list');
const clean=(p,v)=>{v=v.replace(/\s+/g,' ');if(p.startsWith('abilities')&&!p.endsWith('text')){v=v.replace(/\|/g,'');if(p.endsWith('name'))v=v.replace(/:/g,'');else v=v.replace(/,/g,'')}return v};
list.addEventListener('input',ev=>{const e=ev.target.closest('.e');if(!e)return;const id=e.closest('.unit').dataset.id,p=e.dataset.p,c=copy(cards.get(id));
  const v=clean(p,e.textContent);if(!v&&e.firstChild)e.replaceChildren();put(c,p,v);change(id,c,p);notes(id)});
list.addEventListener('focusin',ev=>{const e=ev.target.closest('.e');if(e)tools(e)});
list.addEventListener('focusout',ev=>{if(swapping)return;const u=ev.target.closest('.unit');if(!u||!ev.target.closest('.e'))return;const id=u.dataset.id;
  setTimeout(()=>{if(activeId()===id||!cards.has(id))return;
    if(!activeField())tools(null);
    const c=tidy(copy(cards.get(id)));if(!same(c,cards.get(id)))change(id,c,undoS.at(-1)?.key||null);redraw(id)})});
list.addEventListener('keydown',ev=>{const e=ev.target.closest('.e');if(!e)return;const id=e.closest('.unit').dataset.id,p=e.dataset.p;
  if(ev.isComposing)return;
  if(ev.key==='Escape'||ev.key==='Enter'&&p!=='faction'){ev.preventDefault();e.blur()}
  else if((ev.key==='ArrowUp'||ev.key==='ArrowDown')&&steppable(p,get(cards.get(id),p))){ev.preventDefault();step(id,p,ev.key==='ArrowUp'?1:-1)}
});
list.addEventListener('click',ev=>{
  const nw=ev.target.closest('[data-new]');if(nw){const f=nw.dataset.new,id='u_'+Date.now().toString(36);
    const v=sorted()[0]?.[1].version||'Alpha v0.2.0';let name='New Unit',k=2;while([...cards.values()].some(c=>c.name===name))name='New Unit '+k++;
    change(id,norm({name,points:'2',faction:f,role:'Role',health:'0',armor:'0',move:'0',respawn:'1',version:v,abilities:[{name:'Test Ability 1',nums:[{label:'Damage',value:'0'},{label:'Range',value:'0'}]}]}));
    drawAll();unitEl(id)?.scrollIntoView({block:'center'});redraw(id,'name',true);return}
  const b=ev.target.closest('[data-act]');if(!b)return;const id=b.closest('.unit').dataset.id,c=copy(cards.get(id)),act=b.dataset.act;
  if(act==='open'){one=id;drawAll();scrollTo(0,0)}
  if(act==='ability'){const i=c.abilities.length;c.abilities.push({kind:'',name:'Test Ability '+(i+1),costs:[],nums:[],text:''});change(id,c);redraw(id,`abilities.${i}.name`)}
  if(act==='duplicate'){const n='u_'+Date.now().toString(36);let name=c.name+' copy',k=2;while([...cards.values()].some(x=>x.name===name))name=c.name+' copy '+k++;c.name=name;change(n,c);one=n;drawAll()}
  if(act==='delete'){change(id,null);one=null;drawAll()}
  if(act==='revert'){change(id,copy(base.get(id).card));drawAll()}
  if(act==='mine'){clash.delete(id);keepDrafts();notes(id);chrome()}
  if(act==='theirs'){clash.delete(id);change(id,base.has(id)?copy(base.get(id).card):null);if(one&&!cards.has(one))one=null;drawAll()}
});
document.addEventListener('keydown',ev=>{if(!(ev.metaKey||ev.ctrlKey)||ev.altKey)return;const k=ev.key.toLowerCase();
  if(k==='s'){ev.preventDefault();$('save').click()}
  else if(k==='z'){ev.preventDefault();ev.shiftKey?travel(redoS,undoS,'after'):travel(undoS,redoS,'before')}
  else if(k==='y'){ev.preventDefault();travel(redoS,undoS,'after')}});
$('undo').onclick=()=>travel(undoS,redoS,'before');$('redo').onclick=()=>travel(redoS,undoS,'after');
$('back').onclick=()=>{const id=one;one=null;drawAll();unitEl(id)?.scrollIntoView({block:'center'})};
const turn=d=>{const ids=shown();if(!ids.length)return;one=ids[(Math.max(0,ids.indexOf(one))+d+ids.length)%ids.length];drawAll()};
$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
$('filter').append(...['All',...FACTIONS].map(f=>h('button',{on:{click:()=>{filter=f;pref('filter',f);drawAll()}}},f)));
$('size').append(...Object.keys(SIZES).map(z=>h('button',{on:{click:()=>{size=z;pref('size',z);drawAll()}}},z)));

/* ---- drafts: unsaved edits, kept in this browser ---- */
const DRAFTS='uce-drafts:'+CONFIG.owner+'/'+CONFIG.repo;
function keepDrafts(){try{const d=changedIds().map(id=>({id,card:cards.get(id)||null,sha:base.get(id)?.sha||null}));
  if(d.length||clash.size)localStorage.setItem(DRAFTS,J({d,clash:[...clash]}));else localStorage.removeItem(DRAFTS)}catch{}}
function takeDrafts(){let x;try{x=JSON.parse(localStorage.getItem(DRAFTS))}catch{}if(!x)return;
  for(const {id,card,sha} of x.d||[]){const b=base.get(id),c=card&&norm(card);
    if(b&&c&&same(content(b.card),content(c)))continue;
    if(!c){if(b&&b.sha===sha)cards.delete(id);continue}      // a deletion holds only if the file is unchanged
    cards.set(id,c);if((b?.sha||null)!==sha||x.clash?.includes(id))clash.add(id)}
  keepDrafts()}

/* ---- GitHub ---- */
// Bring in what is on GitHub. A unit edited here and changed there is marked for a choice, never overwritten.
async function pull(commit,sent){
  const {sha,files}=await GH.list(commit);
  if(sha===head)return false;
  const next=new Map(),bad=[];
  await Promise.all(files.map(async f=>{const id=f.name.replace(/\.yaml$/,''),b=base.get(id);
    if(b?.sha===f.sha){next.set(id,b);return}
    const text=await GH.read(f.sha);
    try{next.set(id,{sha:f.sha,card:norm(CardFile.parse(text))})}catch{bad.push(f.name)}}));
  const touched=new Set();
  for(const id of new Set([...base.keys(),...next.keys()])){
    const b=base.get(id),n=next.get(id);if(b?.sha===n?.sha)continue;
    touched.add(id);
    const mine=cards.get(id),edited=live&&isChanged(id);
    if(!edited){if(n)cards.set(id,copy(n.card));else cards.delete(id)}
    else if(mine&&n&&same(content(mine),content(n.card)))cards.set(id,copy(n.card));
    else if(!mine&&n){cards.set(id,copy(n.card))}            // deleted here, changed there: show it again
    else if(mine)clash.add(id);
  }
  base.clear();next.forEach((v,k)=>base.set(k,v));head=sha;unread=bad;
  for(const id of [...clash])if(!isChanged(id))clash.delete(id);
  if(live&&!sent){undoS=undoS.filter(x=>!touched.has(x.id));redoS=redoS.filter(x=>!touched.has(x.id))}
  return true;
}
function refreshView(){if(one&&!cards.has(one))one=null;const e=activeField(),id=activeId(),p=e?.dataset.p;drawAll();if(id&&p)redraw(id,p)}
let pulling=false;
async function check(){
  if(!live||saving||pulling||document.hidden||activeField())return;
  pulling=true;
  try{if(await pull()){keepDrafts();if(!saving)refreshView()}if(failed){failed='';chrome()}}catch(e){trouble(e)}
  pulling=false;
}
function trouble(e){
  if(e.status===401){signOut('GitHub no longer accepts this key. It may have expired. Create a new one. Your unsaved edits are kept.');return}
  failed=e.status===403||e.status===404?'Not saved: this key can’t change the repo.':e.status?'GitHub answered with an error ('+e.status+'). Try again.':'No connection to GitHub.';
  chrome();
}
const slug=n=>n.replace(/[^\p{L}\p{N}_\s-]/gu,'').trim().toLowerCase().replace(/[-\s]+/g,'_')||'untitled';
async function saveAll(){
  document.activeElement?.blur?.();
  await new Promise(r=>setTimeout(r));                        // lets the field just left tidy itself
  if(saving||clash.size||!changedIds().length)return;
  for(let t=0;pulling&&t<100;t++)await new Promise(r=>setTimeout(r,100));
  saving=true;failed='';busy='Saving…';$('list').inert=true;chrome();
  let ok=false;
  try{
    for(let attempt=0;attempt<4&&!ok;attempt++){
      if(await pull())refreshView();
      if(clash.size)break;
      const ids=changedIds();if(!ids.length){ok=true;break}
      const stop=blocked(ids);if(stop){failed='Not saved: '+stop;break}
      const files=[],moved=[];
      for(const id of ids){const c=cards.get(id);if(!c){files.push({name:id+'.yaml',text:null});continue}
        const was=base.get(id)?.card,to=was&&was.name===c.name?id:slug(c.name);
        if(was&&to!==id)files.push({name:id+'.yaml',text:null});
        if(to!==id)moved.push([id,to]);
        files.push({name:to+'.yaml',text:CardFile.dump(tidy(copy(c)))})}
      const names=ids.map(id=>(cards.get(id)||base.get(id).card).name);
      const commit=await GH.commit(head,files,(names.length>4?`Edit ${names.length} unit cards`:'Edit unit cards: '+names.join(', ')));
      if(!commit)continue;                                    // someone saved in between: read theirs, try again
      const moving=moved.map(([a,b])=>[a,b,cards.get(a)]);
      moving.forEach(([a])=>{cards.delete(a);base.delete(a)});moving.forEach(([a,b,c])=>{cards.set(b,c);if(one===a)one=b});
      if(moved.length)undoS=[],redoS=[];
      await pull(commit,true);ok=true;
    }
    if(!ok&&!failed&&!clash.size)failed='Not saved: GitHub is busy. Try again.';
  }catch(e){trouble(e)}
  saving=false;busy='';$('list').inert=false;keepDrafts();if(live)drawAll();
}
function blocked(ids){
  const seen=new Map();
  for(const [id,c] of cards){const n=c.name.trim();if(!n)return 'a unit has no name.';const s=isChanged(id)&&base.get(id)?.card.name!==c.name?slug(n):id;
    if(seen.has(s)||(s!==id&&unread.includes(s+'.yaml')))return `two units are called “${n}”.`;seen.set(s,1)}
  for(const id of ids){const c=cards.get(id);if(!c)continue;
    if(!c.points||!c.role||!c.faction||!c.health||!c.armor||!c.move||!c.version)return `“${c.name}” has an empty stat, role or version.`;
    if(!c.abilities.length)return `“${c.name}” needs at least one ability.`;
    if(c.abilities.some(a=>!a.name.trim()))return `an ability on “${c.name}” has no name.`;
    if(c.abilities.some(a=>a.nums.some(n=>!n.label.trim()!==!n.value.trim())))return `a number on “${c.name}” is missing its label or value.`}
  return '';
}
$('save').onclick=saveAll;

/* ---- signing in ---- */
const KEY='uce-key';
const store=(where,v)=>{try{if(v===undefined)return where.getItem(KEY);v===null?where.removeItem(KEY):where.setItem(KEY,v)}catch{return null}};
function show(on){document.querySelectorAll('.app').forEach(e=>e.style.display=on?'':'none');$('signin').hidden=on}
function signOut(msg=''){store(localStorage,null);store(sessionStorage,null);GH.key='';live=false;readOnly=false;failed='';one=null;cards.clear();base.clear();clash.clear();undoS=[];redoS=[];head='';drawAll();show(false);$('signerr').textContent=msg}
async function signIn(key){
  GH.key=key;$('signerr').textContent='';$('go').disabled=true;busy='Loading cards…';chrome();
  try{
    readOnly=!await GH.canPush();
    await pull();live=true;takeDrafts();busy='';show(true);drawAll();return true;
  }catch(e){
    const known=e.status===401||e.status===403||e.status===404;
    if(known){store(localStorage,null);store(sessionStorage,null)}
    GH.key='';head='';cards.clear();base.clear();busy='';show(false);chrome();
    $('signerr').textContent=e.status===401?'GitHub does not accept this key. Check that all of it was copied.':e.status===403||e.status===404?`This key can’t open ${CONFIG.repo}. Check that the invitation is accepted and the key covers the repo.`:'Can’t reach GitHub. Try again.';
  }finally{$('go').disabled=false}
}
const gh='https://github.com/';
$('fine').href=gh+'settings/personal-access-tokens/new?name=Unit+card+editor&contents=write';
$('classic').href=gh+'settings/tokens/new?scopes=repo&description=Unit%20card%20editor';
$('invite').href=gh+CONFIG.owner+'/'+CONFIG.repo+'/invitations';
document.querySelectorAll('.repo').forEach(e=>e.textContent=CONFIG.repo);
$('keyform').onsubmit=async ev=>{ev.preventDefault();const k=$('key').value.trim();if(!k)return;const keep=$('keep').checked;
  if(await signIn(k)){store(keep?localStorage:sessionStorage,k);$('key').value=''}};
$('signout').onclick=()=>{keepDrafts();signOut()};
setInterval(check,60000);addEventListener('focus',check);document.addEventListener('visibilitychange',check);
const saved=store(localStorage)||store(sessionStorage);
show(false);if(saved){$('signin').hidden=true;signIn(saved)}else chrome();
}
