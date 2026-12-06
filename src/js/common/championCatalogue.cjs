'use strict';
// Manual additions, in release order. Legacy hids 0–147 are immutable.
// Name, internal alias, class, release year, competitive roles, damage type.
// Roles and power curves are simulation design estimates, not live statistics.
const additions=[
 ['Lillia','Dream Fawn','Skirmisher',2020,'JGL TOP','Magic'],
 ['Yone','Unforgotten','Skirmisher',2020,'MID TOP','Mixed'],
 ['Samira','Desert Rose','Marksman',2020,'ADC','Physical'],
 ['Seraphine','Starry Song','Enchanter',2020,'SUP MID ADC','Magic'],
 ['Rell','Iron Maiden','Vanguard',2020,'SUP','Magic'],
 ['Viego','Ruined King','Skirmisher',2021,'JGL','Physical'],
 ['Gwen','Hallowed Seamstress','Skirmisher',2021,'TOP JGL','Magic'],
 ['Akshan','Rogue Sentinel','Marksman',2021,'MID TOP','Physical'],
 ['Vex','Gloomist','Burst',2021,'MID','Magic'],
 ['Zeri','Spark of Zaun','Marksman',2022,'ADC','Mixed'],
 ['Renata Glasc','Chem Baroness','Enchanter',2022,'SUP','Magic'],
 ["Bel'Veth",'Void Empress','Skirmisher',2022,'JGL','Physical'],
 ['Nilah','Joy Unbound','Skirmisher',2022,'ADC','Physical'],
 ["K'Sante",'Pride of Nazumah','Warden',2022,'TOP','Physical'],
 ['Milio','Gentle Flame','Enchanter',2023,'SUP','Magic'],
 ['Naafiri','Hound of a Hundred Bites','Assassin',2023,'MID JGL','Physical'],
 ['Briar','Restrained Hunger','Diver',2023,'JGL TOP','Physical'],
 ['Hwei','Visionary','Artillery',2023,'MID SUP','Magic'],
 ['Smolder','Fiery Fledgling','Marksman',2024,'ADC MID','Mixed'],
 ['Aurora','Witch Between Worlds','Burst',2024,'MID TOP','Magic'],
 ['Ambessa','Matriarch of War','Diver',2024,'TOP JGL','Physical'],
 ['Mel','Souls Reflection','Burst',2025,'MID SUP','Magic'],
 ['Yunara','Unbroken Faith','Marksman',2025,'ADC','Mixed'],
 ['Zaahen','Darkin Glaive','Diver',2025,'TOP JGL','Physical'],
 ['Locke','Ashen Exorcist','Burst',2026,'MID','Magic']
].map(([name,nameReal,role,year,roles,damageType],i)=>({hid:148+i,name,nameReal,role,year,roles:roles.split(' '),damageType}));
const profiles={
 Vanguard:[1,3,3,1,2,.018,.022,-.005],Warden:[1,3,3,1,3,-.005,.015,.025],
 Enchanter:[1,1,2,1,3,-.012,.010,.035],Catcher:[1,2,3,2,2,.018,.025,-.008],
 Marksman:[3,1,1,2,0,-.024,.006,.040],Artillery:[3,1,2,1,1,.002,.022,.016],
 Burst:[3,1,2,2,1,.005,.030,-.005],Battlemage:[3,2,2,1,1,-.018,.012,.032],
 Assassin:[3,1,1,3,0,.022,.033,-.025],Diver:[3,2,2,3,1,.025,.020,-.018],
 Skirmisher:[3,2,1,3,0,-.010,.014,.030],Juggernaut:[3,3,1,1,0,.018,.012,-.005],
 Specialist:[2,2,2,2,1,0,.012,.006]
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function expand(champions,patch,year){
 if(champions.length!==148||champions.some((c,i)=>c.hid!==i)||champions[147].name!=='Sett')throw Error('Unexpected legacy champion catalogue');
 const extra=additions.filter(c=>c.year<=year),count=148+extra.length;
 const pool=champions.map(c=>({...c,ratings:{...c.ratings,counter:Array.from({length:count},(_,i)=>c.ratings.counter?.[i]??0),synergy:Array.from({length:count},(_,i)=>c.ratings.synergy?.[i]??0)}}));
 const rows=patch.filter(r=>pool.some(c=>c.name===r.champion)).map(r=>({...r})); // Remove orphan legacy role row, preserving cpid gaps.
 let next=Math.max(-1,...patch.map(r=>r.cpid))+1;
 for(const [name,roles] of [['Quinn',['TOP']],['Volibear',['TOP','JGL']]])for(const role of roles)rows.push({cpid:next++,champion:name,role,rank:.5});
 for(const c of extra){
  const [damage,toughness,control,mobility,utility,early,mid,late]=profiles[c.role];
  pool.push({hid:c.hid,name:c.name,nameReal:c.nameReal,role:c.role,lane:c.roles[0],releaseYear:c.year,ratings:{damage,toughness,control,mobility,utility,damageType:c.damageType,early,mid,late,counter:Array(count).fill(0),synergy:Array(count).fill(0)}});
  for(const role of c.roles)rows.push({cpid:next++,champion:c.name,role,rank:.5});
 }
 // Existing patch cpid values are positional in legacy displays; keep orphan row
 // in place but map its obsolete alias to Quinn rather than leave an invalid gap.
 const orphan=patch.find(r=>!pool.some(c=>c.name===r.champion));
 if(orphan){const q=rows.find(r=>r.champion==='Quinn'&&r.role==='TOP');rows.splice(rows.indexOf(q),1);rows.push({...orphan,champion:'Quinn',rank:.5});}
 rows.sort((a,b)=>a.cpid-b.cpid);rows.forEach((r,i)=>r.cpid=i);
 return {champions:pool,patch:rows};
}
function alignMastery(entries,champions,ovr){
 const byName=new Map((entries||[]).filter(Boolean).map(c=>[c.name,c]));
 return champions.map(c=>{const old=byName.get(c.name);return old&&Number.isFinite(old.skill)?{...old,name:c.name}:{name:c.name,skill:Math.round(clamp((Number.isFinite(ovr)?ovr:50)-8,0,100))};});
}
// Only append to a verified stock catalogue. Explicit custom databases stay frozen.
function stockPrefix(champions,legacy){
 return Array.isArray(champions)&&champions.length>=148&&champions.length<=148+additions.length&&champions.every((c,i)=>{
  if(c.hid!==i)return false;
  if(i<148)return c.name===legacy[i]?.[0]&&c.nameReal===legacy[i]?.[1]&&c.role===legacy[i]?.[2];
  const a=additions[i-148];return c.name===a.name&&c.releaseYear===a.year&&c.role===a.role;
 });
}
function appendReleases(champions,patch,year,legacy){
 const ordered=champions.slice().sort((a,b)=>a.hid-b.hid);
 if(!stockPrefix(ordered,legacy))return null;
 const extra=additions.filter(c=>c.hid>=ordered.length&&c.year<=year);
 if(!extra.length)return null;
 const count=ordered.length+extra.length;
 const pool=ordered.map(c=>({...c,ratings:{...c.ratings,counter:Array.from({length:count},(_,i)=>c.ratings.counter?.[i]??0),synergy:Array.from({length:count},(_,i)=>c.ratings.synergy?.[i]??0)}}));
 const rows=patch.slice();let next=Math.max(-1,...rows.map(r=>r.cpid))+1;
 for(const c of extra){
  const [damage,toughness,control,mobility,utility,early,mid,late]=profiles[c.role];
  pool.push({hid:c.hid,name:c.name,nameReal:c.nameReal,role:c.role,lane:c.roles[0],releaseYear:c.year,imgURL:'',ratings:{damage,toughness,control,mobility,utility,damageType:c.damageType,early,mid,late,counter:Array(count).fill(0),synergy:Array(count).fill(0)}});
  for(const role of c.roles)rows.push({cpid:next++,champion:c.name,role,rank:.5,fg:0,fga:0,fgp:0,tp:0,gp:0,won:0,min:0,stats:[]});
 }
 return {champions:pool,patch:rows,released:extra.map(c=>c.name)};
}
function appendMastery(player,previousCount,champions){
 if(!Array.isArray(player.champions)||!player.champions.length)return false;
 if(player.championAverage!=null&&player.championAverage!==''&&Number(player.championAverage)>=0)return false;
 const byName=new Map(player.champions.filter(Boolean).map(c=>[c.name.trim(),c]));
 const ovr=player.ratings?.at(-1)?.ovr??50;
 const adapt=player.studioChampionTraining?.adaptability??50;
 // New champions start unfamiliar; adaptability affects initial readiness modestly.
 player.champions=champions.map((c,i)=>byName.get(c.name.trim())||{name:c.name,skill:Math.round(clamp(ovr-(i>=previousCount?18-(adapt-50)*.10:8),0,100))});
 return true;
}
module.exports={additions,profiles,expand,alignMastery,stockPrefix,appendReleases,appendMastery};
