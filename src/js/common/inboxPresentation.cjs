'use strict';
// Plain-text summary only. Full message is rendered by existing sanitized SafeHtml.
function preview(text){return String(text??'').replace(/<(?:br\s*\/?|\/p|\/div|\/li)>/gi,' ').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|#160);/gi,' ').replace(/&amp;/gi,'&').replace(/&(?:quot|#34);/gi,'"').replace(/&(?:apos|#39);/gi,"'").replace(/\s+/g,' ').trim();}
function filter(messages,{query='',status='all',year='all',category='all'}={}){const q=query.trim().toLowerCase();return messages.filter(m=>(status==='all'||(status==='unread'?!m.read:!!m.read))&&(year==='all'||String(m.year)===year)&&(category==='all'||(m.category||'owner')===category)&&(!q||[m.from,m.subject,m.text,m.year].join(' ').toLowerCase().includes(q)));}
const required=m=>!m.read&&m.requiresRead!==false;
// Preserve access to older required messages when informational reports fill the recent window.
async function latestRequired(getMessages){const recent=await getMessages({limit:10});const match=recent.slice().reverse().find(required);if(match)return match;if(recent.length>=10&&recent.some(m=>m.requiresRead===false))return (await getMessages()).slice().reverse().find(required);return undefined;}
module.exports={preview,filter,required,latestRequired};
