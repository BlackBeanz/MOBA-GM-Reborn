// View selection only; no game state writes.
export default {runBefore:[inputs=>({requestedEdition:typeof inputs.edition==='string'?inputs.edition:null,requestedSplit:inputs.split==='Winter'?'Winter':null})]};
