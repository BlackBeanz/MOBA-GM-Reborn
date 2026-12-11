/* Built-in season projects. Every preset is an ordinary editable Studio graph. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.StudioPresets=factory(root.StudioEngine);})(typeof globalThis!=='undefined'?globalThis:this,function(E){
'use strict';
const regions=[{cid:0,id:'na',name:'NA LCS',entrants:6,worlds:3},{cid:1,id:'eu',name:'EU LCS',entrants:6,worlds:3},{cid:2,id:'kr',name:'LCK',entrants:5,worlds:3},{cid:3,id:'cn',name:'LPL',entrants:8,worlds:3},{cid:4,id:'lms',name:'LMS',entrants:4,worlds:2},{cid:5,id:'wc',name:'Wildcard',entrants:4,worlds:2}];
const historicalRegions=[{cid:0,id:'na',name:'NA LCS',code:'NA-LCS',entrants:6,count:10},{cid:1,id:'eu',name:'LEC',code:'LEC',entrants:6,count:10},{cid:2,id:'kr',name:'LCK',code:'LCK',entrants:5,count:10},{cid:3,id:'cn',name:'LPL',code:'LPL',entrants:8,count:12},{cid:4,id:'lms',name:'LMS',code:'LMS',entrants:4,count:8},{cid:5,id:'vn',name:'VCS',code:'VCS',entrants:4,count:8},{cid:6,id:'sea',name:'LST',code:'LST',entrants:4,count:8},{cid:7,id:'br',name:'CBLOL',code:'CBLOL',entrants:4,count:8},{cid:8,id:'cis',name:'LCL',code:'LCL',entrants:4,count:8},{cid:9,id:'jp',name:'LJL',code:'LJL',entrants:4,count:8},{cid:10,id:'latam',name:'LLA',code:'LLA',entrants:4,count:8},{cid:11,id:'oce',name:'OPL',code:'OPL',entrants:4,count:8},{cid:12,id:'tr',name:'TCL',code:'TCL',entrants:4,count:10}];
const presets=[
 {id:'na-classic',regionCode:'NA-LCS',name:'North America',tag:'Classic format',typeid:0,teams:10,splits:1,description:'18 regular-season games per club, six-team playoffs, top-two byes and a third-place series.',calendar:['Double round robin','Six-team BO5 playoffs','Offseason']},
 {id:'eu-classic',regionCode:'EU-LCS',name:'Europe',tag:'Classic format',typeid:-1,teams:10,splits:1,description:'The same classic six-team playoff structure with the European roster.',calendar:['Double round robin','Six-team BO5 playoffs','Offseason']},
 {id:'na-promotion',regionCode:'NA-LCS',name:'NA LCS & Challenger Series',tag:'Promotion / relegation',typeid:0,teams:10,splits:1,tiers:[6,4],description:'Six LCS clubs and four Challenger clubs, separate championships and one automatic exchange after each season.',calendar:['LCS and Challenger · division round robins','Challenger Series Championship','NA LCS Championship','Offseason · promote top Challenger, relegate bottom LCS']},
 {id:'na-promotion-playoff',regionCode:'NA-LCS',name:'NA LCS & Challenger · Promotion Series',tag:'Promotion tournament',typeid:0,teams:10,splits:1,tiers:[6,4],description:'Six LCS clubs and four Challenger clubs. Challenger champion challenges the bottom LCS club in a BO5 for next season’s place.',calendar:['Division round robins','Challenger championship','LCS championship','BO5 promotion series','Offseason · winner in LCS, loser in Challenger']},
 {id:'na-modern',regionCode:'NA-LCS',name:'North America · Open',tag:'Double elimination',typeid:0,teams:10,splits:1,description:'An eight-team double-elimination championship with a grand final reset.',calendar:['Double round robin','Eight-team BO3 / BO5 championship','Offseason']},
 {id:'global-circuit',regionCode:'GLOBAL',name:'2015 · The MSI Era',tag:'Historical · 2015',startYear:2015,typeid:6,teams:57,splits:2,description:'Six regional leagues, regional playoffs each split, six-team MSI and a 16-team Worlds.',calendar:['Spring regional season','Six concurrent regional championships','MSI · six champions','Midseason','Summer regional season','Six concurrent regional championships','Worlds · 16 qualifiers','Offseason']},
 {id:'regional-gauntlets',regionCode:'GLOBAL',name:'2016 · Championship Points',tag:'Historical · 2016',startYear:2016,typeid:6,teams:57,splits:2,description:'Regional championships, MSI, season points, six qualification gauntlets and a 16-team Worlds.',calendar:['Spring regional season','Six concurrent regional championships','MSI','Midseason','Summer regional season','Six concurrent regional championships','Points and six concurrent gauntlets','Worlds · 16 qualifiers','Offseason']},
];
presets.push({id:'worlds-2019',regionCode:'GLOBAL',name:'2019 · Global Expansion',tag:'Historical · 2019',startYear:2019,typeid:6,yearid:2019,teams:116,counts:historicalRegions.map(r=>r.count),splits:2,description:'116 clubs, 13 regional leagues, 24 Worlds entrants, 12-team play-in and 16-team main event.',calendar:['Spring regional season','13 concurrent regional championships','MSI · 13 champions','Midseason','Summer regional season','13 concurrent regional championships','Worlds · 12 play-in / 12 direct','16-team main event','Offseason']});
presets.push({...presets.find(p=>p.id==='worlds-2019'),id:'worlds-2019-msi',name:'2019 · Dynamic Worlds Seeding',description:'13 regions, MSI play-ins and six-team main event; Worlds seed allocation reacts to MSI results, with 24 entrants and regional group separation.',calendar:['Spring regional season','13 regional championships','MSI · play-ins and six-team main event','MSI-based regional Worlds allocation','Midseason','Summer regional championships','Worlds · 12 play-in / 12 direct','16-team main event','Offseason']});
// The historical start date is independent of the verified roster topology.
const era=(id,name,year,base,description,calendar)=>({id,name,tag:'Historical · '+year,startYear:year,regionCode:'GLOBAL',typeid:6,yearid:base===2019?2019:0,teams:base===2019?116:57,...(base===2019?{counts:historicalRegions.map(r=>r.count)}:{}),splits:2,description,calendar});
presets.push(
 era('worlds-2013','2013 · League Foundations',2013,0,'Early regional leagues, no MSI, 14-team Worlds with four quarterfinal byes. Fictional clubs and condensed regions.',['Spring regional season','Regional championships','Midseason','Summer regional season','Regional championships','Worlds · 10 group entrants + 4 direct','Quarterfinals to final','Offseason']),
 era('worlds-2014','2014 · Four Groups',2014,0,'Pre-MSI domestic season, 16-team Worlds with four groups and BO5 knockouts. Fictional clubs and condensed regions.',['Spring regional season','Regional championships','Midseason','Summer regional season','Regional championships','Worlds · four groups of four','BO5 knockouts','Offseason']),
 era('worlds-2017','2017 · The Play-In Era',2017,2019,'13-region roster approximation; MSI preliminary groups and cross-qualifiers, then 24-team Worlds.',['Spring regional season','13 regional championships','MSI · 13 entrants, play-ins and six-team main event','Midseason','Summer regional season','13 regional championships','Worlds · 24 entrants','16-team main event','Offseason']),
 era('worlds-2023','2023 · Swiss Revolution',2023,2019,'13-region alternate-history roster, 13-team MSI with double elimination, 22-team Worlds and five-round Swiss. Fixed rounds, not early elimination.',['Spring regional season','13 regional championships','MSI · 13 entrants, eight-team double elimination','Midseason','Summer regional season','13 regional championships','Worlds · 22 entrants, play-in to 16','Five-round Swiss · eight advance','BO5 knockouts','Offseason'])
);
presets.push({id:'winter-circuit',regionCode:'GLOBAL',name:'Three-Split Circuit · Winter Pilot',tag:'Experimental · three splits',startYear:2025,typeid:6,teams:57,splits:3,description:'A condensed six-region test calendar with Winter regional championships, a five-champion international invitational, MSI and Worlds. Fictional clubs; not a historical reconstruction.',calendar:['Winter regional season','Six Winter championships','First Stand-inspired invitational · five champions','Management break','Spring regional season','MSI','Midseason','Summer regional season','Worlds','Offseason']});

// New topology-backed start; the old 13-region variant remains selectable as alternate history.
const swissRegions=[
 {cid:0,id:'na',name:'LCS',code:'LCS',countries:['NA'],count:10,entrants:6},
 {cid:1,id:'eu',name:'LEC',code:'LEC',countries:['EU'],count:10,entrants:8},
 {cid:2,id:'kr',name:'LCK',code:'LCK',countries:['KR'],count:10,entrants:6},
 {cid:3,id:'cn',name:'LPL',code:'LPL',countries:['CN'],count:17,entrants:10},
 {cid:4,id:'pcs',name:'PCS',code:'PCS',countries:['TW','SEA'],countryCounts:{TW:7,SEA:3},count:10,entrants:6},
 {cid:5,id:'vn',name:'VCS',code:'VCS',countries:['VNM'],count:8,entrants:4},
 {cid:6,id:'br',name:'CBLOL',code:'CBLOL',countries:['BR'],count:10,entrants:6},
 {cid:7,id:'jp',name:'LJL',code:'LJL',countries:['JP'],count:8,entrants:6},
 {cid:8,id:'latam',name:'LLA',code:'LLA',countries:['LatAm'],count:8,entrants:6}
];
presets.push({id:'worlds-2023-rebuilt',regionCode:'GLOBAL',name:'2023 · Swiss Era',tag:'Historical-inspired · nine regions',category:'historical',startYear:2023,typeid:6,teams:91,counts:swissRegions.map(r=>r.count),rosterRegions:swissRegions,splits:2,description:'Nine regional leagues, 13-team MSI with two entrants from each major region, NA–EU fourth-seed qualifier, and 22-team Worlds. Fictional clubs and standardized domestic schedules.',calendar:['Spring regional season','Nine regional championships','MSI · 13 teams / eight-team bracket','Management break','Summer regional season','Nine regional championships','Worlds Qualifying Series · NA #4 vs EU #4','Worlds · 8 play-in / 14 direct','16-team Swiss · eight advance','BO5 knockouts','Offseason']});
const fiveRegions=[
 {cid:0,id:'lta',name:'LTA',code:'LTA',countries:['NA','BR'],countryCounts:{NA:8,BR:8},count:16,entrants:8},
 {cid:1,id:'eu',name:'LEC',code:'LEC',countries:['EU'],count:10,entrants:8},
 {cid:2,id:'kr',name:'LCK',code:'LCK',countries:['KR'],count:10,entrants:6},
 {cid:3,id:'cn',name:'LPL',code:'LPL',countries:['CN'],count:16,entrants:8},
 {cid:4,id:'lcp',name:'LCP',code:'LCP',countries:['TW','VNM','JP','OCE'],countryCounts:{TW:2,VNM:3,JP:2,OCE:1},count:8,entrants:6}
];
presets.push({id:'worlds-2025-rebuilt',regionCode:'GLOBAL',name:'2025 · Five-Region Era',tag:'Historical-inspired · three splits',category:'historical',startYear:2025,typeid:6,teams:60,counts:fiveRegions.map(r=>r.count),rosterRegions:fiveRegions,splits:3,description:'Five international regions and three splits, First Stand, ten-team MSI and seventeen-team Worlds. Fictional clubs, combined LTA, standardized domestic formats and fixed 2025 bonus seed regions.',calendar:['Winter regional season','Five Winter championships','First Stand · five champions','Management break','Spring regional season','Five regional championships','MSI · ten teams / eight-team bracket','Management break','Summer regional season','Five regional championships','Worlds · 17 entrants / 16-team Swiss','BO5 knockouts','Offseason']});
for(const p of presets){if(p.id==='winter-circuit')p.category='experimental';else if(!p.startYear)p.category='sandbox';else if(!p.category){p.category='alternate';p.tag='Era-inspired · '+p.startYear;}}
presets.push({id:'na-academy',regionCode:'NA-LCS',name:'North America · Academy System',tag:'Experimental · affiliated squads',category:'experimental',typeid:0,teams:20,organizations:10,academy:true,splits:1,description:'Ten senior organizations and ten linked academy squads, separate standings, championships and budgets, with parent-controlled player assignments.',calendar:['Senior and academy · separate double round robins','Academy Championship · top six','Senior Championship · top six','Offseason · contracts and roster assignments']});
presets.push({id:'na-mixed-tier2',regionCode:'NA-LCS',name:'North America · Mixed Development League',tag:'Experimental · independent & affiliated',category:'experimental',typeid:0,teams:20,organizations:14,academy:true,splits:1,description:'Ten senior clubs, six affiliated academy squads and four independent Tier 2 organizations. Independent clubs are playable and recruit for their own goals.',calendar:['Separate senior and Tier 2 double round robins','Tier 2 Championship · top six','Senior Championship · top six','Offseason · independent and parent-controlled recruitment']});
// Fictional regional pilot: one European conference, separate domestic divisions.
const europeanRegions=[
 {did:1,id:'france',name:'French Regional League',country:'France',language:'French',clubs:[['Seine Horizon','SEH','#365d9a'],['Lyon Meridian','LYM','#b54b55'],['Brittany Pulse','BRP','#218b83'],['Alpine Five','ALF','#6b7290']]},
 {did:2,id:'dach',name:'DACH Regional League',country:'Germany',language:'German',clubs:[['Rhine Vanguard','RHV','#a46d38'],['Berlin Signal','BES','#68798f'],['Munich Forge','MUF','#ab474d'],['Hamburg Tide','HAT','#31718f']]},
 {did:3,id:'iberia',name:'Iberian Regional League',country:'Spain',language:'Spanish',clubs:[['Madrid Solstice','MAS','#bd7944'],['Catalan Orbit','CAO','#794fb0'],['Valencia Ember','VAE','#bc5545'],['Seville Current','SEC','#39918b']]},
 {did:4,id:'nordic',name:'Nordic Regional League',country:'Sweden',language:'Swedish',clubs:[['Stockholm Aurora','STA','#527fae'],['Copenhagen Frost','COF','#427b86','Denmark','Danish'],['Helsinki Sisu','HES','#6277a5','Finland','Finnish'],['Oslo Northstar','OSN','#8f4c68','Norway','Norwegian']]}
];
presets.push({id:'eu-regional-ecosystem',regionCode:'EU',name:'Europe · Regional Ecosystem',tag:'Experimental · ERL-inspired',category:'experimental',typeid:-1,teams:34,organizations:26,academy:true,splits:1,description:'Ten premier clubs, eight affiliates and sixteen independent clubs across four regional leagues. Regional finalists qualify for an eight-team European Masters championship. Fictional pilot, not an exact historical season.',calendar:['Premier and four regional double round robins','Four regional championships · top four each','European Masters · eight regional finalists','Premier Championship · top six','Offseason · cross-tier talent market']});
// Affiliated-only historical variants: preserve the original senior calendar and IDs.
// Development leagues use the opening split's membership throughout the career.
const northAmericanClubs=[
 ['Cascade Rivals','CSR','#287c92'],['Harbor Five','HBF','#8b4d6e'],['Prairie Circuit','PRC','#a76c36'],
 ['Summit Collective','SMC','#4f6aab'],['Great Lakes Relay','GLR','#417f6c'],['Redwood Assembly','RWA','#a04948'],
 ['Sonoran Sparks','SOP','#b36737'],['Atlantic Beacon','ATB','#6c63a1'],['Bayou Current','BYC','#387d79'],['High Plains Flight','HPF','#9c566c']
];
const europeanChallengers=[
 ['Alpine Relay','ALR','#5876aa'],['Danube Ravens','DAR','#715997'],['Baltic Watch','BAW','#397f86'],
 ['Rhône Signal','RHS','#ae5366'],['Iberian Crest','IBC','#ad733d'],['Adriatic Lynx','ADL','#3d7764']
];
const chineseClubs=[
 ['Jinsha Rooks','JSR','#a26246'],['Lingnan Kites','LNK','#577e98'],['Nanling Peak','NLP','#546f8f'],
 ['Haihe Tide','HHT','#427c83'],['Songhua Lynx','SHL','#884862'],['Hexi Comets','HXC','#a66b41'],
 ['Pearl Delta Bison','PDB','#4b7864'],['Bohai Beacon','BHB','#525fa0'],['Qinling Crescent','QLC','#945b7f']
];
const polishClubs=[
 ['Vistula Watch','VIW','#47748d'],['Gdansk Current','GDC','#447a78'],['Krakow Bastion','KRB','#984f58'],
 ['Poznan Comets','POC','#8560a3'],['Wroclaw Grove','WRG','#467957'],['Lodz Signal','LOS','#ac6940']
];
const germanClubs=[
 ['Rhine Vanguard','RHV','#a46d38'],['Berlin Signal','BES','#68798f'],['Munich Forge','MUF','#ab474d'],
 ['Hamburg Tide','HAT','#31718f'],['Dresden Orbit','DRO','#795da1'],['Bremen Beacon','BRB','#41796e']
];
const frenchClubs=[
 ['Seine Horizon','SEH','#365d9a'],['Lyon Meridian','LYM','#b54b55'],['Brittany Pulse','BRP','#218b83'],
 ['Alpine Five','ALF','#6b7290'],['Marseille Corsairs','MAC','#43768e'],['Nantes Grove','NAG','#537e56']
];
const spanishClubs=[
 ['Madrid Solstice','MAS','#bd7944'],['Catalan Orbit','CAO','#794fb0'],['Valencia Ember','VAE','#bc5545'],
 ['Seville Current','SEC','#39918b'],['Bilbao Tower','BIT','#626b9d'],['Galician Watch','GAW','#448072']
];
const brazilianClubs=[
 ['Recife Coast','REC','#458481'],['Bahia Compass','BHC','#9e6350'],['Curitiba Pines','CUP','#54815d'],
 ['Manaus Flight','MAF','#5b689d'],['Cerrado Charge','CEC','#a06432'],['Santos Beacon','SAB','#4f7295'],
 ['Goiás Crest','GOC','#6f6096'],['Belém Tide','BET','#467c71']
];
const taiwaneseClubs=[
 ['Tamsui Beacon','TAB','#426f9d'],['Taichung Lynx','TAL','#884f6e'],['Tainan Crane','TAC','#438275'],
 ['Hualien Crest','HUC','#987242'],['Keelung Current','KEC','#526ca1'],['Chiayi Comet','CHC','#925c6c'],['Pingtung Pine','PIP','#4a805c']
];
const vietnameseClubs=[
 ['Da Lat Pines','DLP','#578165'],['Hue Citadel','HCT','#984b53'],['Ha Long Current','HLC','#458395'],
 ['Can Tho Lotus','CTL','#8061a3'],['Nha Trang Crest','NTC','#426da3'],['Vung Tau Beacon','VTB','#ad713c'],['An Giang Crane','AGC','#488781']
];
const japaneseClubs=[
 ['Aomori Pines','AOP','#52865e'],['Sendai Falcon','SEF','#5b74aa'],['Niigata Snow','NIS','#55789b'],
 ['Saitama Tower','SAT','#a05a53'],['Yokohama Tide','YOT','#458781'],['Nagoya Forge','NAF','#aa6843'],
 ['Kanazawa Crest','KZC','#755f97'],['Kyoto Crescent','KYC','#a35b7d'],['Nara Lotus','NAL','#718f55'],
 ['Kobe Beacon','KOB','#526e9f'],['Okayama Sun','OKS','#a47046'],['Hiroshima Flight','HIF','#596c9b'],
 ['Matsuyama Grove','MAG','#4a7c63'],['Fukuoka Rooks','FKR','#9b5563'],['Naha Current','NHC','#427d8e']
];
const sites={
 na:{home:'United States',language:'English',clubs:northAmericanClubs},
 eu:{home:'Germany',language:'German',clubs:europeanChallengers},
 cn:{home:'China',language:'Chinese',clubs:chineseClubs},
 fr:{home:'France',language:'French',clubs:frenchClubs},
 de:{home:'Germany',language:'German',clubs:germanClubs},
 es:{home:'Spain',language:'Spanish',clubs:spanishClubs},
 pl:{home:'Poland',language:'Polish',clubs:polishClubs},
 br:{region:'BR',home:'Brazil',language:'Portuguese',clubs:brazilianClubs},
 tw:{region:'TW',home:'Taiwan',language:'Chinese',clubs:taiwaneseClubs},
 vn:{region:'VNM',home:'Vietnam',language:'Vietnamese',clubs:vietnameseClubs},
 jp:{region:'JP',home:'Japan',language:'Japanese',clubs:japaneseClubs}
};
function developmentDivision(cid,id,name,affiliates,independents,site,options={}){
 return {cid,id,name,affiliates,independents,site,...options};
}
const naAcademy=developmentDivision(0,'na-academy','LCS Academy League',10,0,'na',{playoffs:4});
const ldl=(affiliates,independents)=>developmentDivision(3,'ldl','LDL',affiliates,independents,'cn',{playoffs:8});
const lckCl=developmentDivision(2,'lck-cl','LCK Challengers League',10,0,null,{playoffs:6,winter:true});
const europeanDevelopment=(year)=>[
 developmentDivision(1,'lfl','LFL', [0],5,'fr',{masters:true}),
 developmentDivision(1,'dach',year===2019?'DACH Premier Tour':'Prime League',[1],5,'de',{masters:true}),
 developmentDivision(1,'iberia',year===2019?'Superliga Orange':'Superliga',[2],5,'es',{masters:true}),
 developmentDivision(1,'ultraliga','Ultraliga',[],6,'pl',{masters:true})
];
const openChallengers=(year)=>[0,1].map(cid=>developmentDivision(cid,
 cid===0?'na-challenger':'eu-challenger',cid===0?'NA Challenger Series':'EU Challenger Series',
 year===2017?(cid===0?[0]:[0,1]):[],year===2017?(cid===0?5:4):6,cid===0?'na':'eu',{movement:year===2015?'automatic':year===2016?'series':null}));
const worlds2020Regions=historicalRegions.filter(r=>r.id!=='sea').map((r,cid)=>{
 const options=r.id==='lms'?{id:'pcs',name:'PCS',code:'PCS',countries:['TW','SEA'],countryCounts:{TW:7,SEA:3},count:10}:
  r.id==='cn'?{count:17,entrants:8}:r.id==='jp'?{count:8}:r.id==='br'?{count:8}:{};
 const countries=['NA','EU','KR','CN','TW','VNM',null,'BR','CIS','JP','LatAm','OCE','TR'];
 return {...r,cid,countries:[countries[r.cid]],...options};
});
presets.push({id:'worlds-2020',regionCode:'GLOBAL',name:'2020 · Shanghai Worlds',tag:'Historical-inspired · twelve regions',category:'historical',startYear:2020,typeid:6,
 teams:worlds2020Regions.reduce((n,r)=>n+r.count,0),counts:worlds2020Regions.map(r=>r.count),rosterRegions:worlds2020Regions,splits:2,
 description:'The PCS replaces the LMS and LST. No MSI. Worlds uses the final 22-team field after VCS travel withdrawals.',
 calendar:['Spring domestic championships','Midseason break','Summer domestic championships','Worlds · 10 play-in / 12 direct','16-team group stage and BO5 playoffs','Offseason']});
const senior2019=historicalRegions.map((r,index)=>({...r,countries:[['NA','EU','KR','CN','TW','VNM','SEA','BR','CIS','JP','LatAm','OCE','TR'][index]],...(r.id==='cn'?{count:16}:{})}));
const developmentVariants=[
 ['worlds-2014','2014 · Four Groups + Challenger Series',openChallengers(2014),
  'Six-team NA and EU Challenger Series with separate championships.'],
 ['global-circuit','2015 · The MSI Era + Challenger Series',openChallengers(2015),
  'Separate six-club NA and EU Challenger Series. The winners replace the bottom LCS teams, and championship points help decide Worlds qualification.'],
 ['regional-gauntlets','2016 · Championship Points + Challenger Series',openChallengers(2016),
  'Six independent Challenger clubs each in NA and EU. A BO5 promotion series closes each region’s season.'],
 ['worlds-2017','2017 · Play-Ins + Challenger Series',openChallengers(2017),
  'NA and EU Challenger Series mix independent clubs and a selection of senior affiliates.'],
 ['worlds-2019','2019 · Global Expansion + Tier 2',[naAcademy,ldl(16,9),...europeanDevelopment(2019)],
  'Ten LCS academies, a 25-club LDL, and four selected European regional leagues.',senior2019],
 ['worlds-2019-msi','2019 · Dynamic Worlds + Tier 2',[naAcademy,ldl(16,9),...europeanDevelopment(2019)],
  'The 25-club LDL, LCS Academy and four European leagues, with MSI-driven Worlds seeding.',senior2019],
 ['worlds-2020','2020 · Shanghai Worlds + Tier 2',[naAcademy,ldl(17,9),...europeanDevelopment(2020)],
  'Ten LCS academies, a 26-club LDL and four European regional leagues feed their own championships.'],
 ['worlds-2023-rebuilt','2023 · Swiss Era + Tier 2',[
  developmentDivision(0,'nacl','NACL',10,6,'na',{playoffs:16,doubleElimination:true}),lckCl,ldl(17,7),...europeanDevelopment(2023)],
  'The NACL opens with ten affiliates and six independent clubs. Includes LCK CL, LDL and four ERLs.'],
 ['worlds-2025-rebuilt','2025 · Five-Region Era + Tier 2',[
  developmentDivision(0,'nacl','NACL',[],10,'na',{playoffs:6,meetings:1}),
  developmentDivision(0,'circuito','Circuito Desafiante',[],8,'br'),lckCl,
  developmentDivision(3,'ldl','LDL',[0,1,2,3,4,5,6,7,8,9],0,null,{playoffs:6,winter:true}),...europeanDevelopment(2025),
  developmentDivision(4,'pcs','PCS',[1],7,'tw',{meetings:1}),
  developmentDivision(4,'vcs','VCS',[3],7,'vn'),
  developmentDivision(4,'ljl','LJL',[],15,'jp',{playoffs:8,meetings:1})],
  'Ten NACL clubs, Brazilian Circuito Desafiante, LCK CL, a ten-team LDL, four ERLs and three Pacific feeder leagues.']
];
const affiliateCount=division=>Array.isArray(division.affiliates)?division.affiliates.length:division.affiliates;
for(const [baseId,name,development,summary,seniorRegions] of developmentVariants){
 const base=presets.find(p=>p.id===baseId);
 const seniorCounts=seniorRegions?.map(r=>r.count)||base.counts||[10,10,10,12,8,7];
 const counts=seniorCounts.map((n,cid)=>n+development.filter(d=>d.cid===cid).reduce((total,d)=>total+affiliateCount(d)+d.independents,0));
 const id=baseId+(base.startYear<2018?'-challengers':baseId==='worlds-2020'?'-tier2':'-academy');
 const championships=development.some(d=>d.masters)?'Tier 2 championships · regional finalists reach '+(base.startYear<2023?'European Masters':'EMEA Masters'):'Separate Challenger championships';
 presets.push({...base,id,name,category:'historical',tag:'Era-inspired · Tier 2',academyBaseId:baseId,development,seniorRegions,academy:true,
  organizations:seniorCounts.reduce((a,b)=>a+b,0)+development.reduce((n,d)=>n+d.independents,0),teams:counts.reduce((a,b)=>a+b,0),counts,
  description:summary+' Uses fictional clubs and opening-split membership.',
  calendar:[...base.calendar.slice(0,-1),championships,...(development.some(d=>d.movement)?['Season-end NA and EU promotion']:[]),base.calendar.at(-1)]});
}
presets.sort((a,b)=>(a.startYear??10000)-(b.startYear??10000));
const selection=(limit,sources)=>({scope:'pool',limit,perConference:0,sources});
const rule=(competitionId,name,stages,selection,prestige)=>({competitionId,name,plan:{version:1,stages},selection,prestige});
const knockout=(thirdPlace=false)=>({type:'singleElimination',bestOf:5,advance:1,...(thirdPlace?{thirdPlace:true}:{})});
function schedule(p,split){Object.assign(p.nodes.find(n=>n.id===split+'-schedule'),{type:'roundRobin',rounds:2,scope:'conference',conference:null});}
function replace(p,split,r){Object.assign(p.nodes.find(n=>n.type===split+'Playoffs'),{replaceNative:true,extraTournament:r});}
function insert(p,after,id,r){const edge=p.edges.find(e=>e.from===after);p.edges=p.edges.filter(e=>e!==edge);p.edges.push({from:after,to:id},{from:id,to:edge.to});p.nodes.push({id,type:'competition',x:0,y:0,extraTournament:r});}
const directSeeds=n=>Array.from({length:n},(_,i)=>i+1);
const seedPorts=n=>directSeeds(n).map(i=>'seed:'+i);
const graphStage=(name,entrants,direct,matches,outputs,final)=>({type:'graph',bestOf:3,advance:outputs.length,graph:{version:1,name,entrants,directSeeds:directSeeds(direct),matches,outputs,final,schedule:'ready'}});
const match=(id,name,a,b,bestOf=3)=>({id:'m'+id,name,a,b,bestOf});
const prior=(split,id,take=1)=>({scope:'prior',sourceId:split+'-'+id,take});
function earlyEra(id,preset){
 const project=make('global-circuit'),p=project.profiles[0];project.version=17;
 // The spring anchor replaces the final domestic event, not a fictional MSI.
 const last=p.nodes.find(n=>n.id==='spring-wc'),before=p.edges.find(e=>e.to===last.id),after=p.edges.find(e=>e.from===last.id);
 p.edges=p.edges.filter(e=>e!==before&&e!==after).concat({from:before.from,to:after.to});p.nodes=p.nodes.filter(n=>n!==last);
 const domestic=last.extraTournament;delete domestic.parallelGroup;replace(p,'spring',domestic);
 if(id==='worlds-2013'){
   const sources=[...['na','eu','kr','cn'].map(r=>prior('summer',r)),...['na','eu','kr'].map(r=>prior('summer',r,2)),prior('summer','cn'),prior('summer','lms',2),prior('summer','wc')];
   const group={type:'roundRobin',groups:2,meetings:2,bestOf:1,advance:8,groupSeeds:[[5,7,9,11,13],[6,8,10,12,14]],qualificationOrder:[...seedPorts(4),'group:1:1','group:2:1','group:1:2','group:2:2']};
   const bracket=graphStage('Season 3 knockout',8,0,[match(1,'Quarterfinal 1','seed:1','seed:8'),match(2,'Quarterfinal 2','seed:4','seed:5'),match(3,'Quarterfinal 3','seed:2','seed:7'),match(4,'Quarterfinal 4','seed:3','seed:6'),match(5,'Semifinal 1','win:m1','win:m2',5),match(6,'Semifinal 2','win:m3','win:m4',5),match(7,'Final','win:m5','win:m6',5)],['win:m7'],'m7');
   replace(p,'summer',rule('worlds','World Championship',[group,bracket],selection(14,sources),5));
 }
 project.name=preset.name+' · Modular calendar';p.name=preset.name;p.id=id;
 return E.assertProject(project);
}
function modernEra(id,preset){
 const project=make('worlds-2019'),p=project.profiles[0];project.version=17;project.name=preset.name+' · Modular calendar';p.name=preset.name;p.id=id;
 if(id==='worlds-2017'){
   const ordered=['kr','cn','eu','na','lms','vn','sea','br','cis','jp','latam','oce','tr'];
   const groups={type:'roundRobin',groups:2,meetings:2,bestOf:1,advance:7,groupSeeds:[[6,8,10,12],[7,9,11,13]],qualificationOrder:[...seedPorts(5),'group:1:1','group:2:1']};
   const q=graphStage('MSI play-in qualification',7,3,[match(1,'Qualifier A','seed:4','seed:6',5),match(2,'Qualifier B','seed:5','seed:7',5),match(3,'Last chance','loss:m1','loss:m2',5)],[...seedPorts(3),'win:m1','win:m2','win:m3'],'m3');
   replace(p,'spring',rule('msi','Mid-Season Invitational',[groups,q,{type:'roundRobin',groups:1,meetings:2,bestOf:1,advance:4},knockout()],selection(13,ordered.map(r=>prior('spring',r))),4));
   p.nodes.find(n=>n.type==='summerPlayoffs').extraTournament.name='World Championship';
 }else{
   // Two GSL-style groups of four, then cross-group qualification.
   const gsl=(direct,worlds)=>{const m=[];for(let g=0;g<2;g++){const s=direct+1+g*4,k=g*5; m.push(match(k+1,'Group '+(g+1)+' opener A','seed:'+s,'seed:'+(s+3)),match(k+2,'Group '+(g+1)+' opener B','seed:'+(s+1),'seed:'+(s+2)),match(k+3,'Group '+(g+1)+' winners','win:m'+(k+1),'win:m'+(k+2)),match(k+4,'Group '+(g+1)+' elimination','loss:m'+(k+1),'loss:m'+(k+2)),match(k+5,'Group '+(g+1)+' decider','loss:m'+(k+3),'win:m'+(k+4)));}
     if(worlds){m.push(match(11,'Swiss qualifier A','win:m3','win:m10',5),match(12,'Swiss qualifier B','win:m8','win:m5',5));return graphStage('Worlds play-in',direct+8,direct,m,[...seedPorts(direct),'win:m11','win:m12'],'m12');}
     m.push(match(11,'Final bracket qualifier','win:m5','win:m10',5));return graphStage('MSI play-in',direct+8,direct,m,[...seedPorts(direct),'win:m3','win:m8','win:m11'],'m11');
   };
   const ordered=['kr','cn','eu','na','lms','vn','sea','br','cis','jp','latam','oce','tr'];
   replace(p,'spring',rule('msi','Mid-Season Invitational',[gsl(5,false),{type:'doubleElimination',bestOf:5,lowerBestOf:5,finalBestOf:5,reset:false,advance:1}],selection(13,ordered.map(r=>prior('spring',r))),4));
   const sources=[prior('summer','kr',4),prior('summer','cn',3),prior('summer','eu',3),prior('summer','na',3),prior('summer','lms'),...ordered.slice(5).map(r=>prior('summer',r))];
   replace(p,'summer',rule('worlds','World Championship',[gsl(14,true),{type:'swiss',rounds:5,bestOf:1,advance:8},knockout()],selection(22,sources),5));
 }
 return E.assertProject(project);
}
function promotionPreset(preset){
 const project=make('na-classic'),p=project.profiles[0];project.version=13;project.name=preset.name+' · Modular calendar';p.name=preset.name;p.id=preset.id;
 p.leagueDesign={version:1,conferences:[{cid:0,name:'North America',code:'NA-LCS'}],tiers:[{id:1,name:'LCS',level:1},{id:2,name:'Challenger Series',level:2}],divisions:[{did:0,cid:0,name:'NA LCS',tier:1},{did:1,cid:0,name:'NA Challenger Series',tier:2}],teams:Array.from({length:10},(_,tid)=>({tid,did:tid<6?0:1,name:'Club '+(tid+1),abbrev:'T'+(tid+1)})),movement:[{upper:0,lower:1,slots:1}]};
 Object.assign(p.nodes.find(n=>n.id==='summer-schedule'),{scope:'division'});
 const tier=(id,name,did,limit,prestige)=>rule(id,name,[knockout(true)],selection(limit,[{scope:'conference',conference:0,division:did,take:limit}]),prestige);
 insert(p,'summer-schedule','challenger-championship',tier('challenger-championship','NA Challenger Series Championship',1,4,1));
 replace(p,'summer',tier('na-lcs-championship','NA LCS Championship',0,6,2));
 if(preset.id==='na-promotion-playoff'){project.version=22;p.leagueDesign.movement[0].competitionId='na-promotion-series';const after=p.nodes.find(n=>n.type==='summerPlayoffs').id;insert(p,after,'na-promotion-series',rule('na-promotion-series','NA Promotion Series',[knockout()],selection(2,[{scope:'conference',conference:0,division:0,order:'bottom',take:1},{scope:'prior',sourceId:'challenger-championship',currentYear:true,take:1}]),1));}
 const chain=E.compileProfile(p).chain;chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
 return E.assertProject(project);
}

function topologyFor(rs){
 let tid=0;
 return {version:1,conferences:rs.map(r=>({cid:r.cid,name:r.name,code:r.code})),tiers:[{id:1,name:'Premier',level:1}],divisions:rs.map(r=>({did:r.cid,cid:r.cid,name:r.name,tier:1})),teams:rs.flatMap(r=>Array.from({length:r.count},(_,i)=>({tid:tid++,did:r.cid,name:r.name+' Club '+(i+1),abbrev:r.code+(i+1)}))),movement:[]};
}
const current=(split,id,take=1,skip=0)=>({scope:'prior',sourceId:split+'-'+id,take,currentYear:true,...(skip?{skip}:{})});
function swissEra(preset){
 const q=make('worlds-2023'),p=q.profiles[0],rs=preset.rosterRegions;
 q.version=22;q.yearDriven=true;q.name=preset.name+' · Modular calendar';p.id=preset.id;p.name=preset.name;p.leagueDesign=topologyFor(rs);
 // Rebuild the regional stage chain while retaining the previously tested international graphs.
 for(const split of ['spring','summer']){
  const anchor=p.nodes.find(n=>n.type===split+'Playoffs'),old=E.compileProfile(p).chain.filter(n=>n.extraTournament?.parallelGroup===split+'-regionals');
  const before=p.edges.find(e=>e.to===old[0].id).from,ids=new Set(old.map(n=>n.id));
  p.nodes=p.nodes.filter(n=>!ids.has(n.id));p.edges=p.edges.filter(e=>!ids.has(e.from)&&!ids.has(e.to));p.edges.push({from:before,to:anchor.id});
  Object.assign(p.nodes.find(n=>n.id===split+'-schedule'),{scope:'division'});
  let after=before;
  for(const r of rs){
   const id=split+'-'+r.id,stages=r.id==='eu'?[{type:'doubleElimination',bestOf:5,lowerBestOf:5,finalBestOf:5,reset:false,advance:1}]:[knockout(true)];
   const event=rule(id,r.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',stages,selection(r.entrants,[{scope:'conference',conference:r.cid,take:r.entrants}]),2);event.parallelGroup=split+'-regionals';insert(p,after,id,event);after=id;
  }
  if(split==='spring'){
   anchor.extraTournament.selection=selection(13,[current(split,'kr',2),current(split,'cn'),current(split,'eu'),current(split,'na'),...['cn','eu','na'].map(r=>current(split,r,1,1)),...['pcs','vn','br','jp','latam'].map(r=>current(split,r))]);
  }else{
   insert(p,after,'worlds-qualifying-series',rule('worlds-qualifying-series','Worlds Qualifying Series',[knockout()],selection(2,[current(split,'na',1,3),current(split,'eu',1,3)]),3));
   anchor.extraTournament.selection=selection(22,[current(split,'kr',4),current(split,'cn',4),current(split,'eu',3),current(split,'na',3),current(split,'pcs',2),current(split,'vn',2),...['br','jp','latam'].map(r=>current(split,r)),{scope:'prior',sourceId:'worlds-qualifying-series',take:1,currentYear:true}]);
  }
 }
 const chain=E.compileProfile(p).chain;chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
 return E.assertPlayable(q);
}

function fiveRegionEra(preset){
 const q=make('worlds-2023-rebuilt'),p=q.profiles[0],rs=preset.rosterRegions;
 q.name=preset.name+' · Modular calendar';p.id=preset.id;p.name=preset.name;p.leagueDesign=topologyFor(rs);q.winterRuntime=true;
 for(const split of ['spring','summer']){
  const anchor=p.nodes.find(n=>n.type===split+'Playoffs'),old=E.compileProfile(p).chain.filter(n=>n.extraTournament?.parallelGroup===split+'-regionals'||n.id==='worlds-qualifying-series'&&split==='summer');
  const before=p.edges.find(e=>e.to===old[0].id).from,ids=new Set(old.map(n=>n.id));
  p.nodes=p.nodes.filter(n=>!ids.has(n.id));p.edges=p.edges.filter(e=>!ids.has(e.from)&&!ids.has(e.to));p.edges.push({from:before,to:anchor.id});
  let after=before;
  for(const r of rs){const id=split+'-'+r.id,event=rule(id,r.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',r.entrants===8?[{type:'doubleElimination',bestOf:5,lowerBestOf:5,finalBestOf:5,reset:false,advance:1}]:[knockout(true)],selection(r.entrants,[{scope:'conference',conference:r.cid,take:r.entrants}]),2);event.parallelGroup=split+'-regionals';insert(p,after,id,event);after=id;}
  if(split==='spring'){
   const playin=graphStage('MSI play-in',10,6,[match(1,'Opening A','seed:7','seed:10',5),match(2,'Opening B','seed:8','seed:9',5),match(3,'Upper qualifier','win:m1','win:m2',5),match(4,'Elimination','loss:m1','loss:m2',5),match(5,'Last qualifier','loss:m3','win:m4',5)],[...seedPorts(6),'win:m3','win:m5'],'m5');
   anchor.extraTournament=rule('msi','Mid-Season Invitational',[playin,{type:'doubleElimination',bestOf:5,lowerBestOf:5,finalBestOf:5,reset:false,advance:1}],selection(10,[current(split,'kr',2),...['cn','eu','lta','lcp'].map(r=>current(split,r)),...['cn','eu','lta','lcp'].map(r=>current(split,r,1,1))]),4);
  }else{
   const playin=graphStage('Worlds play-in',17,15,[match(1,'Fourth-seed qualifier','seed:16','seed:17',5)],[...seedPorts(15),'win:m1'],'m1');
   anchor.extraTournament=rule('worlds','World Championship',[playin,{type:'swiss',rounds:5,bestOf:1,advance:8},knockout()],selection(17,[...rs.map(r=>current(split,r.id,3)),current(split,'kr',1,3),current(split,'cn',1,3)]),5);
  }
 }
 p.winterDraft=E.makeWinterDraft(sampleTeams(preset.id));Object.assign(p.winterDraft.international,{id:'first-stand',name:'First Stand',groupBestOf:3,knockoutBestOf:5,advance:4});
 const chain=E.compileProfile(p).chain;chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});return E.assertPlayable(q);
}
function shanghaiEra(preset){
 const p=E.makeProfile('double',1900,9999,preset.name,preset.id),rs=preset.rosterRegions;
 const q={version:22,name:preset.name,profiles:[p],modularOnly:true,matchEngineVersion:3};
 p.leagueDesign=topologyFor(rs);
 for(const split of ['spring','summer']){
  schedule(p,split);
  Object.assign(p.nodes.find(n=>n.id===split+'-schedule'),{scope:'division',roundsByDivision:{3:1}});
  let after=split+'-schedule';
  for(const r of rs){
   const id=split+'-'+r.id,limit=r.id==='na'&&split==='summer'?8:r.entrants;
   const stages=r.id==='na'&&split==='summer'
    ?[{type:'doubleElimination',bestOf:5,lowerBestOf:5,finalBestOf:5,reset:false,advance:1}]
    :[knockout(true)];
   const event=rule(id,r.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',stages,
    selection(limit,[{scope:'conference',conference:r.cid,division:r.cid,take:limit}]),2);
   if(split==='spring'&&r.id==='na'){
    replace(p,split,event);
   }else{
    event.parallelGroup=split+'-regionals';
    insert(p,after,id,event);
    after=id;
   }
  }
 }
 const groups={type:'roundRobin',groups:2,meetings:1,bestOf:1,advance:20,tiebreaker:'twoTeam',
  groupSeeds:[[13,16,17,20,21],[14,15,18,19,22]],
  qualificationOrder:[...seedPorts(12),'group:1:1','group:2:1','group:1:2','group:2:2','group:1:3','group:1:4','group:2:3','group:2:4']};
 const playIn=graphStage('Worlds play-in qualifiers',20,14,[
  match(1,'Group A elimination','seed:17','seed:18',5),match(2,'Group B elimination','seed:19','seed:20',5),
  match(3,'Group B qualifier','seed:16','win:m1',5),match(4,'Group A qualifier','seed:15','win:m2',5)
 ],[...seedPorts(14),'win:m3','win:m4'],'m4');
 const sources=[
  ...['cn','eu','kr','na'].map(id=>current('summer',id)),
  current('summer','cn',2,1),current('summer','eu',1,1),current('summer','kr',1,1),
  current('summer','eu',1,2),current('summer','kr',1,2),current('summer','na',1,1),current('summer','pcs'),
  current('summer','cn',1,3),current('summer','eu',1,3),current('summer','na',1,2),current('summer','pcs',1,1),
  ...['br','cis','jp','latam','oce','tr'].map(id=>current('summer',id))
 ];
 const mainEvent={type:'roundRobin',groups:4,meetings:2,bestOf:1,advance:8,regionSeparate:true,
  drawPots:[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16]],
  qualificationOrder:['group:1:1','group:2:1','group:3:1','group:4:1','group:1:2','group:4:2','group:3:2','group:2:2']};
 replace(p,'summer',rule('worlds','World Championship 2020',[groups,playIn,mainEvent,knockout()],selection(22,sources),5));
 arrange(p);
 return E.assertPlayable(q);
}

function historicalAcademyTeams(baseTeams,preset){
 const out=baseTeams.map(t=>({...t}));
 const used=new Set(out.map(t=>t.abbrev.toLowerCase()));
 function append(team){
  const base=team.abbrev;
  let suffix=2;
  while(used.has(team.abbrev.toLowerCase()))team.abbrev=base+suffix++;
  used.add(team.abbrev.toLowerCase());
  out.push({...team,tid:out.length});
 }
 for(const [i,d] of preset.development.entries()){
  const did=100+i,senior=baseTeams.filter(t=>t.cid===d.cid);
  const parents=Array.isArray(d.affiliates)?d.affiliates.map(slot=>senior[slot]):senior.slice(0,d.affiliates);
  if(parents.length!==affiliateCount(d)||parents.some(t=>!t))throw Error('Missing parent clubs for '+d.name);
  for(const parent of parents){
   const region=(parent.region||parent.name||parent.abbrev)+' Academy';
   append({...parent,parentTid:parent.tid,did,region,name:(parent.name||parent.abbrev)+' Academy',abbrev:parent.abbrev+'A',
    pop:Math.max(1,(parent.pop||1)*.45)});
  }
  if(!d.independents)continue;
  const site=sites[d.site];
  const regionalClub=senior.find(t=>site.region?t.country===site.region:t.country)||senior[0];
  for(const [region,abbrev,studioDefaultColor] of site.clubs.slice(0,d.independents)){
   append({cid:d.cid,did,region,name:region.split(' ')[0],abbrev,studioDefaultColor,
    country:site.region||regionalClub.country,studioHomeCountry:site.home,countrySpecific:site.home,
    studioLanguage:site.language,imgURLCountry:regionalClub.imgURLCountry,pop:2});
  }
 }
 return out;
}
function arrange(profile){
 E.compileProfile(profile).chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
}
function historicalAcademyPreset(preset){
 const q=make(preset.academyBaseId),p=q.profiles[0],senior=sampleTeams(preset.id,true);
 const all=historicalAcademyTeams(senior,preset);
 if(!p.leagueDesign){
  const rs=preset.seniorRegions||(preset.yearid===2019?historicalRegions:regions);
  p.leagueDesign=topologyFor(rs.map(r=>({...r,code:r.code||senior.find(t=>t.cid===r.cid).regionCode,
   count:senior.filter(t=>t.cid===r.cid).length})));
 }
 const d=p.leagueDesign;
 d.tiers.push({id:2,name:'Development',level:2});
 for(const [i,division] of preset.development.entries()){
  const did=100+i;
  d.divisions.push({did,cid:division.cid,name:division.name,tier:2});
  if(division.movement)d.movement.push({upper:division.cid,lower:did,slots:1,
   ...(division.movement==='series'?{competitionId:'promotion-'+division.id}:{promoteFrom:'summer-tier2-'+division.id})});
 }
 d.teams.push(...all.slice(senior.length).map(t=>({tid:t.tid,did:t.did,name:t.region,abbrev:t.abbrev,
  ...(t.parentTid==null?{}:{parentTid:t.parentTid})})));
 q.version=22;q.name=preset.name;p.id=preset.id;p.name=preset.name;
 if(preset.academyBaseId==='worlds-2019')replace(p,'spring',dynamic2019().profiles[0].nodes.find(n=>n.type==='springPlayoffs').extraTournament);
 // Make all senior sources division-specific since conferences now include Tier 2.
 for(const n of p.nodes){
  if(n.type==='roundRobin')n.scope='division';
  const s=n.extraTournament?.selection;
  if(s?.scope==='conference')s.division=s.conference;
  for(const src of s?.sources||[])if(src.scope==='conference'&&src.division===undefined)src.division=src.conference;
 }
 if(p.winterDraft)p.winterDraft.skipDivisions=preset.development.flatMap((division,i)=>division.winter?[]:[100+i]);
 for(const split of ['spring','summer']){
  let after=split+'-schedule';
  const scheduleNode=p.nodes.find(n=>n.id===after);
  const meetings={...scheduleNode.roundsByDivision,...(preset.startYear===2019?{3:1}:{})};
  for(const [i,division] of preset.development.entries()){
   if(division.meetings)meetings[100+i]=division.meetings;
   const did=100+i,cid=division.cid,limit=division.playoffs||4,id=split+'-tier2-'+division.id;
   const stages=division.doubleElimination?[{type:'doubleElimination',bestOf:3,lowerBestOf:3,finalBestOf:5,reset:false,advance:1}]:[knockout(true)];
   const event={...rule(id,division.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',stages,
    selection(limit,[{scope:'conference',conference:cid,division:did,take:limit}]),1),
    parallelGroup:split+'-development',prizes:[12000,5000,2000,1000]};
   insert(p,after,id,event);after=id;
  }
  if(Object.keys(meetings).length)scheduleNode.roundsByDivision=meetings;
  const erls=preset.development.filter(division=>division.masters);
  if(erls.length){
   const id=split+'-masters',name=preset.startYear<2023?'European Masters':'EMEA Masters';
   insert(p,after,id,{...rule(id,name,[knockout(true)],selection(erls.length*2,erls.map(d=>current(split,'tier2-'+d.id,2))),2),
    prizes:[44000,20000,9600,6400]});
  }
 }
 if(preset.startYear===2015){
  const worlds=p.nodes.find(n=>n.type==='summerPlayoffs').extraTournament;
  let after=E.compileProfile(p).chain.findLast(n=>n.extraTournament?.parallelGroup==='summer-regionals').id;
  const sources=['na','eu'].flatMap((id,cid)=>{
   const rankings=[{sourceId:'spring-'+id,points:[90,70,50,30,10,10]},{sourceId:'summer-'+id,points:[0,90,70,40,20,20]}];
   const points={scope:'points',conference:cid,rankings,exclude:[{sourceId:'summer-'+id,take:1}]};
   const gauntlet='gauntlet-'+id;
   const event=rule(gauntlet,(cid===0?'NA':'EU')+' Regional Qualifier',
    [{type:'stepladder',bestOf:5,advance:1}],selection(4,[{...points,take:4,skip:1}]),2);
   event.parallelGroup='summer-gauntlets';
   insert(p,after,gauntlet,event);after=gauntlet;
   return [current('summer',id),{...points,take:1},{scope:'prior',sourceId:gauntlet,currentYear:true,take:1}];
  });
  worlds.selection=selection(16,[...sources,...regions.slice(2).map(r=>current('summer',r.id,r.worlds))]);
 }
 let after=p.nodes.find(n=>n.type==='summerPlayoffs').id;
 for(const d of p.leagueDesign.movement.filter(m=>m.competitionId)){
  const division=preset.development[d.lower-100],id=d.competitionId;
  const event=rule(id,division.name+' Promotion Series',[knockout()],selection(2,[
   {scope:'conference',conference:d.upper,division:d.upper,order:'bottom',take:1},
   current('summer','tier2-'+division.id)
  ]),1);
  insert(p,after,id,event);after=id;
 }
 arrange(p);
 return E.assertPlayable(q);
}
function europeanTeams(baseTeams){
 if(baseTeams.length!==10)throw Error('European ecosystem requires ten premier clubs');
 const out=baseTeams.map((t,tid)=>({...t,tid,cid:0,did:0,country:'EU'}));
 // Explicit, deterministic pilot slots. All squads retain EU residency.
 const assignments=europeanRegions.map((r,i)=>({r,parents:[i*2,i*2+1]}));
 for(const {r,parents} of assignments){
  for(const id of parents){const p=out[id];out.push({...p,tid:out.length,parentTid:id,did:r.did,region:(p.region||p.name||p.abbrev)+' Academy',name:(p.name||p.abbrev)+' Academy',abbrev:p.abbrev+'A',pop:Math.max(1,(p.pop||1)*.45)});}
  for(const [name,abbrev,color,country=r.country,language=r.language] of r.clubs)out.push({tid:out.length,cid:0,did:r.did,country:'EU',countrySpecific:country,studioHomeCountry:country,studioLanguage:language,studioDefaultColor:color,region:name,name:name.split(' ')[0],abbrev,pop:2+r.did*.1,imgURLCountry:out[0].imgURLCountry});
 }
 return out;
}
function europeanPreset(){
 const q=make('eu-classic'),p=q.profiles[0],preset=presets.find(x=>x.id==='eu-regional-ecosystem');
 // Preview and career generation share a fixed parent-slot allocation.
 const senior=europeanBase();
 const teams=europeanTeams(senior);
 q.version=13;q.name=preset.name;p.id=preset.id;p.name=preset.name;
 p.leagueDesign={version:1,conferences:[{cid:0,name:'Europe',code:'EU'}],tiers:[{id:1,name:'Premier',level:1},{id:2,name:'Regional',level:2}],divisions:[{did:0,cid:0,name:'European Premier League',tier:1},...europeanRegions.map(r=>({did:r.did,cid:0,name:r.name,tier:2}))],teams:teams.map(t=>({tid:t.tid,did:t.did,name:t.region||t.name,abbrev:t.abbrev,...(t.parentTid!=null?{parentTid:t.parentTid}:{})})),movement:[]};
 Object.assign(p.nodes.find(n=>n.id==='summer-schedule'),{scope:'division'});
 let after='summer-schedule';
 for(const r of europeanRegions){
  const id='summer-erl-'+r.id;
  insert(p,after,id,{...rule(id,r.name+' Championship',[knockout(true)],selection(4,[{scope:'conference',conference:0,division:r.did,take:4}]),1),prizes:[12000,5000,2000,1000]});after=id;
 }
 insert(p,after,'summer-european-masters',{...rule('summer-european-masters','European Masters',[knockout(true)],selection(8,europeanRegions.map(r=>prior('summer','erl-'+r.id,2))),2),prizes:[44000,20000,9600,6400]});
 replace(p,'summer',{...rule('senior-championship','European Premier Championship',[knockout(true)],selection(6,[{scope:'conference',conference:0,division:0,take:6}]),3),prizes:[88000,40000,19200,12800]});
 E.compileProfile(p).chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
 return E.assertPlayable(q);
}
// Fixed allocation by established senior slot, independent of a custom roster's
// branding or home-country changes. The same IDs are used in preview and runtime.
function europeanBase(){return Array.from({length:10},(_,tid)=>({tid,cid:0,did:0,country:'EU',region:'Premier Club '+(tid+1),name:'Premier '+(tid+1),abbrev:'E'+(tid+1),pop:10-tid}));}
function academyPreset(mixed=false){
 const q=make('na-classic'),p=q.profiles[0];
 q.version=13;q.name=mixed?'North America · Mixed Development League':'North America · Academy System';p.id=mixed?'na-mixed-tier2':'na-academy';p.name=q.name;
 p.leagueDesign={version:1,conferences:[{cid:0,name:'North America',code:'NA-LCS'}],tiers:[{id:1,name:'Senior',level:1},{id:2,name:'Academy',level:2}],divisions:[{did:0,cid:0,name:'NA Senior League',tier:1},{did:1,cid:0,name:'NA Academy League',tier:2}],teams:Array.from({length:20},(_,tid)=>({tid,did:tid<10?0:1,name:tid<10?'Senior Club '+(tid+1):'Academy Club '+(tid-9),abbrev:tid<10?'S'+(tid+1):'A'+(tid-9),...(tid>=10?{parentTid:tid-10}:{})})),movement:[]};
 Object.assign(p.nodes.find(n=>n.id==='summer-schedule'),{scope:'division'});
 const championship=(id,name,did,prestige,prizes)=>({...rule(id,name,[knockout(true)],selection(6,[{scope:'conference',conference:0,division:did,take:6}]),prestige),prizes});
 if(mixed){
  p.leagueDesign.tiers[1].name='Tier 2';p.leagueDesign.divisions[1].name='NA Development League';
  for(const t of p.leagueDesign.teams.filter(t=>t.tid>=16)){delete t.parentTid;t.name='Independent Club '+(t.tid-15);t.abbrev='I'+(t.tid-15);}
 }
 insert(p,'summer-schedule',mixed?'tier2-championship':'academy-championship',championship(mixed?'tier2-championship':'academy-championship',mixed?'NA Development Championship':'NA Academy Championship',1,1,[12000,5000,2000,1000]));
 replace(p,'summer',championship('senior-championship','NA Senior Championship',0,2,[44000,20000,9600,6400]));
 const chain=E.compileProfile(p).chain;chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
 return E.assertPlayable(q);
}
function makeCompatible(id){const preset=presets.find(p=>p.id===id);if(!preset)throw Error('Unknown competition preset');if(['na-promotion','na-promotion-playoff'].includes(id))return promotionPreset(preset);if(['worlds-2013','worlds-2014'].includes(id))return earlyEra(id,preset);if(['worlds-2017','worlds-2023'].includes(id))return modernEra(id,preset);const mode=preset.splits===2?'double':'single',p=E.makeProfile(mode,1900,9999,preset.name,id);const project={version:id==='worlds-2019'?14:id==='regional-gauntlets'?12:mode==='double'?11:10,name:preset.name+' · Modular calendar',profiles:[p]};
 if(mode==='single'){schedule(p,'summer');const modern=id==='na-modern',limit=modern?8:6;replace(p,'summer',rule(id+'-championship',id==='eu-classic'?'EU LCS Championship':'NA LCS Championship',modern?[{type:'doubleElimination',bestOf:3,lowerBestOf:3,finalBestOf:5,reset:true,advance:1}]:[knockout(true)],selection(limit,[{scope:'all',take:limit}]),2));}
 else if(id==='worlds-2019'){for(const split of ['spring','summer']){schedule(p,split);let after=split+'-schedule';for(const r of historicalRegions){const rid=split+'-'+r.id;insert(p,after,rid,rule(rid,r.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',[knockout(true)],selection(r.entrants,[{scope:'conference',conference:r.cid,take:r.entrants}]),2));p.nodes.find(n=>n.id===rid).extraTournament.parallelGroup=split+'-regionals';after=rid;}const prior=(id,take=1)=>({scope:'prior',sourceId:split+'-'+id,take});if(split==='spring'){replace(p,split,rule('msi','Mid-Season Invitational',[{type:'roundRobin',groups:1,meetings:1,bestOf:1,advance:4},knockout()],selection(13,historicalRegions.map(r=>prior(r.id))),4));}else{const sources=['na','eu','kr','cn'].map(x=>prior(x));sources.push(prior('na'),prior('eu'),prior('kr'),prior('cn',2),prior('lms',2),prior('vn'));sources.push(...['na','eu','kr','lms','vn','latam','tr','cis','jp','br','oce','sea'].map(x=>prior(x)));replace(p,split,rule('worlds','World Championship 2019',[{type:'playIn',bestOf:5,advance:16},{type:'roundRobin',draw:'worlds2019',groups:4,meetings:2,bestOf:1,advance:8},knockout()],selection(24,sources),5));}}const Eco=typeof module==='object'&&module.exports?require('./ecosystem.js'):globalThis.StudioEcosystem;const w={NA:10,EU:10,KR:12,CN:14,TW:8,VNM:8,SEA:8,JP:8,BR:8,LatAm:8,CIS:8,OCE:8,TR:10};project.generation=[{from:1900,to:9999,weights:w,countries:Object.fromEntries(Object.keys(Eco.countries).map(code=>[code,Eco.countryWeights(code)]))}];}
 else for(const split of ['spring','summer']){schedule(p,split);let after=split+'-schedule';for(const region of regions){const id=split+'-'+region.id;insert(p,after,id,rule(id,region.name+' '+(split==='spring'?'Spring':'Summer')+' Championship',[knockout(region.entrants>=4)],selection(region.entrants,[{scope:'conference',conference:region.cid,take:region.entrants}]),2));p.nodes.find(n=>n.id===id).extraTournament.parallelGroup=split+'-regionals';after=id;}
 const spring=split==='spring';let sources=regions.map(r=>({scope:'prior',sourceId:split+'-'+r.id,take:spring?1:r.worlds}));if(!spring&&id==='regional-gauntlets'){sources=[];for(const r of regions){const rankings=[{sourceId:'spring-'+r.id,points:[90,70,50,30,10,10,0,0].slice(0,r.entrants)},{sourceId:'summer-'+r.id,points:[120,90,70,40,20,20,0,0].slice(0,r.entrants)}],exclude=[{sourceId:'summer-'+r.id,take:1}],direct=r.worlds===3?1:0,pointsSource=(take,skip=0)=>({scope:'points',conference:r.cid,take,rankings,exclude,skip});const gid='gauntlet-'+r.id;insert(p,after,gid,rule(gid,r.name+' Regional Gauntlet',[{type:'stepladder',bestOf:5,advance:1}],selection(3,[pointsSource(3,direct)]),2));p.nodes.find(n=>n.id===gid).extraTournament.parallelGroup='summer-gauntlets';after=gid;sources.push({scope:'prior',sourceId:'summer-'+r.id,take:1});if(direct)sources.push(pointsSource(1));sources.push({scope:'prior',sourceId:gid,take:1});}}replace(p,split,rule(spring?'msi':'worlds',spring?'Mid-Season Invitational':'World Championship',spring?[{type:'roundRobin',groups:1,meetings:2,bestOf:1,advance:4},knockout()]:[{type:'roundRobin',groups:4,meetings:2,bestOf:1,advance:8},knockout()],selection(spring?6:16,sources),spring?4:5));}
 const chain=E.compileProfile(p).chain;chain.forEach((n,i)=>{const r=Math.floor(i/3),c=i%3;n.x=40+(r%2?2-c:c)*255;n.y=40+r*174;});return E.assertProject(project);
}
// Selecting a new built-in preset on this experimental branch opts into strict scheduling.
function dynamic2019(){
 const q=makeCompatible('worlds-2019'),p=q.profiles[0];q.version=22;q.name='2019 · Dynamic Worlds Seeding';p.id='worlds-2019-msi';p.name=q.name;
 const ordered=['cn','kr','eu','na','lms','vn','sea','br','cis','jp','latam','oce','tr'];
 const groups={type:'roundRobin',groups:2,meetings:2,bestOf:1,advance:7,groupSeeds:[[6,8,10,12],[7,9,11,13]],qualificationOrder:[...seedPorts(5),'group:1:1','group:2:1']};
 const qualifier=graphStage('MSI play-in qualification',7,3,[match(1,'Qualifier A','seed:4','seed:6',5),match(2,'Qualifier B','seed:5','seed:7',5),match(3,'Last chance','loss:m1','loss:m2',5)],[...seedPorts(3),'win:m1','win:m2','win:m3'],'m3');
 replace(p,'spring',rule('msi','Mid-Season Invitational',[groups,qualifier,{type:'roundRobin',groups:1,meetings:2,bestOf:1,advance:4},knockout(true)],selection(13,ordered.map(id=>current('spring',id))),4));
 const worlds=p.nodes.find(n=>n.type==='summerPlayoffs').extraTournament;
 worlds.regionalSeeding={type:'msi2019',sourceId:'msi',preferredDirectCid:3,regions:historicalRegions.map(r=>({cid:r.cid,sourceId:'summer-'+r.id,major:r.cid<5}))};
 // Keep the static 24-slot template for Studio's graph preview, resolve its actual sources at launch.
 return E.assertPlayable({...q,modularOnly:true,matchEngineVersion:3});
}
function make(id){if(id==='eu-regional-ecosystem')return europeanPreset();const affiliated=presets.find(p=>p.id===id&&p.academyBaseId);if(affiliated)return historicalAcademyPreset(affiliated);if(id==='na-academy'||id==='na-mixed-tier2')return academyPreset(id==='na-mixed-tier2');if(id==='worlds-2019-msi')return dynamic2019();if(id==='worlds-2025-rebuilt')return fiveRegionEra(presets.find(p=>p.id===id));if(id==='worlds-2020')return shanghaiEra(presets.find(p=>p.id===id));if(id==='worlds-2023-rebuilt')return swissEra(presets.find(p=>p.id===id));if(id==='winter-circuit'){const q=make('global-circuit'),p=q.profiles[0];q.version=22;q.yearDriven=true;q.winterRuntime=true;q.name='Three-Split Circuit · Winter Pilot';p.id=id;p.name=q.name;p.winterDraft=E.makeWinterDraft(sampleTeams(id));Object.assign(p.winterDraft.international,{id:'first-stand',name:'First Stand-inspired Invitational',conferenceIds:[0,1,2,3,4],advance:4,groupBestOf:3,knockoutBestOf:5});return E.assertPlayable(q);}return {...makeCompatible(id),modularOnly:true,matchEngineVersion:3};}
function sampleTeams(id,seniorOnly=false){if(id==='eu-regional-ecosystem')return europeanTeams(europeanBase());const affiliated=presets.find(p=>p.id===id&&p.academyBaseId);if(affiliated){
 const senior=affiliated.seniorRegions?sampleRegionalTeams(affiliated.seniorRegions):sampleTeams(affiliated.academyBaseId);
 return seniorOnly?senior:historicalAcademyTeams(senior,affiliated);
 }if(id==='na-academy'||id==='na-mixed-tier2')return Array.from({length:20},(_,tid)=>({tid,cid:0,did:tid<10?0:1,abbrev:tid<10?'S'+(tid+1):'A'+(tid-9),regionCode:'NA-LCS',country:'NA',...(tid>=10&&(id!=='na-mixed-tier2'||tid<16)?{parentTid:tid-10}:{})}));const p=presets.find(x=>x.id===id);if(!p)throw Error('Unknown competition preset');if(p.rosterRegions)return sampleRegionalTeams(p.rosterRegions);const counts=p.counts||(p.splits>=2?[10,10,10,12,8,7]:[10]);let tid=0;return counts.flatMap((count,cid)=>Array.from({length:count},()=>({tid:tid++,cid,did:['na-promotion','na-promotion-playoff'].includes(id)?(tid<=6?0:1):cid,abbrev:'Team '+tid,regionCode:p.rosterRegions?p.rosterRegions[cid].code:p.yearid===2019?historicalRegions[cid].code:p.splits>=2?regions[cid].name.replace('NA LCS','NA-LCS').replace('EU LCS','EU-LCS').replace('Wildcard','WC'):p.regionCode})));}
function sampleRegionalTeams(regions){
 let tid=0;
 return regions.flatMap(r=>{
  const countries=r.countryCounts?Object.entries(r.countryCounts).flatMap(([country,n])=>Array(n).fill(country)):Array(r.count).fill(r.countries[0]);
  return countries.map((country,i)=>({tid:tid++,did:r.cid,cid:r.cid,country,regionCode:r.code,abbrev:r.code+(i+1)}));
 });
}
function sampleWorldsEntrants(){const teams=sampleTeams('worlds-2019'),used=new Set(),profile=make('worlds-2019').profiles[0],rule=profile.nodes.find(n=>n.type==='summerPlayoffs').extraTournament;return rule.selection.sources.flatMap(src=>{const cid=historicalRegions.find(r=>'summer-'+r.id===src.sourceId).cid,rows=teams.filter(t=>t.cid===cid&&!used.has(t.tid)).slice(0,src.take);rows.forEach(t=>used.add(t.tid));return rows;});}
return {presets,regions,historicalRegions,make,sampleTeams,historicalAcademyTeams,europeanTeams,sampleWorldsEntrants};
});
