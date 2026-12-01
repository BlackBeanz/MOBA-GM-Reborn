// @flow

import React from 'react';
import {g} from '../../common';
import {BracketTeam} from './CompetitionTeamLink';

type SeriesTeam = {
    seed: number,
    tid: number,
    won?: number,
};

const PlayoffMatchupGroups = ({season, series}: {
    season: number,
    series?: {
        away: SeriesTeam,
        home: SeriesTeam,
    },
}) => {
    if (series === null || series === undefined || series.home === undefined || series.home.tid === undefined) {
        return null;
    }

//    const homeWon = series.home.hasOwnProperty("won") && series.home.won >= 4;
    //const awayWon = series.away.hasOwnProperty("won") && series.away.won >= 4;
    const homeWon = series.home.hasOwnProperty("won") && series.home.won >= 20;
    const awayWon = series.away.hasOwnProperty("won") && series.away.won >= 20;

	if (series.away.placement === series.home.placement ) {
			return <div>
				<BracketTeam tid={series.home.tid} season={season} prefix={String(series.home.placement)} winner={homeWon} score={series.home.won}/>


			</div>;		


	} else {
		return <div>
			<BracketTeam tid={series.home.tid} season={season} prefix={String(series.home.placement)} winner={homeWon} score={series.home.won}/>


			<BracketTeam tid={series.away.tid} season={season} prefix={String(series.away.placement)} winner={awayWon} score={series.away.won}/>
</div>;
	}
		
};

PlayoffMatchupGroups.propTypes = {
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




export default PlayoffMatchupGroups;
