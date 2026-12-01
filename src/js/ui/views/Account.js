// @flow
import React from 'react';
import {setTitle} from '../util';

const Account = ({achievements}: {achievements: Object[]}) => {
    setTitle('Achievements');
    const earned = achievements.filter(a => a.count > 0).length;
    return <div>
        <div className="reborn-welcome">
            <span className="reborn-eyebrow">LOCAL PROFILE</span>
            <h1>Achievements</h1>
            <p>{earned} of {achievements.length} achievements unlocked. Your progress is stored in this browser; no online account is required.</p>
        </div>
        <div className="row">
            {achievements.map(a => <div className="col-sm-6 col-md-4" key={a.slug}>
                <div className="reborn-achievement">
                    <span className="reborn-eyebrow">{a.count > 0 ? `UNLOCKED · ${a.count}` : 'LOCKED'}</span>
                    <h4>{a.name}</h4><p>{a.desc}</p>
                </div>
            </div>)}
        </div>
    </div>;
};
Account.defaultProps = {achievements: []};
export default Account;
