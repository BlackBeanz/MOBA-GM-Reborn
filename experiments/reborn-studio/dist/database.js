'use strict';

const databaseLayouts = {
  na: {label: 'North America · 10 clubs', preset: 'na-modern', counts: {NA: 10}},
  eu: {label: 'Europe · 10 clubs', preset: 'eu-classic', counts: {EU: 10}},
  classic: {label: 'Classic international · 57 clubs', preset: 'global-circuit'},
  worlds: {label: 'Worlds circuit · 116 clubs', preset: 'worlds-2019'},
  custom: {label: 'Custom regional sizes'}
};

function databaseShape(database) {
  try { return Compiler.shape(database); } catch { return null; }
}

function regionTotals(database) {
  const counts = new Map();
  for (const team of database.teams) counts.set(team.country, (counts.get(team.country) || 0) + 1);
  return counts;
}

function calendarForDatabase(database) {
  const shape = databaseShape(database);
  if (shape) {
    const layout = shape.typeid === 0 ? 'na' : shape.typeid === -1 ? 'eu' : shape.wildcard ? 'classic' : 'worlds';
    return Presets.make(databaseLayouts[layout].preset);
  }
  const counts = [...regionTotals(database).values()];
  requireValue(database.teams.length >= 2, 'A new calendar needs at least two clubs. Choose the current calendar for a smaller draft.');
  const mode = counts.length > 1 ? 'double' : 'single';
  const profile = Engine.makeProfile(mode, 1900, 9999, 'Regional circuit', 'custom-circuit');
  const entrants = database.teams.length >= 8 ? 8 : database.teams.length >= 4 ? 4 : 2;
  for (const node of profile.nodes) {
    if (node.type === 'legacy') Object.assign(node, {type: 'roundRobin', rounds: database.teams.length > 220 ? 1 : 2, scope: counts.includes(1) ? 'all' : 'conference', conference: null});
    if (node.type.endsWith('Playoffs')) {
      const split = node.type.startsWith('spring') ? 'Spring' : 'Summer';
      Object.assign(node, {replaceNative: true, extraTournament: {
        competitionId: split.toLowerCase() + '-cup', name: split + ' Championship',
        selection: {scope: 'all', limit: entrants, perConference: 0}, prestige: 2,
        plan: {version: 1, stages: [{type: 'singleElimination', bestOf: 3, advance: 1}]}
      }});
    }
  }
  return Engine.assertPlayable({version: Engine.VERSION, name: database.name, modularOnly: true, matchEngineVersion: 3, profiles: [profile]});
}

function newDatabase(name, layout, counts, populate, year) {
  requireValue(Object.hasOwn(databaseLayouts, layout), 'Choose a league layout.');
  let database;
  if (layout === 'classic' || layout === 'worlds') {
    database = layout === 'worlds' ? Roster.worldDraft() : Compiler.templates.find(t => t.id === 'gauntlets').draft();
  } else {
    database = Roster.draft();
    const slots = layout === 'custom' ? counts : databaseLayouts[layout].counts;
    requireValue(slots && Object.entries(slots).every(([r,n]) => StudioIdentity.regions.includes(r) && Number.isInteger(n) && n >= 0), 'Enter whole club counts.');
    const total = Object.values(slots).reduce((a,b) => a+b, 0);
    requireValue(total >= 2 && total <= 256, 'Choose between 2 and 256 clubs in total.');
    for (const [region, n] of Object.entries(slots)) for (let i = 0; i < n; i++) database = Roster.addTeam(database, region);
  }
  database.name = name.trim();
  Roster.validate(database);
  if (populate) database = Compiler.fill(database);
  return databaseProject(database, year);
}

function databaseProject(database, year) {
  requireValue(Number.isInteger(year) && year >= 1900 && year <= 9999, 'Choose a season between 1900 and 9999.');
  const calendar = calendarForDatabase(database);
  calendar.name = database.name;
  return workspace(calendar, database, null, {startingSeason: year});
}

function missingRoles(database, tid) {
  const roles = new Set(database.players.filter(p => p.tid === tid).map(p => p.role));
  return Roster.roles.filter(role => !roles.has(role));
}

function fillLineups(database, seed, tid = null) {
  const targets = database.teams.filter(t => tid === null || t.tid === tid);
  for (const team of targets) {
    const missing = missingRoles(database, team.tid);
    if (missing.length + database.players.filter(p => p.tid === team.tid).length > 10 && missing.length)
      throw Error(team.region + ' needs room for ' + missing.join(', ') + '. Move a player to free agency first.');
  }
  // The compiler uses this same generator for new careers.
  if (tid === null) return Compiler.fill(database, seed);
  const team = targets[0];
  requireValue(team, 'Select a club.');
  let result = database;
  for (const role of missingRoles(database, tid))
    result = Roster.addPlayer(result, {country: team.studioHomeCountry, tid, role});
  return result;
}

function legacyRosterInfo(file) {
  requireValue(Array.isArray(file?.teams) && file.teams.length && file.teams.length <= 256 && Array.isArray(file.players), 'Choose a MOBA GM league or roster with clubs and players.');
  const attrs = StudioIdentity.attributes(file);
  const year = Number(attrs.season ?? file.startingSeason);
  const fallbackYear = Number.isInteger(year) && year >= 1900 && year <= 9999 ? year : 2026;
  const groups = new Map();
  for (const t of file.teams) {
    const cid = String(t.cid ?? 0);
    if (!groups.has(cid)) groups.set(cid, {cid, count: 0, unknown: 0, regions: new Set()});
    const group = groups.get(cid);
    group.count++;
    if (StudioIdentity.regions.includes(t.country)) group.regions.add(t.country);
    else group.unknown++;
  }
  for (const group of groups.values()) group.name = attrs.confs?.find?.(c => String(c.cid) === group.cid)?.name || 'Conference ' + group.cid;
  return {year: fallbackYear, groups: [...groups.values()]};
}

function convertLegacyRoster(file, name, year, regionMap, onlyRegion = '') {
  const db = Roster.draft();
  db.name = name.trim();
  const info = legacyRosterInfo(file);
  const changes = {inactive: 0, outside: 0, handles: 0, abbreviations: 0, countries: 0, ages: 0, ratings: 0};
  const tidy = (value, max) => String(value ?? '').replace(/[<>\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
  const sourceIds = new Set();
  const teams = [];
  for (const t of file.teams) {
    requireValue(Number.isSafeInteger(t.tid) && t.tid >= 0 && !sourceIds.has(t.tid), 'Every source club needs a unique, nonnegative team ID.');
    sourceIds.add(t.tid);
    const region = StudioIdentity.regions.includes(t.country) ? t.country : regionMap[String(t.cid ?? 0)];
    requireValue(StudioIdentity.regions.includes(region), 'Assign a region for every unmapped conference.');
    if (!onlyRegion || region === onlyRegion) teams.push({t, region});
  }
  requireValue(teams.length >= 2, 'Select a region with at least two clubs.');
  const shape = databaseShape({teams:teams.map(x => ({country:x.region}))});
  const order = shape?.regions || StudioIdentity.regions;
  teams.sort((a,b) => order.indexOf(a.region) - order.indexOf(b.region) || a.t.tid - b.t.tid);
  const mapped = new Map(), abbreviations = new Set(), handles = new Set(), playerIds = new Set();
  function unique(value, used, max, key) {
    let result = value, suffix = 1;
    while (used.has(result.toLowerCase())) {
      const tail = '-' + (++suffix);
      result = value.slice(0, max - tail.length) + tail;
    }
    if (result !== value) changes[key]++;
    used.add(result.toLowerCase());
    return result;
  }
  for (const {t, region} of teams) {
    const tid = db.teams.length;
    const home = StudioIdentity.homeRegion(t.studioHomeCountry) === region ? t.studioHomeCountry : StudioEcosystem.countries[region][0];
    const label = tidy(t.region || t.name, 100) || 'Club ' + (tid+1);
    db.teams.push({tid, region:label, name:tidy(t.name,100)||label, abbrev:unique(tidy(t.abbrev,24)||'ORG'+(tid+1),abbreviations,24,'abbreviations'), country:region, studioHomeCountry:home,
      studioLanguage:tidy(t.studioLanguage,60)||Roster.data.names[home].language, studioDefaultColor:[t.studioDefaultColor,t.colors?.[0]].find(c=>/^#[0-9a-f]{6}$/i.test(c))||'#508568'});
    mapped.set(t.tid, tid);
  }
  const aliases = {'USA':'United States','South Korea':'Korea'};
  const roleAliases = {JUNGLE:'JGL',JG:'JGL',SUPPORT:'SUP',BOT:'ADC',BOTTOM:'ADC',MIDDLE:'MID'};
  const reservedIds = new Set(file.players.map(p=>p.pid).filter(id=>Number.isSafeInteger(id) && id>=0));
  let nextId = 0;
  for (const p of file.players) {
    if (Number.isInteger(p.tid) && p.tid < -1) {changes.inactive++; continue;}
    requireValue(p.tid === -1 || sourceIds.has(p.tid), 'Player ' + (p.userID || p.pid || '') + ' references an unknown club.');
    if (p.tid >= 0 && !mapped.has(p.tid)) {changes.outside++; continue;}
    const tid = p.tid === -1 ? -1 : mapped.get(p.tid), club = db.teams[tid];
    const rating = Array.isArray(p.ratings) ? p.ratings.at(-1) || {} : {};
    let country = p.born?.country || p.country;
    country = aliases[country] || country;
    const residency = p.residency || p.born?.loc || rating.region;
    if (!StudioIdentity.countries.includes(country)) {
      country = club?.studioHomeCountry || StudioEcosystem.countries[residency]?.[0] || 'United States';
      changes.countries++;
    }
    const homeRegion = StudioIdentity.regions.includes(residency) ? residency : StudioIdentity.homeRegion(country);
    if (onlyRegion && tid === -1 && homeRegion !== onlyRegion) {changes.outside++;continue;}
    const rawRole = String(p.pos || rating.pos || p.role || '').toUpperCase();
    const role = roleAliases[rawRole] || rawRole;
    requireValue(Roster.roles.includes(role), 'Unrecognized role for ' + (p.userID || 'player '+p.pid) + '. Set TOP, JGL, MID, ADC or SUP in the source.');
    let pid = p.pid;
    if (!Number.isSafeInteger(pid) || pid < 0 || playerIds.has(pid)) {
      while (reservedIds.has(nextId) || playerIds.has(nextId)) nextId++;
      pid = nextId++;
    }
    playerIds.add(pid);
    const rawAge = Number.isInteger(p.age) ? p.age : Number.isInteger(p.born?.year) ? info.year-p.born.year : null;
    const age = Math.min(45,Math.max(16,rawAge ?? 19));
    if (age !== rawAge) changes.ages++;
    const languages = (Array.isArray(p.languages)?p.languages:[]).map(l=>tidy(l,60)).filter(Boolean).slice(0,32);
    const player = {pid, tid, role, age, userID:unique(tidy(p.userID,100)||'Player'+(pid+1),handles,100,'handles'), firstName:tidy(p.firstName,100)||'Player',lastName:tidy(p.lastName,100)||String(pid+1),
      country,residency:homeRegion,gender:(p.gender||p.born?.maleFemale)==='Female'?'Female':'Male',languages:languages.length?languages:[Roster.data.names[country].language]};
    for (const [key,value,max] of [['baseRating',p.baseRating??rating.ovr,80],['potential',p.potential??rating.pot,100]]) {
      if (Number.isFinite(value)) {player[key]=Math.max(20,Math.min(max,Math.round(value)));if (player[key]!==value)changes.ratings++;}
    }
    if (Number.isFinite(p.contract?.amount)) player.salary=Math.min(999000,Math.max(15000,Math.round(p.contract.amount/10)*10));
    if (Number.isInteger(p.contract?.exp)) player.contractYears=Math.min(5,Math.max(1,p.contract.exp-info.year+1));
    db.players.push(player);
  }
  Roster.validate(db);
  if(file.teams.some(t=>t.parentTid!=null)){
    requireValue(!onlyRegion,'Choose all regions to preserve academy links and their competition calendar.');
    const calendar=file.studioProject||StudioIdentity.attributes(file).studioProject;
    requireValue(calendar,'An affiliated roster needs its original competition calendar.');
    const original=new Map([...mapped].map(([source,dest])=>[dest,source]));
    for(const player of db.players)if(player.tid>=0)player.tid=original.get(player.tid);
    for(const t of db.teams){t.tid=original.get(t.tid);const src=file.teams.find(row=>row.tid===t.tid);if(src.parentTid!=null)t.parentTid=src.parentTid;}
    const project=workspace(copy(calendar),db,null,{startingSeason:year});syncAcademies(project);
    return {project,changes};
  }
  return {project:databaseProject(db,year),changes};
}

function renameClubList(database, region, text) {
  const clubs = database.teams.filter(t => t.country === region);
  const lines = text.trim().split(/\r?\n/);
  requireValue(clubs.length > 0 && lines.length === clubs.length, 'Enter one row for each of the ' + clubs.length + ' clubs. Add new clubs with Add club.');
  const replacements = new Map();
  lines.forEach((line, index) => {
    const cells = line.split('\t').map(s=>s.trim());
    requireValue(cells.length === 2 && cells[0] && cells[1], 'Row '+(index+1)+' needs a club name and a code in two columns separated by a tab.');
    const [regionName,abbrev] = cells;
    requireValue(regionName.length<=100 && abbrev.length<=24,'Row '+(index+1)+' exceeds the name or code length limit.');
    const team=clubs[index];
    replacements.set(team.tid, {...team,region:regionName,name:regionName===team.region?team.name:regionName,abbrev});
  });
  const result={...database,teams:database.teams.map(t=>replacements.get(t.tid)||t)};
  const seen=new Set();
  for(const team of result.teams){
    const code=team.abbrev.toLowerCase();
    requireValue(!seen.has(code),'Club code '+team.abbrev+' appears more than once. Give each club a unique code.');
    seen.add(code);
  }
  return Roster.validate(result);
}
