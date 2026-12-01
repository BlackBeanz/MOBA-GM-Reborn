// @flow

import {g, helpers} from '../../common';
import {idb} from '../db';
import Inbox from '../../common/inboxPresentation.cjs';
import {updatePlayMenu, updateStatus} from '../util';
import type {Message, UpdateEvents} from '../../common/types';

async function updateMessage(
    inputs: {mid?: number},
    updateEvents: UpdateEvents,
    state: any,
): Promise<void | {message?: Message}> {
    // Complexity of updating is to handle auto-read message, so inputs.mid is blank
    if (updateEvents.includes('firstRun') || !state.message || state.message.mid !== inputs.mid) {
        let message;
        let readThisPageview = false;

        if (inputs.mid === undefined) {
            const required=await Inbox.latestRequired(options=>idb.getCopies.messages(options));
            if(required)return {redirectUrl:helpers.leagueUrl(['message',required.mid])};
        } else {
            message = await idb.getCopy.messages({mid: inputs.mid});
        }

        if (message && !message.read) {
            message.read = true;
            readThisPageview = true;
            await idb.cache.messages.put(message);
        }

        if (readThisPageview) {
            if (g.gameOver) {
                await updateStatus("You're fired!");
            }

            await updatePlayMenu();
        }

        return {
            message,
        };
    }
}

export default {
    runBefore: [updateMessage],
};
