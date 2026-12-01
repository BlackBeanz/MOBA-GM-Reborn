import React from 'react';
import {economyEffects} from '../../common/competitiveEconomy.mjs';
import {g,helpers} from '../../common';
import {competitionUrl} from './CompetitionNavigation';
import Live from '../../../editor/live-tournament.js';
import History from './unifiedHistory.cjs';
import {ClubLink,teamName} from './CompetitionTeamLink';

const money=n=>helpers.formatCurrency(n/1000,'M',3);
const ledger=()=>Live.careerLedger(g.studioCareerLedger,g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory);
const label=e=>`${e.year} ${e.split} · ${e.name}`;
const teamLabel=(e,tid)=>teamName(e.teams.find(t=>t.tid===tid)||{tid});
const editionLink=e=><a href={competitionUrl(e)}>{label(e)}</a>;
export const TeamStudioCareer=({tid,history=[]})=>{
 const entries=ledger(),available=new Set(Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers).map(Live.editionKey)),rows=History.teamRows(history,entries,tid,Number(g.gameType)>=6,g.gameType,g.yearType),modular=rows.filter(r=>r.kind==='modular'),reputation=Live.reputation(entries,g.season).find(r=>r.tid===tid);
 return <section className="rb-panel"><div className="rb-section-head"><h2>Competition history</h2><span className="small text-muted">Regular season, native and modular results</span></div>{reputation?<p><strong>{reputation.score.toFixed(1)} / 100</strong> competitive reputation · {reputation.seasonPoints.toFixed(1)} rated points this season</p>:null}<p><strong>{modular.filter(r=>r.champion).length}</strong> modular titles · {modular.length} recorded editions · {money(modular.reduce((n,r)=>n+r.prize,0))} total prizes</p><div className="table-responsive"><table className="table table-condensed table-striped rb-career-table"><thead><tr><th>Year</th><th>Split</th><th>Event</th><th>Placement</th><th>Series W–L</th><th>Games W–L</th><th>Prize</th><th>Prestige</th><th>Raw reputation pts</th></tr></thead><tbody>{rows.map(r=><tr key={r.key}><td>{r.year}</td><td>{r.split}</td><td>{r.edition&&available.has(Live.editionKey(r.edition))?<a href={competitionUrl(r.edition)}>{r.event}</a>:<a href={helpers.leagueUrl(['event_history',r.year,r.split])}>{r.event}</a>}</td><td>{r.champion?'Champion':r.place||(r.kind==='native'?'Recorded rounds: '+r.nativeRounds:'–')}</td><td>{r.record?`${r.record.seriesWins}–${r.record.seriesLosses}`:'–'}</td><td>{Number.isFinite(r.w)&&Number.isFinite(r.l)?`${r.w}–${r.l}`:'–'}</td><td>{r.edition?money(r.prize):'–'}</td><td>{r.edition?Live.prestigeLabel(r.edition.prestige):'–'}</td><td>{r.edition?.prestige?Live.reputationPoints(r.edition,tid).toFixed(1):'–'}</td></tr>)}</tbody></table></div>{!rows.length?<p>No recorded events yet.</p>:null}<p className="small text-muted">Native results use recorded round flags, not inferred game totals. Detailed legacy season records remain available below. Modular placements show final-stage order; earlier-stage exits are not assigned final-stage ranks.</p></section>;
};
export const StudioTitleLedger=()=>{const rows=ledger();return rows.length?<section className="rb-panel"><h2>Career championship ledger</h2><p className="small text-muted">Retained independently of the detailed bracket archive. Includes historical editions with partial records.</p><div className="table-responsive"><table className="table table-condensed table-striped"><thead><tr><th>Edition</th><th>Champion</th><th>Runner-up</th><th>Games</th><th>Prizes paid</th></tr></thead><tbody>{rows.map(e=><tr key={Live.editionKey(e)}><td>{editionLink(e)}</td><td>{<ClubLink tid={e.champion.tid} team={e.champion}/>}</td><td>{e.placements.length>1?teamLabel(e,e.placements[1]):'–'}</td><td>{e.games??'–'}</td><td>{money(e.payments.reduce((n,p)=>n+p.amount,0))}</td></tr>)}</tbody></table></div></section>:null;};

// Read-only rankings computed from completed, rated editions; native results are not silently estimated.
export const CompetitionReputation=()=>{
 const entries=ledger(),rows=Live.reputation(entries,g.season),delta=Live.replacementOwnerDelta(entries,g.season,g.userTid);
 const effects=economyEffects(rows.find(r=>r.tid===g.userTid)?.score||0);
 const names=new Map();for(const e of entries.slice().reverse())for(const t of e.teams)names.set(t.tid,teamName(t));
 return <section className="rb-panel"><div className="rb-section-head"><h2>Competitive reputation</h2><span className="small text-muted">Rated competitions · {g.season}</span></div>
 <p className="small text-muted">Score out of 100, derived from completed rated events. Annual points are capped at 100 and halve in weight every three years. Native and unrated events do not contribute.</p>
 <p>Current club benefits: sponsorship +{(effects.sponsorBoost*100).toFixed(1)}%, merchandising +{(effects.merchBoost*100).toFixed(1)}%, viewers +{(effects.attendanceBoost*100).toFixed(1)}% before caps, negotiation resistance relief {effects.moodRelief.toFixed(3)}.</p>
 {rows.length?<div className="table-responsive"><table className="table table-condensed table-striped"><thead><tr><th>Rank</th><th>Club</th><th>Reputation / 100</th><th>This season points</th><th>Rated editions</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.tid} className={r.tid===g.userTid?'info':''}><td>{i+1}</td><td>{g.teamAbbrevsCache?.[r.tid]||names.get(r.tid)||`#${r.tid}`}{r.tid===g.userTid?' (Your club)':''}</td><td><strong>{r.score.toFixed(1)}</strong></td><td>{r.seasonPoints.toFixed(1)}</td><td>{r.editions}</td></tr>)}</tbody></table></div>:<p>No rated results yet. Set a competition's prestige in Studio to start earning reputation.</p>}
 {entries.some(e=>e.year===g.season&&e.split==='Summer'&&e.replacesNative&&e.detail&&e.prestige>0)?<p className="small">Your club's replacement championship contribution to this season's owner playoff feedback: <strong>{delta>0?'+':''}{delta.toFixed(3)}</strong>. Normal grace-period rules apply.</p>:null}</section>;
};
