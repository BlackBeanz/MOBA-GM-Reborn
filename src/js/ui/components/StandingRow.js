import React from 'react';
import {g} from '../../common';
import Live from '../../../editor/live-tournament.js';
import Branding from '../../common/clubPresentation.cjs';
import Crest from '../../common/clubCrest.cjs';
import {ClubLink,settings} from './CompetitionTeamLink';

// Shared visual identity for full standings, competition tables and the overview.
export const standingRegion=(team,confs=g.confs,divs=g.divs)=>Live.conferenceLabel({...team,country:team?.country||g.teamCountryCache?.[team?.tid]},confs,divs);
export default function StandingRow({team,position,region,regionTitle,season,label,children,details,className='',branding=settings()}){
    const tid=team.tid, style=Branding.standingsStyle(branding.colors[tid],branding);
    const fallback=Crest.crestPath(team.region||team.name||g.teamRegionsCache?.[tid],tid);
    const src=team.imgURL||fallback;
    const managed=tid===g.userTid;
    return <tr className={['rb-standing-row',managed?'rb-managed-row':'',style?'rb-standing-branded':'',className].filter(Boolean).join(' ')} ref={node=>Branding.applyVars(node,style,Branding.standingKeys)}>
        <td>{position}</td>
        <td className="rb-standing-club rb-standing-logo">
            {style?<img className="rb-standing-watermark" src={src} alt="" aria-hidden="true" onError={e=>{if(e.target.getAttribute('src')!==fallback)e.target.src=fallback;}}/>:null}
            <div className="rb-standing-identity">
                <span className="rb-standing-region" title={regionTitle||region||'Region unavailable'}>{region||'–'}</span>
                <div className="rb-standing-name">
                    <ClubLink tid={tid} team={team} season={season} label={label} plain/>
                    {managed?<small className="rb-your-club">Your club</small>:null}
                    {details}
                </div>
            </div>
        </td>
        {children}
    </tr>;
}
