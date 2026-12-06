'use strict';

// Physical storage only. Public exports and simulation records remain ordinary objects.
const MARK = '__rbStorageV1';
const STORES = new Set(['players', 'playerStats']);
// Append-only: never reorder these keys. Each bit identifies an explicitly present +0.
const ZERO_KEYS = Object.freeze('fgpAtRim fgAtRim fgaAtRim fgLowPost fgaLowPost fgMidRange fgaMidRange tpa orb ast blk pts per ewa oppJM oppInh wardP wardD wardPT wardDT klsT dthT astT gldT mnnT kda klsP dthP astP gldP mnnP wardDP wardPP rh scTwr scKills grExpTwr grExpKills grGldTwr grGldKills tmBuffTwr tmBuffKills tmBAdjTwr tmBAdjKills TPTwr TPKills TwTwr TwKills CKTwr CKKills CSTwr CSKills AgTwr AgKills ChmpnTwr ChmpnKills riftAssists'.split(' '));
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const dense = a => {
    if (!Array.isArray(a) || Object.keys(a).length !== a.length) return false;
    for(let i=0;i<a.length;i++) if(!own(a,i)) return false;
    return true;
};
const primitive = v => v === null || ['number','string','boolean','undefined','bigint'].includes(typeof v);

function packTable(rows) {
    if (!dense(rows) || rows.length < 4) return undefined;
    const schemas = [], ids = new Map(), values = [];
    for (const row of rows) {
        if (!row || Object.getPrototypeOf(row) !== Object.prototype) return undefined;
        const keys = Object.keys(row);
        if (keys.length < 2 || !keys.every(k => primitive(row[k]))) return undefined;
        const signature = JSON.stringify(keys);
        if (!ids.has(signature)) { ids.set(signature, schemas.length); schemas.push(keys); }
        values.push([ids.get(signature), ...keys.map(k => row[k])]);
    }
    if (schemas.length > 2 || schemas.length * 2 >= rows.length) return undefined;
    return [schemas, values];
}
function unpackTable(table) {
    const [schemas, values] = table;
    return values.map(([id,...row]) => Object.fromEntries(schemas[id].map((k,i)=>[k,row[i]])));
}
function packMood(a) {
    if (!dense(a) || a.length < 8 || !a.every(v => typeof v === 'number')) return undefined;
    const result = [a.length];
    for (let i=0;i<a.length;i++) if (!Object.is(a[i],0)) result.push(i,a[i]);
    return result.length + 4 < a.length ? result : undefined;
}
function unpackMood(a) {
    const result = Array(a[0]).fill(0);
    for(let i=1;i<a.length;i+=2) result[a[i]]=a[i+1];
    return result;
}
function encodeRecord(store, record) {
    if (!STORES.has(store) || record == null) return record;
    if (own(record,MARK)) throw Error('Reserved compact storage marker on input record');
    const out = {...record}, packed = {};
    if (store === 'players') {
        const c = packTable(record.champions), m = packMood(record.freeAgentMood);
        if(c){packed.c=c;delete out.champions;}
        if(m){packed.m=m;delete out.freeAgentMood;}
    } else {
        const z = [0,0];
        ZERO_KEYS.forEach((k,i)=>{
            if(own(record,k)&&Object.is(record[k],0)) {z[i>>>5]=(z[i>>>5] | (1<<(i&31)))>>>0;delete out[k];}
        });
        if(z[0]||z[1]) packed.z=z;
        const s = packTable(record.championStats);
        if(s){packed.s=s;delete out.championStats;}
    }
    if (!Object.keys(packed).length) return record;
    out[MARK]=packed;
    return out;
}
function decodeRecord(store, record) {
    if (!STORES.has(store) || record == null || !own(record,MARK)) return record;
    const out={...record}, p=out[MARK];
    delete out[MARK];
    if(store==='players'){
        if(own(p,'c'))out.champions=unpackTable(p.c);
        if(own(p,'m'))out.freeAgentMood=unpackMood(p.m);
    }else{
        if(own(p,'z'))ZERO_KEYS.forEach((k,i)=>{if(p.z[i>>>5] & (1<<(i&31)))out[k]=0;});
        if(own(p,'s'))out.championStats=unpackTable(p.s);
    }
    return out;
}

// Backboard's store and index methods share the same read contract. Keep
// transactions synchronous at the request boundary; only transform values.
function wrapStore(target, name) {
    const decode = row=>decodeRecord(name,row), encode = row=>encodeRecord(name,row);
    return new Proxy({}, {get(_,key){
        const value=target[key];
        if(typeof value!=='function')return value;
        if(key==='get')return (...args)=>value.apply(target,args).then(decode);
        if(key==='getAll')return (...args)=>value.apply(target,args).then(rows=>rows.map(decode));
        if(key==='put'||key==='add')return (row,...args)=>value.call(target,encode(row),...args);
        if(key==='index')return (...args)=>wrapStore(value.apply(target,args),name);
        if(key==='iterate')return (...args)=>{
            const callback=args.pop();
            if(typeof callback!=='function')throw Error('Expected iteration callback');
            args.push((row,...rest)=>{
                const result=callback(decode(row),...rest);
                return result&&typeof result.then==='function'?result.then(encode):encode(result);
            });
            return value.apply(target,args);
        };
        return value.bind(target);
    }});
}
function wrapDatabase(db) {
    return new Proxy({}, {get(_,key){
        const value=db[key];
        if(STORES.has(key)&&value)return wrapStore(value,key);
        if(key==='tx'&&typeof value==='function')return (...args)=>{
            const callback=args.pop();
            if(typeof callback!=='function')return value.apply(db,[...args,callback]);
            return value.apply(db,[...args,(tx,...rest)=>callback(wrapDatabase(tx),...rest)]);
        };
        return typeof value==='function'?value.bind(db):value;
    }});
}
module.exports={encodeRecord,decodeRecord,wrapDatabase,ZERO_KEYS,MARK};
