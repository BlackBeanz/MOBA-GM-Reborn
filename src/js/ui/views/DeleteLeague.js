
import React from 'react';
import {helpers} from '../../common';
import {realtimeUpdate, setTitle, toWorker} from '../util';

class DeleteLeague extends React.Component {
    constructor(props) {
        super(props);
        this.state = {deleting: false};
    }

    async handleDeleteLeague(lid) {
        this.setState({deleting: true});
        await toWorker('removeLeague', lid);
        realtimeUpdate([], "/");
    }

    render() {
        const {lid, name, numGames, numPlayers, numSeasons} = this.props;

        setTitle(`Delete League ${lid}?`);

        let message;
        if (name !== undefined) {
            message = <p>Deleting {name} permanently removes {helpers.numberWithCommas(numSeasons)} seasons, {helpers.numberWithCommas(numPlayers)} players, and {helpers.numberWithCommas(numGames)} games from this career. Export a backup first.</p>;
        } else {
            message = <p>Deleting this career permanently removes its seasons, players and matches. Export a backup first.</p>;
        }

        return <div>
            <h1>Delete career?</h1>

            {message}

            <button
                className="btn btn-danger"
                disabled={this.state.deleting}
                onClick={() => this.handleDeleteLeague(lid)}
                style={{float: 'left', marginRight: '1em'}}
            >
                Delete career
            </button>
            <a disabled={this.state.deleting} className="btn btn-default" href="/">
                Cancel
            </a>
        </div>;
    }
}

DeleteLeague.propTypes = {
    lid: React.PropTypes.number.isRequired,
    name: React.PropTypes.string,
    numGames: React.PropTypes.number,
    numPlayers: React.PropTypes.number,
    numSeasons: React.PropTypes.number,
};

export default DeleteLeague;