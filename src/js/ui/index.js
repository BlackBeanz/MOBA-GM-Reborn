// @flow

/* eslint-disable import/first */
import page from 'page';
import {BUILD_ID,assertWorkerBuild} from '../common/runtimeBuild.mjs';
import React from 'react';
import ReactDOM from 'react-dom';
import api from './api';
import Controller from './components/Controller';
import StudioCompetitions from './views/StudioCompetitions';
import EventHistory from './views/EventHistory';
import {helpers,g} from '../common';
import processInputs from './processInputs';
import {ads, genStaticPage, initView, promiseWorker, toWorker} from './util';
import * as views from './views';
import type {Env} from '../common/types';

// source-map-support is no longer needed here because no Promise polyfill in the UI, only sometimes in the worker.

promiseWorker.register(([name, ...params]) => {
    if (!api.hasOwnProperty(name)) {
        throw new Error(`API call to nonexistant UI function "${name}" with params ${JSON.stringify(params)}`);
    }

    return api[name](...params);
});

const LocalAccount = <div className="container"><h1>Local edition</h1><p>Your leagues and achievements are stored in this browser. Online accounts and payments are disabled.</p><p>Use league export to back up your career.</p><a href="/">Return to leagues</a></div>;

const Manual = <div>
    <h1>Manual</h1>
    <p><a href="/manual">Open the manager guide</a></p>
</div>;

const genPage = (id, inLeague = true) => {
    const componentName = id.charAt(0).toUpperCase() + id.slice(1);

    return initView({
        id,
        inLeague,
        get: processInputs.hasOwnProperty(id) ? processInputs[id] : undefined,
        Component: views[componentName],
    });
};

(async () => {
    let heartbeatID = sessionStorage.getItem('heartbeatID');
    if (heartbeatID === null || heartbeatID === undefined) {
        heartbeatID = Math.random().toString(16).slice(2);
        sessionStorage.setItem('heartbeatID', heartbeatID);
    }

    const env: Env = {
        enableLogging: window.enableLogging,
        inCordova: window.inCordova,
        heartbeatID,
        tld: window.tld,
        useSharedWorker: window.useSharedWorker,

        // These are just legacy variables sent to the worker to be stored in idb.meta.attributes
        fromLocalStorage: {
            changesRead: localStorage.getItem('changesRead'),
            lastSelectedTid: localStorage.getItem('lastSelectedTid'),
            nagged: localStorage.getItem('nagged'),
        },
    };

    try {
        const runtime=await toWorker('runtimeBuild');
        assertWorkerBuild(runtime?.buildId,BUILD_ID);
        if(!runtime.engineVersions?.includes(3))throw Error('Worker does not support staged match engine V3');
        await toWorker('init', env);
    }catch(err){window.rebornStartupError?.(err.message||String(err));console.error(err);return;}

    ReactDOM.render(<Controller />, document.getElementById('content'));

    /*this.before((ctx) => {
            // Normal Cordova pages
            if (ctx.path.substr(0, 7) === 'file://') {
                ctx.path = ctx.path.substr(7);
            }

            // First load Cordova page
            if (ctx.path.includes('/index.html')) {
                ctx.path = '/';
            }
        }
    });*/

    // Non-league views
    page('/', genPage('dashboard', false));
    page('/new_league', genPage('newLeague', false));
    page('/delete_league/:lid', genPage('deleteLeague', false));
    //page('/manual', genStaticPage('manual', 'Manual', Manual, false));
    //page('/manual/:page', genStaticPage('manual', 'Manual', Manual, false));
    page('/manual', genPage('manual', false));
    page('/debugging', genPage('debugging', false));
    page('/customRosters', genPage('customRosters', false));
    page('/customChampions', genPage('customChampions', false));
    page('/customChampionPatch', genPage('customChampionPatch', false));
    page('/changes', genPage('changes', false));
    page('/account', genPage('account', false));
    page('/account/login_or_register', genStaticPage('localAccount', 'Local edition', LocalAccount, false));
    page('/account/lost_password', genStaticPage('localAccount', 'Local edition', LocalAccount, false));
    page('/account/reset_password/:token', genStaticPage('localAccount', 'Local edition', LocalAccount, false));
    page('/account/update_card', genStaticPage('localAccount', 'Local edition', LocalAccount, false));

    // League views
    page('/l/:lid', genPage('leagueDashboard'));
    page('/l/:lid/studio_competitions', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions}));
    page('/l/:lid/winter_championships', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:()=>({split:'Winter'})}));
    page('/l/:lid/representative_competitions', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:()=>({representative:true})}));
    page('/l/:lid/representative_teams', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:()=>({representative:true,teamDirectory:true})}));
    page('/l/:lid/representative_teams/:mode/:key', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:ctx=>({representative:true,teamDirectory:true,teamMode:ctx.params.mode,teamKey:ctx.params.key})}));
    page('/l/:lid/representative_competitions/:edition/team/:tid', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:ctx=>({representative:true,representativeEdition:ctx.params.edition,representativeTid:ctx.params.tid})}));
    page('/l/:lid/representative_competitions/:edition', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:ctx=>({representative:true,representativeEdition:ctx.params.edition})}));
    page('/l/:lid/competitions', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions}));
    page('/l/:lid/competitions/:edition', initView({id:'studioCompetitions', inLeague:true, Component:StudioCompetitions, get:ctx=>({edition:ctx.params.edition})}));
    const eventHistoryPage = (split) => initView({id:'eventHistory',inLeague:true,Component:EventHistory,get:ctx=>({year:ctx.params.season,split:split||ctx.params.split})});
    page('/l/:lid/event_history', eventHistoryPage());
    page('/l/:lid/event_history/:season', eventHistoryPage());
    page('/l/:lid/event_history/:season/:split', eventHistoryPage());
    page('/l/:lid/new_team', genPage('newTeam'));
    page('/l/:lid/inbox', genPage('inbox'));
    page('/l/:lid/message', genPage('message'));
    page('/l/:lid/message/:mid', genPage('message'));
    page('/l/:lid/standings', genPage('standings'));
    page('/l/:lid/standings/:season', genPage('standings'));
    page('/l/:lid/standings/:season/:conference', genPage('standings'));    
    page('/l/:lid/playoffs', genPage('playoffs'));
    page('/l/:lid/playoffs/:season', genPage('playoffs'));
    page('/l/:lid/playoffs/:season/:playoffsTypeSummer', genPage('playoffs'));
    page('/l/:lid/playoffs2', genPage('playoffs2'));
    page('/l/:lid/playoffs2/:season', genPage('playoffs2'));
    page('/l/:lid/playoffs2/:season/:playoffsTypeSpring', genPage('playoffs2'));
    //page('/l/:lid/msi', genPage('msi'));
    //page('/l/:lid/msi/:season', genPage('msi'));
    page('/l/:lid/league_finances', genPage('leagueFinances'));
    page('/l/:lid/league_finances/:season', genPage('leagueFinances'));
    page('/l/:lid/champion_basic', genPage('championBasic'));
    page('/l/:lid/champion_basic/:season', genPage('championBasic'));
    page('/l/:lid/champion_synergy', genPage('championSynergy'));
    page('/l/:lid/champion_synergy/:champion', genPage('championSynergy'));
    page('/l/:lid/champion_counter', genPage('championCounter'));
    page('/l/:lid/champion_counter/:champion', genPage('championCounter'));
    page('/l/:lid/champion_stats', genPage('championStats'));
    page('/l/:lid/champion_stats/:season', genPage('championStats'));
    page('/l/:lid/history', genPage('history'));
    page('/l/:lid/history/:season', genPage('history'));
    page('/l/:lid/season_recap', genPage('history'));
    page('/l/:lid/season_recap/:season', genPage('history'));
    page('/l/:lid/season_preview', genPage('seasonPreview'));
    page('/l/:lid/season_preview/:season', genPage('seasonPreview'));
    page('/l/:lid/history_MSI', genPage('historyMSI'));
    page('/l/:lid/history_MSI/:season', genPage('historyMSI'));
    page('/l/:lid/hall_of_fame', genPage('hallOfFame'));
    page('/l/:lid/edit_team_info', genPage('editTeamInfo'));
    page('/l/:lid/edit_champion_info', genPage('editChampionInfo'));
    page('/l/:lid/edit_champion_patch', genPage('editChampionPatch'));
    const clubById = initView({id:'roster',inLeague:true,Component:views.Roster,get:ctx=>{const tid=Number(ctx.params.tid);if(!Number.isInteger(tid)||tid<0||!g.teamAbbrevsCache?.[tid])return {redirectUrl:helpers.leagueUrl(['roster'])};return {tid,abbrev:g.teamAbbrevsCache[tid],season:helpers.validateSeason(ctx.params.season)};}});
    page('/l/:lid/roster_by_id/:tid',clubById);
    page('/l/:lid/roster_by_id/:tid/:season',clubById);
    page('/l/:lid/roster', genPage('roster'));
    page('/l/:lid/roster/:abbrev', genPage('roster'));
    page('/l/:lid/roster/:abbrev/:season', genPage('roster'));
    page('/l/:lid/schedule', genPage('schedule'));
    page('/l/:lid/schedule/:abbrev', genPage('schedule'));
    page('/l/:lid/team_finances', genPage('teamFinances'));
    page('/l/:lid/team_finances/:abbrev', genPage('teamFinances'));
    page('/l/:lid/team_finances/:abbrev/:show', genPage('teamFinances'));
    page('/l/:lid/team_history', genPage('teamHistory'));
    page('/l/:lid/team_history/:abbrev', genPage('teamHistory'));
    page('/l/:lid/coaching_market', genPage('coachingMarket'));
    page('/l/:lid/free_agents', genPage('freeAgents'));
    page('/l/:lid/trade', genPage('trade'));
    page('/l/:lid/trading_block', genPage('tradingBlock'));
    page('/l/:lid/draft', genPage('draft'));
    page('/l/:lid/picks_Bans', genPage('picksBans'));
  //  page('/l/:lid/bans_Picks2', genPage('bansPicks2'));
    page('/l/:lid/draft_summary', genPage('draftSummary'));
    page('/l/:lid/draft_summary/:season', genPage('draftSummary'));
    page('/l/:lid/game_log', genPage('gameLog'));
    page('/l/:lid/game_log/:abbrev', genPage('gameLog'));
    page('/l/:lid/game_log/:abbrev/:season', genPage('gameLog'));
    page('/l/:lid/game_log/:abbrev/:season/:gid', genPage('gameLog'));
    page('/l/:lid/game_log/:abbrev/:season/:gid/:view', genPage('gameLog'));
    page('/l/:lid/leaders', genPage('leaders'));
    page('/l/:lid/leaders/:season', genPage('leaders'));
    page('/l/:lid/player_ratings', genPage('playerRatings'));
    page('/l/:lid/player_ratings/:abbrev', genPage('playerRatings'));
    page('/l/:lid/player_ratings/:abbrev/:season', genPage('playerRatings'));
    page('/l/:lid/player_stats', genPage('playerStats'));
    page('/l/:lid/player_stats/:abbrev', genPage('playerStats'));
    page('/l/:lid/player_stats/:abbrev/:season', genPage('playerStats'));
    page('/l/:lid/player_stats/:abbrev/:season/:statType', genPage('playerStats'));
    page('/l/:lid/player_stats/:abbrev/:season/:statType/:playoffs', genPage('playerStats'));
    page('/l/:lid/team_stats', genPage('teamStats'));
    page('/l/:lid/team_stats/:season', genPage('teamStats'));
    page('/l/:lid/player/:pid', genPage('player'));
    page('/l/:lid/negotiation', genPage('negotiationList'));
    page('/l/:lid/negotiation/:pid', genPage('negotiation'));
    page('/l/:lid/player_rating_dists', genPage('playerRatingDists'));
    page('/l/:lid/player_rating_dists/:season', genPage('playerRatingDists'));
    page('/l/:lid/player_stat_dists', ctx=>page.replace(`/l/${ctx.params.lid}/player_stats`));
    page('/l/:lid/player_stat_dists/:season', ctx=>page.replace(`/l/${ctx.params.lid}/player_stats/all/${ctx.params.season}`));
    page('/l/:lid/team_stat_dists', ctx=>page.replace(`/l/${ctx.params.lid}/team_stats`));
    page('/l/:lid/team_stat_dists/:season', ctx=>page.replace(`/l/${ctx.params.lid}/team_stats/${ctx.params.season}`));
    page('/l/:lid/player_shot_locations', ctx=>page.replace(`/l/${ctx.params.lid}/player_stats`));
    page('/l/:lid/player_shot_locations/:season', ctx=>page.replace(`/l/${ctx.params.lid}/player_stats/all/${ctx.params.season}`));
    page('/l/:lid/team_shot_locations', ctx=>page.replace(`/l/${ctx.params.lid}/team_stats`));
    page('/l/:lid/team_shot_locations/:season', ctx=>page.replace(`/l/${ctx.params.lid}/team_stats/${ctx.params.season}`));
    page('/l/:lid/export_league', genPage('exportLeague'));
    page('/l/:lid/fantasy_draft', genPage('fantasyDraft'));
    page('/l/:lid/live', genPage('live'));
    page('/l/:lid/live_game', genPage('liveGame'));
    page('/l/:lid/event_log', genPage('eventLog'));
    page('/l/:lid/event_log/:abbrev', genPage('eventLog'));
    page('/l/:lid/event_log/:abbrev/:season', genPage('eventLog'));
    page('/l/:lid/delete_old_data', genPage('deleteOldData'));
    page('/l/:lid/draft_scouting', genPage('draftScouting'));
    page('/l/:lid/draft_scouting/:season', genPage('draftScouting'));
    page('/l/:lid/watch_list', genPage('watchList'));
    page('/l/:lid/watch_list/:statType', genPage('watchList'));
    page('/l/:lid/watch_list/:statType/:playoffs', genPage('watchList'));
    page('/l/:lid/customize_player', genPage('customizePlayer'));
    page('/l/:lid/customize_player/:pid', genPage('customizePlayer'));
    page('/l/:lid/customize_team', ctx=>page.replace(`/l/${ctx.params.lid}/edit_team_info`));
    page('/l/:lid/customize_team/:tid', ctx=>page.replace(`/l/${ctx.params.lid}/edit_team_info`));
    page('/l/:lid/history_all', eventHistoryPage('Summer'));
    page('/l/:lid/history_all_MSI', eventHistoryPage('Spring'));
    page('/l/:lid/upcoming_free_agents', genPage('upcomingFreeAgents'));
    page('/l/:lid/upcoming_free_agents/:season', genPage('upcomingFreeAgents'));
    page('/l/:lid/god_mode', genPage('godMode'));
    page('/l/:lid/options', genPage('options'));
    page('/l/:lid/god_mode2', genPage('godMode2'));
    page('/l/:lid/bans_picks', genPage('bansPicks'));
    page('/l/:lid/power_rankings', genPage('powerRankings'));
    page('/l/:lid/power_rankings/:teamsConferences', genPage('powerRankings'));
    page('/l/:lid/export_stats', genPage('exportStats'));
    page('/l/:lid/player_feats', genPage('playerFeats'));
    page('/l/:lid/player_feats/:abbrev', genPage('playerFeats'));
    page('/l/:lid/player_feats/:abbrev/:season', genPage('playerFeats'));
    page('/l/:lid/player_feats/:abbrev/:season/:playoffs', genPage('playerFeats'));
    page('/l/:lid/multi_team_mode', genPage('multiTeamMode'));
    page('/l/:lid/team_records', genPage('teamRecords'));
    page('/l/:lid/team_records/:byType', genPage('teamRecords'));
    page('/l/:lid/awards_records', genPage('awardsRecords'));
    page('/l/:lid/awards_records/:awardType', genPage('awardsRecords'));
    page('/l/:lid/transactions', genPage('transactions'));
    page('/l/:lid/transactions/:abbrev', genPage('transactions'));
    page('/l/:lid/transactions/:abbrev/:season', genPage('transactions'));
    page('/l/:lid/transactions/:abbrev/:season/:eventType', genPage('transactions'));

    page('*', (ctx, next) => {
        if (!ctx.bbgm) {
            ctx.bbgm = {};
        }

        if (!ctx.bbgm.handled || ctx.bbgm.err) {
            let errMsg = 'Page not found.';
            if (ctx.bbgm.err) {
                errMsg = ctx.bbgm.err.message;
                if (errMsg === 'League not found.') {
                    errMsg = <span>League not found. <a href="/new_league">Create a new league</a> or <a href="/">load an existing league</a> to play!</span>;
                }
            }

            const ErrorPage = <div>
                <h1>Error</h1>
                <h2>{errMsg}</h2>
            </div>;
            const errorPage = genStaticPage('error', 'Error', ErrorPage, false);
            errorPage(ctx, next);
        } else {
            next();
        }
    });

    // This will run after all the routes defined above, because they all call next()
    let initialLoad = true;
    page('*', (ctx) => {
        if (ctx.bbgm && !ctx.bbgm.noTrack) {
            if (window.enableLogging && window.gtag) {
                if (!initialLoad) {
                    const pagePath = ctx.path.replace(/^\/l\/[0-9]+/, "/l/0");
                    window.gtag("event", "page_view", {
                        page_path: pagePath,
                        page_location: window.location.origin + pagePath,
                    });
                }
            }

            if (!initialLoad) {
                window.bbgmAds.cmd.push(() => {
                    window.bbgmAds.refresh();
                });
            } else {
                initialLoad = false;
            }
        }
    });

    page();
})().catch(error => {
    console.error(error);
    if (window.rebornStartupError) window.rebornStartupError(error.message);
});
