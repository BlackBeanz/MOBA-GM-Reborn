import React from 'react';
import {PHASE, PHASE_TEXT, g} from '../../common';
import {setTitle, toWorker} from '../util';
import {DownloadDataLink} from '../components';
import PortableSave from '../../common/portableSave';

const categories = [{
    objectStores: "players,releasedPlayers,awards",
    name: "Players",
    desc: "Player identities, ratings and awards.",
    checked: true,
}, {
    objectStores: "playerStats",
    name: "Player Stats",
    desc: "All player stats.",
    checked: true,
}, {
    objectStores: "playerChampData",
    name: "Player Champion Data Deleted",
    desc: "All player champion data will be deleted if this is checked. This can help enable you to export very large leagues that your computer's memory can't handle.",
    checked: false,
}, {
    objectStores: "teams,teamSeasons,teamStats",
    name: "Teams",
    desc: "All team info and stats.",
    checked: true,
}, {
	objectStores: "champions",
	name: "Champions",
	desc: "Basic champion info.",
	checked: true
}, {
	objectStores: "championPatch",
	name: "Champion Patch",
	desc: "Champion patch info.",
	checked: true
}, {
	objectStores: "schedule,playoffSeries,msiSeries",
    name: "Schedule",
    desc: "Current regular season schedule, spring playoffs series, and summer playoff series.",
    checked: true,
}, {
/*    objectStores: "draftPicks",
    name: "Draft Picks",
    desc: "Traded draft picks.",
    checked: true,
}, {*/
    objectStores: "trade,negotiations,gameAttributes,draftOrder,messages,events,playerFeats",
    name: "Game State",
    desc: "Keep selected for a career backup.",
    checked: true,
}, {
    objectStores: "games",
    name: "Box Scores",
    desc: <span className="text-danger">Select to keep match reports. Large careers may take longer to export.</span>,
    checked: true,
}];

function genFilename(data) {
    const leagueName = data.meta !== undefined ? data.meta.name : `League ${g.lid}`;

    let filename = `MOBAGM_${leagueName.replace(/[^a-z0-9]/gi, '_')}_${g.season}_${g.PHASE_TEXT[g.phase].replace(/[^a-z0-9]/gi, '_')}`;

    if (g.phase === g.PHASE.REGULAR_SEASON && data.hasOwnProperty("teams")) {
        const season = data.teams[g.userTid].seasons[data.teams[g.userTid].seasons.length - 1];
        filename += `_${season.won}-${season.lost}`;
    }

    if (g.phase === g.PHASE.MSI && data.hasOwnProperty("msiSeries")) {
        // Most recent series info
        const msiSeries = data.msiSeries[data.msiSeries.length - 1];
        const rnd = msiSeries.currentRound;
        filename += `_Round_${msiSeries.currentRound + 1}`;

        // Find the latest playoff series with the user's team in it
        const series = msiSeries.series;
     /*   for (let i = 0; i < series[rnd].length; i++) {
            if (series[rnd][i].home.tid === g.userTid) {
                filename += `_${series[rnd][i].home.won}-${series[rnd][i].away.won}`;
            } else if (series[rnd][i].away.tid === g.userTid) {
                filename += `_${series[rnd][i].away.won}-${series[rnd][i].home.won}`;
            }
        }*/
    }

    if (g.phase === g.PHASE.PLAYOFFS && data.hasOwnProperty("playoffSeries")) {
        // Most recent series info
        const playoffSeries = data.playoffSeries[data.playoffSeries.length - 1];
        const rnd = playoffSeries.currentRound;
        filename += `_Round_${playoffSeries.currentRound + 1}`;

        // Find the latest playoff series with the user's team in it
        const series = playoffSeries.series;
     /*   for (let i = 0; i < series[rnd].length; i++) {
            if (series[rnd][i].home.tid === g.userTid) {
                filename += `_${series[rnd][i].home.won}-${series[rnd][i].away.won}`;
            } else if (series[rnd][i].away.tid === g.userTid) {
                filename += `_${series[rnd][i].away.won}-${series[rnd][i].home.won}`;
            }
        }*/
    }

    return `${filename}.json`;
}

class ExportLeague extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            data: null,
            filename: null,
            status: null,
            generating: false,
            compressed: PortableSave.gzipAvailable(),
        };
        this.handleSubmit = this.handleSubmit.bind(this);
    }

    async handleSubmit(e) {
        e.preventDefault();
        if (this.state.generating) return;
        const compressed = this.state.compressed;

        this.setState({
            data: null,
            filename: null,
            status: 'Generating...',
            generating: true,
        });

        // Get array of object stores to export
        const objectStores = [...e.target.getElementsByTagName('input')]
            .filter(input => input.type === 'checkbox' && input.checked)
            .map(input => input.value)
            .join(",")
            .split(",");

        // Can't export player stats without players
        if (objectStores.includes("playerStats") && !objectStores.includes("players")) {
            this.setState({
                data: null,
                filename: null,
                status: <span className="text-danger">You can't export player stats without exporting players!</span>,
                generating: false,
            });
            return;
        }

        try {
            const data = await toWorker('exportLeague', objectStores);
            const filename = genFilename(data) + (compressed ? '.gz' : '');
            const blob = await PortableSave.encodeLeague(data, compressed);
            this.setState({data: blob, filename, status: null, generating: false});
        } catch (error) {
            this.setState({data: null, filename: null, generating: false,
                status: <span className="text-danger">{error.message || String(error)}</span>});
        }
    }

    render() {
        setTitle('Export League');

        return <div>
            <h1>Export League</h1>

            <p>Save a portable copy of your career. For a full backup, include match reports and leave player champion data intact. <a href="/customRosters">Import and export help</a></p>

            <form onSubmit={this.handleSubmit}>
                {categories.map(cat => <div key={cat.name} className="checkbox">
                    <label>
                        <input type="checkbox" value={cat.objectStores} defaultChecked={cat.checked} disabled={this.state.generating} /> {cat.name}
                        <p className="help-block">{cat.desc}</p>
                    </label>
                </div>)}
                <div className="form-group">
                    <label htmlFor="career-export-format">File format</label>
                    <select id="career-export-format" className="form-control" value={this.state.compressed ? 'gzip' : 'json'} disabled={this.state.generating} onChange={e => this.setState({compressed: e.target.value === 'gzip'})}>
                        <option value="gzip" disabled={!PortableSave.gzipAvailable()}>Compressed JSON (.json.gz) — recommended</option>
                        <option value="json">Uncompressed JSON (.json) — editors and older builds</option>
                    </select>
                    <p className="help-block">Compression preserves all selected data. Leave champion data intact for career backups.</p>
                </div>
                <button type="submit" className="btn btn-primary" disabled={this.state.generating}>Export League</button>
            </form>

            <p style={{marginTop: '1em'}}>
                <DownloadDataLink
                    data={this.state.data}
                    downloadText="Download Exported League File"
                    mimeType={this.state.data ? this.state.data.type : "application/json"}
                    filename={this.state.filename}
                    status={this.state.status}
                />
            </p>
        </div>;
    }
}

export default ExportLeague;
