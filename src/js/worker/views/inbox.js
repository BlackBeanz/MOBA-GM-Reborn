import {idb} from '../db';
import Model from '../../common/inboxPresentation.cjs';
async function updateInbox(){
 const raw=await idb.getCopies.messages();
 const messages=raw.slice().reverse().map(m=>({mid:m.mid,from:m.from,year:m.year,read:m.read,subject:m.subject,category:m.category||'owner',requiresRead:m.requiresRead,text:Model.preview(m.text)}));
 return {anyUnread:messages.some(m=>!m.read),requiredUnread:messages.filter(Model.required).length,messages};
}
export default {runBefore:[updateInbox]};
