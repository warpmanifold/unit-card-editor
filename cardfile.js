// Turns a card yaml file into the editor's card object and back.
// Writes the same layout as the hand-written files, so an unchanged card gives an identical file.
const CardFile=(()=>{
  const SIMPLE=[['name','UnitName'],['points','UnitPoints'],['faction','UnitFaction'],['role','UnitRole'],['art','UnitArt'],['health','UnitHealth'],['armor','UnitArmor'],['move','UnitMove'],['respawn','UnitRespawn']];
  const known=new Set([...SIMPLE.map(x=>x[1]),'ReleaseVersion']);
  const split=t=>t.split(',').map(x=>x.trim()).filter(Boolean);
  const str=v=>v==null?'':String(v);
  function ability(raw){
    const t=raw.trim(),nl=t.indexOf('\n'),first=nl<0?t:t.slice(0,nl),text=nl<0?'':t.slice(nl+1).trim();
    const p=first.split('|').map(x=>x.trim()),c=p[0].indexOf(':');
    return{kind:c<0?'':p[0].slice(0,c).trim(),name:c<0?p[0]:p[0].slice(c+1).trim(),costs:split(p[1]||''),
      nums:split(p[2]||'').map(n=>{const i=n.lastIndexOf(' ');return i<0?{label:n,value:''}:{label:n.slice(0,i),value:n.slice(i+1)}}),text};
  }
  function parse(text){
    const f=jsyaml.load(text,{schema:jsyaml.FAILSAFE_SCHEMA})?.fields;
    if(!f||!f.UnitName)throw new Error('not a unit card');
    const c={abilities:[],extra:{}};
    for(const[k,n]of SIMPLE)c[k]=str(f[n]);
    c.version=str(f.ReleaseVersion);
    const nums=Object.keys(f).map(k=>k.match(/^UnitAbility(\d+)$/)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>a-b);
    for(const i of nums)if(f['UnitAbility'+i])c.abilities.push(ability(str(f['UnitAbility'+i])));
    for(const k in f)if(!known.has(k)&&!/^UnitAbility\d+$/.test(k)){if(typeof f[k]!=='string')throw new Error('unknown field');c.extra[k]=f[k]}
    return c;
  }
  function head(a){
    const name=a.kind?a.kind+': '+a.name:a.name,costs=a.costs.join(', '),nums=a.nums.filter(n=>n.label&&n.value).map(n=>n.label+' '+n.value).join(', ');
    return nums?`${name} |${costs?' '+costs:''} | ${nums}`:costs?`${name} | ${costs}`:name;
  }
  function dump(c){
    const out=['type: unit','fields:'];
    for(const[k,n]of SIMPLE)if(c[k]||(k!=='art'&&k!=='respawn'))out.push(`  ${n}: ${k==='faction'&&/^(Human|Alien|Natural)$/.test(c[k])?c[k]:JSON.stringify(c[k])}`);
    c.abilities.forEach((a,i)=>{out.push(`  UnitAbility${i+1}: |-`,'    '+head(a));if(a.text)out.push(...a.text.split('\n').map(l=>l?'    '+l:''))});
    for(const k in c.extra)out.push(`  ${k}: ${JSON.stringify(c.extra[k])}`);
    out.push('  ReleaseVersion: '+JSON.stringify(c.version));
    return out.join('\n')+'\n';
  }
  return{parse,dump};
})();
if(typeof module!=='undefined')module.exports=CardFile;
