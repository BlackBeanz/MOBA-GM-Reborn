import React from 'react';
import {g} from '../../common';
import Live from '../../../editor/live-tournament.js';
import Branding from '../../common/clubPresentation.cjs';
import {ClubLogo,ClubLink,settings} from './CompetitionTeamLink';

// Shared visual identity for full standings, competition tables and the overview.
export const standingRegion=(team,confs=g.confs,divs=g.divs)=>Live.conferenceLabel({...team,country:team?.country||g.teamCountryCache?.[team?.tid]},confs,divs);
export default function StandingRow({team,position,region,regionTitle,season,label,children,details,className='',branding=settings(),participant}){
    const tid=team.tid, style=Branding.standingsStyle(participant?participant.color(tid):branding.colors[tid],branding);
    const managed=participant?participant.managed?.(tid):tid===g.userTid;
    return <tr className={['rb-standing-row',managed?'rb-managed-row':'',style?'rb-standing-branded':'',className].filter(Boolean).join(' ')} ref={node=>Branding.applyVars(node,style,Branding.standingKeys)}>
        <td>{position}</td>
        <td className="rb-standing-club rb-standing-logo">
            {style?(participant?participant.watermark?.(tid):<ClubLogo tid={tid} team={team} className="rb-standing-watermark" size={176}/>):null}
            <div className="rb-standing-identity">
                <span className="rb-standing-region" title={regionTitle||region||'Region unavailable'}>{region||'–'}</span>
                <div className="rb-standing-name">
                    {participant?participant.link(tid):<ClubLink tid={tid} team={team} season={season} label={label} plain/>}
                    {managed?<small className="rb-your-club">{participant?'Your players':'Your club'}</small>:null}
                    {details}
                </div>
            </div>
        </td>
        {children}
    </tr>;
}
