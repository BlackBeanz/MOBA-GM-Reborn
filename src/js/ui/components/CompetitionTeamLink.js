import React from 'react';
import {g,helpers} from '../../common';
import History from './unifiedHistory.cjs';
import Presentation from '../../common/clubPresentation.cjs';
export const settings=()=>Presentation.normalize(g.clubPresentation,g.numTeams||g.teamAbbrevsCache?.length||256);
export const readColors=()=>settings().colors;
export function legacyColors(){try{return Presentation.normalize({colors:JSON.parse(localStorage.getItem(`reborn.clubColors.${g.lid}`)||'{}')},g.numTeams).colors;}catch(e){return {};}}
export const teamName=(team)=>Presentation.teamLabel(team,settings(),g);
export function clubUrl(tid,season){const path=History.teamPath(tid,g.teamAbbrevsCache,season);return path?helpers.leagueUrl(path):null;}
export const ClubLink=({tid,label,team,season,color,title,prefix,plain=false})=>{const href=clubUrl(tid,season),c=color===undefined?readColors()[tid]:color,full=!Number.isInteger(tid)||tid<0?'–':teamName(team||{tid}),text=[prefix,label||full].filter(Boolean).join(' · '),style=!plain&&History.validColor(c)?{backgroundColor:c,color:History.colorInk(c),borderRadius:3,padding:'1px 4px'}:undefined;return href?<a className="rb-club-link" href={href} style={style} title={title||text}>{text}</a>:<span style={style} title={title||text}>{text}</span>;};

// Shared participant bubble: the organization color covers the entire row, not just the link.
export const BracketTeam=({tid,score,winner=false,label,season,prefix,height})=>{const style=Presentation.bracketStyle(readColors()[tid]),known=Number.isInteger(tid)&&tid>=0;return <div className={'rb-bracket-team'+(style?' rb-bracket-branded':'')+(winner?' rb-bracket-winner':'')+(known&&tid===g.userTid?' rb-bracket-managed':'')} ref={node=>Presentation.applyVars(node,style,Presentation.bracketKeys)} style={height?{height}:undefined}><span className="rb-bracket-name">{known?<ClubLink tid={tid} label={label} season={season} prefix={prefix} plain/>:tid===null?'Bye':'TBD'}{winner?<span className="rb-bracket-win" title="Series winner" aria-label="Series winner"> ✓</span>:null}</span><span className="rb-bracket-score">{score??'–'}</span></div>;};
