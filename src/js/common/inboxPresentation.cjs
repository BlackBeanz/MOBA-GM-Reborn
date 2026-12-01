'use strict';
// Plain-text summary only. Full message is rendered by existing sanitized SafeHtml.
function preview(text){return String(text??'').replace(/<(?:br\s*\/?|\/p|\/div|\/li)>/gi,' ').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|#160);/gi,' ').replace(/&amp;/gi,'&').replace(/&(?:quot|#34);/gi,'"').replace(/&(?:apos|#39);/gi,"'").replace(/\s+/g,' ').trim();}
function filter(messages,{query='',status='all',year='all'}={}){const q=query.trim().toLowerCase();return messages.filter(m=>(status==='all'||(status==='unread'?!m.read:!!m.read))&&(year==='all'||String(m.year)===year)&&(!q||[m.from,m.text,m.year].join(' ').toLowerCase().includes(q)));}
module.exports={preview,filter};
