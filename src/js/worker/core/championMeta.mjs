import Catalogue from '../../common/championCatalogue.cjs';
import Meta from '../../common/championMeta.cjs';
import * as Legacy from '../../data/championsLOL';
// Called at the opening of a competitive split, never between maps of an event.
export async function advanceChampionMeta(g,idb,league,PLAYER,split,legacy=Legacy.champion){
 if(g.studioProject?.matchEngineVersion!==3||Number(g.champType)!==0)return null;
 const key=g.season+':'+split;
 if(g.studioChampionMeta?.key===key)return null;
 let [champions,patch]=await Promise.all([idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
 champions=champions.slice().sort((a,b)=>a.hid-b.hid);
 const stock=Catalogue.stockPrefix(champions,legacy);
 // Old Phase 1 saves have no flag: recognize the expanded stock catalogue
 // using its release metadata. Unmarked legacy/custom catalogues remain frozen.
 const releaseEnabled=stock&&(g.studioChampionCatalogueMode===true||
  (g.studioChampionCatalogueMode==null&&champions.length>148));
 const previousCount=champions.length;
 const release=releaseEnabled?Catalogue.appendReleases(champions,patch,g.season,legacy):null;
 if(release){
  champions=release.champions;patch=release.patch;
  for(const c of champions)await idb.cache.champions.put(c);
  const players=await idb.cache.players.indexGetAll('playersByTid',[PLAYER.RETIRED+1,Infinity]);
  for(const p of players)if(Catalogue.appendMastery(p,previousCount,champions))await idb.cache.players.put(p);
 }
 const result=Meta.nextMeta(champions,patch,g.patchType,g.studioChampionMeta,key,Meta.rngFor(g.lid+':'+key));
 if(result)patch=result.patch;
 if(release||result)for(const row of patch)await idb.cache.championPatch.put(row);
 const state={...(result?.meta||{version:1,key,theme:g.studioChampionMeta?.theme??null,buffs:[],nerfs:[]}),released:release?.released||[]};
 const attrs={studioChampionMeta:state};
 if(release)Object.assign(attrs,{numChampions:champions.length,numChampionsPatch:patch.length,cCache:champions,cpCache:patch});
 if(releaseEnabled)attrs.studioChampionCatalogueMode=true;
 await league.setGameAttributes(attrs);
 return state;
}
