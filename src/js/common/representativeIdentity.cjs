'use strict';
// Representative identity is independent of native club IDs. Countries use
// locally packaged flag-icons SVGs. Multi-country regions use a region badge,
// not an invented national flag. Colors are presentation choices.
const countries={
 'United States':'us #173C78','Canada':'ca #C8102E','Korea':'kr #174887','China':'cn #D01C28','Taiwan':'tw #11458C','Hong Kong':'hk #C51F30','Macao':'mo #187C58','Vietnam':'vn #C91526','Philippines':'ph #174A9D','Japan':'jp #B81936','Brazil':'br #16844A','Turkey':'tr #D01D2C','Russia':'ru #2455A4','Australia':'au #1D3B77','New Zealand':'nz #233D76',
 'Germany':'de #252525','Romania':'ro #2355A3','Spain':'es #B81D2E','Scotland':'gb-sct #1754A0','Greece':'gr #175BAA','Armenia':'am #C23B28','Bulgaria':'bg #23865D','Netherlands':'nl #C65A14','England':'gb-eng #B51B31','Poland':'pl #C61A3D','Belgium':'be #282828','Denmark':'dk #B51B31','Hungary':'hu #246B45','Norway':'no #AD2338','Sweden':'se #1769A5','France':'fr #2147A5','Italy':'it #218454','Switzerland':'ch #C51F30','Iceland':'is #1B559C','Austria':'at #B91F35','Belarus':'by #A82438','Bosnia and Herzegovina':'ba #2454A6','Croatia':'hr #C52C39','Czech Republic':'cz #25549B','Estonia':'ee #2165AF','Finland':'fi #2453A0','Georgia':'ge #B82432','Ireland':'ie #16804D','Kosovo':'xk #2856A1','Latvia':'lv #8C263C','Lithuania':'lt #28734B','Macedonia':'mk #B92A29','Montenegro':'me #A62333','Portugal':'pt #21804B','Serbia':'rs #B72C40','Slovakia':'sk #2456A5','Slovenia':'si #2460A6','Ukraine':'ua #1E65BB','Kazakhstan':'kz #188397',
 'Chile':'cl #B82236','Ecuador':'ec #DCA324','Colombia':'co #DCA324','Peru':'pe #C32138','Venezuela':'ve #D29B21','Puerto Rico':'pr #C82138','Costa Rica':'cr #224F9D','Panama':'pa #2453A0','Argentina':'ar #62A0D5','Paraguay':'py #B92D42','Uruguay':'uy #2875AD','Mexico':'mx #19734C','Dominican Republic':'do #254A8A','Bahamas':'bs #1B929F','Haiti':'ht #224E9D','Jamaica':'jm #22844A','Trinidad and Tobago':'tt #C52536','Guadeloupe':'gp #28529C','French Guiana':'gf #287B44','Virgin Islands':'vi #204D8B','Indonesia':'id #C51F34','Malaysia':'my #233D85','Singapore':'sg #C51F34','Thailand':'th #283C86','Myanmar':'mm #298449','Cambodia':'kh #2552A4','Laos':'la #27469C','United Kingdom':'gb #243F86','United Arab Emirates':'ae #22734A','Saudi Arabia':'sa #176F42','South Africa':'za #21774B','Nigeria':'ng #168254','India':'in #D67725','Pakistan':'pk #176F42','Egypt':'eg #B82332','Morocco':'ma #B92336','Israel':'il #2760AC','Bangladesh':'bd #19774E','Nepal':'np #B92739','Iran':'ir #24834B','Iraq':'iq #B82932','South Korea':'kr #174887','North Korea':'kp #B92B3A','Türkiye':'tr #D01D2C','Czechia':'cz #25549B','North Macedonia':'mk #B92A29','USA':'us #173C78','UK':'gb #243F86','Viet Nam':'vn #C91526','U.S.':'us #173C78','UAE':'ae #22734A'
};
const regions={NA:'NA #4169AC',EU:'EU #3557A0',KR:'kr #174887',CN:'cn #D01C28',TW:'tw #11458C',VNM:'vn #C91526',SEA:'SEA #15918D',JP:'jp #B81936',BR:'br #16844A',LATAM:'LAT #C47926',CIS:'CIS #7750A3',OCE:'OCE #167F91',TR:'tr #D01D2C',WC:'WC #757B91'};
const aliases={'north america':'NA','na lcs':'NA','lcs':'NA','europe':'EU','eu lcs':'EU','lec':'EU','korea':'KR','lck':'KR','china':'CN','lpl':'CN','taiwan':'TW','lms':'TW','pcs':'SEA','vietnam':'VNM','vcs':'VNM','southeast asia':'SEA','sea':'SEA','japan':'JP','ljl':'JP','brazil':'BR','cblol':'BR','latin america':'LATAM','lla':'LATAM','cis':'CIS','lcl':'CIS','oceania':'OCE','opl':'OCE','lco':'OCE','turkey':'TR','türkiye':'TR','tcl':'TR','wildcard':'WC'};
const palette=['#375A9F','#18816B','#A43C50','#7752A0','#B27125','#24768D','#586577'];
const hash=s=>{let h=0;for(const c of String(s))h=(Math.imul(31,h)+c.charCodeAt(0))>>>0;return h;};
const validColor=s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s);
function identity(mode,name,key=name){
 const n=String(name||key||'Unknown').trim(),raw=String(key||'').trim();
 let value=mode==='national'?(Object.hasOwn(countries,n)?countries[n]:Object.entries(countries).find(([k])=>k.toLowerCase()===n.toLowerCase())?.[1]):regions[aliases[n.toLowerCase()]||aliases[raw.toLowerCase()]||raw.toUpperCase()];
 const [code,color]=value?value.split(' '):['',palette[hash(n.toLowerCase())%palette.length]];
 const flag=/^[a-z]{2}(?:-[a-z]{3})?$/.test(code)?code:null;
 return {flag,color,short:flag?flag.split('-').at(-1).toUpperCase():code||n.split(/\s+/).map(w=>w[0]).join('').slice(0,3).toUpperCase()||'—'};
}
function resolve(mode,team){
 const fallback=identity(mode,team?.name,team?.key);
 const saved=team?.identity;
 return saved&&validColor(saved.color)&&(saved.flag===null||typeof saved.flag==='string'&&/^[a-z]{2}(?:-[a-z]{3})?$/.test(saved.flag))&&typeof saved.short==='string'&&/^[A-Z0-9—]{1,3}$/.test(saved.short)?saved:fallback;
}
module.exports={identity,resolve,countries,regions};
