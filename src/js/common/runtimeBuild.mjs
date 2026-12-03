// Build identity is injected by the browser bundler. Source tests run without it.
export const BUILD_ID=typeof __REBorn_BUILD_ID__==='string'?__REBorn_BUILD_ID__:'source';
export const supportedEngineVersions=[1,2,3];
export function engineVersion(project){
 const value=project?.matchEngineVersion;
 if(value===undefined)return 1;
 if(!supportedEngineVersions.includes(value))throw Error('Unsupported requested match engine version: '+String(value));
 return value;
}
export function assertWorkerBuild(actual,expected=BUILD_ID){
 if(actual!==expected)throw Error('Simulation build mismatch: expected '+expected+', received '+String(actual)+'. Rebuild and reload all game tabs; do not clear save data.');
}
export function assertMatchBatch(jobs,results){
 if(!Array.isArray(results)||results.length!==jobs.length)throw Error('Incomplete simulation batch');
 const seen=new Set();
 for(let i=0;i<jobs.length;i++){
  const game=jobs[i].game||jobs[i],r=results[i],expected=engineVersion(game);
  if(!r||r.gid!==game.gid||seen.has(r.gid))throw Error('Invalid simulation result order or duplicate game ID');
  seen.add(r.gid);
  const actual=r.matchFlow?.engineVersion??1;
  if(actual!==expected)throw Error('Match '+game.gid+' requested engine V'+expected+' but ran V'+actual+'. Rebuild and reload all game tabs.');
  if(expected===3&&(!r.matchFlow||!['goldDiff10','goldDiff15','goldDiffEnd'].every(k=>Number.isFinite(r.matchFlow[k]))))throw Error('Match '+game.gid+' missing V3 economy telemetry');
 }
 return results;
}
