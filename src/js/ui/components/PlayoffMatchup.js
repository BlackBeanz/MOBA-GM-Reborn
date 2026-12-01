// @flow

import React from 'react';
import {g} from '../../common';
import {BracketTeam} from './CompetitionTeamLink';

type SeriesTeam = {
    seed: number,
    tid: number,
    won?: number,
};

const PlayoffMatchup = ({season, series}: {
    season: number,
    series?: {
        away: SeriesTeam,
        home: SeriesTeam,
    },
}) => {
    if (series === null || series === undefined || series.home === undefined || series.home.tid === undefined) {
        return null;
    }

    const homeWon = series.home.hasOwnProperty("won") && series.home.won === g.playoffWins;
    const awayWon = series.away.hasOwnProperty("won") && series.away.won === g.playoffWins;

	if (series.away.seed === series.home.seed ) {
		return <div>
			<BracketTeam tid={series.home.tid} season={season} prefix={String(series.home.seed)} winner={homeWon}/>


		</div>;		

	//} else if (series && series.home.tid) {*/
//	if (series && series.home.tid) {
	//} else if (series && series.home.tid) {	
	
	} else if (series.away.placement) {
		
		return <div>
			<BracketTeam tid={series.home.tid} season={season} prefix={String(series.home.placement)} winner={homeWon} score={series.home.won}/>


			<BracketTeam tid={series.away.tid} season={season} prefix={String(series.away.placement)} winner={awayWon} score={series.away.won}/>
</div>;		
			

	} else {	
		return <div>
			<BracketTeam tid={series.home.tid} season={season} prefix={String(series.home.seed)} winner={homeWon} score={series.home.won}/>


			<BracketTeam tid={series.away.tid} season={season} prefix={String(series.away.seed)} winner={awayWon} score={series.away.won}/>
</div>;		
		
/*	} else {
		return  <div>
		</div>;		*/


	}
};

PlayoffMatchup.propTypes = {
    season: React.PropTypes.number.isRequired,
    series: React.PropTypes.shape({
        away: React.PropTypes.shape({
            seed: React.PropTypes.number.isRequired,
            tid: React.PropTypes.number.isRequired,
            won: React.PropTypes.number,
        }),
        home: React.PropTypes.shape({
            seed: React.PropTypes.number.isRequired,
            tid: React.PropTypes.number.isRequired,
            won: React.PropTypes.number,
        }),
    }),
};




export default PlayoffMatchup;
