import {idb} from '../db';
import Model from '../../common/inboxPresentation.cjs';
async function updateInbox(){
 const raw=await idb.getCopies.messages();
 const messages=raw.slice().reverse().map(m=>({mid:m.mid,from:m.from,year:m.year,read:m.read,text:Model.preview(m.text)}));
 return {anyUnread:messages.some(m=>!m.read),messages};
}
export default {runBefore:[updateInbox]};
