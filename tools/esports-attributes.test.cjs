const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../src/js/common/esportsAttributes.cjs');
const roles=Object.keys(A.weights),old=['hgt','stre','spd','jmp','endu','ins','dnk','ft','fg','tp','blk','stl','drb','pss','reb'];
const seedRandom=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flat=n=>Object.fromEntries(A.keys.map(k=>[k,n]));
test('role-weighted ability ratings are bounded and consistent',()=>{
 for(const r of roles){assert.ok(Math.abs(A.weights[r].reduce((s,x)=>s+x,0)-1)<1e-9);for(const v of [0,50,100])assert.equal(A.overall(flat(v),r),v);}
 const a={...flat(50),macro:95,objectiveControl:95};
 assert.ok(A.overall(a,'JGL')>A.overall(a,'ADC'));
 assert.ok(A.validate(a));assert.equal(A.validate({...a,laning:NaN}),false);
});
test('10,000 legacy translations preserve the original role-specific overall without mutating history',()=>{
 const rng=seedRandom(173);
 for(let i=0;i<10000;i++){
  const pos=roles[i%5],row={ovr:Math.floor(rng()*101),pos,...Object.fromEntries(old.map(k=>[k,Math.floor(rng()*101)]))};
  const before=JSON.stringify(row),a=A.translate(row);
  assert.ok(A.validate(a));assert.equal(A.overall(a,pos),row.ovr);assert.equal(JSON.stringify(row),before);
  assert.deepEqual(A.read(row),a);
 }
});
test('native generation creates a varied profile and keeps the initial talent distribution',()=>{
 const rng=seedRandom(42);let drift=0,variation=0;
 for(let i=0;i<1000;i++){const role=roles[i%5],row={pos:role,ovr:55};const a=A.generate(row,role,rng);assert.ok(A.validate(a));drift+=A.overall(a,role)-55;variation+=new Set(Object.values(a)).size;}
 assert.ok(Math.abs(drift/1000)<.2);assert.ok(variation/1000>3);
});
test('development responds to coaching, participation and distinct age curves',()=>{
 const rng=seedRandom(82),n=500;let good=0,reserve=0,veteranMechanical=0,veteranMacro=0;
 for(let i=0;i<n;i++){
  good+=A.overall(A.develop(flat(55),{age:19,potential:85,role:'MID',coaching:1.2,games:45},rng),'MID');
  reserve+=A.overall(A.develop(flat(55),{age:19,potential:85,role:'MID',coaching:.8,games:0},rng),'MID');
  const a=A.develop(flat(70),{age:30,potential:70,role:'MID',coaching:1,games:40},rng);
  veteranMechanical+=a.mechanics;veteranMacro+=a.macro;
 }
 assert.ok(good>reserve+n);assert.ok(veteranMacro>veteranMechanical+n);
});
test('season updates and editor boosts preserve old rows and enforce ability bounds',()=>{
 const prior={pos:'SUP',ovr:60,pot:65,gameplayAttributes:flat(60),gameplayAttributeVersion:1,stl:40,ft:60,pss:70};
 const before=JSON.stringify(prior),next={...prior};
 A.apply(next,A.adjust(A.read(next),15),'SUP',{mirrorDelta:true});
 assert.equal(next.ovr,75);assert.equal(next.pot,75);assert.equal(next.stl,55);assert.equal(next.pss,70);
 assert.equal(JSON.stringify(prior),before);
 assert.ok(A.validate(A.adjust(A.read(next),100)));
 assert.equal(A.displayed(next,-5).farming,70);assert.equal(next.gameplayAttributes.farming,75);
 assert.equal(A.displayed(next,0).farming,75);
});
test('worker integration uses canonical generation, annual progression and fuzz-safe scouting',()=>{
 const p=fs.readFileSync('src/js/worker/core/player.js','utf8'),game=fs.readFileSync('src/js/worker/core/game.js','utf8'),views=fs.readFileSync('src/js/worker/db/getCopies/playersPlus.js','utf8');
 assert.match(p,/Abilities\.generate\(p\.ratings\[0\],p\.pos\)/);
 assert.match(p,/Abilities\.develop\(Abilities\.read\(row,role\)/);
 assert.match(p,/newRatings\.gameplayAttributes=\{\.\.\.newRatings\.gameplayAttributes\}/);
 assert.match(game,/Abilities\.read\(rating,rating\.pos\|\|source\.pos\)/);
 assert.match(views,/Abilities\.displayed\(pr,fuzz&&g\.userTids\.length<=1&&!g\.godMode\?pr\.fuzz:0\)/);
});
