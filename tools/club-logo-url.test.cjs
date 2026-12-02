const test=require('node:test'),assert=require('node:assert/strict'),Logo=require('../src/js/common/clubLogoUrl.cjs');
test('logo URLs allow direct web images and root-relative packaged art',()=>{
 assert.equal(Logo.normalize(' https://example.com/logo.svg?size=128 '),'https://example.com/logo.svg?size=128');
 assert.equal(Logo.normalize('img/clubs/aegis-north.svg'),'/img/clubs/aegis-north.svg');
 assert.equal(Logo.normalize(''), '');
 for(const bad of ['javascript:alert(1)','//example.com/logo.png','https://','https://user:pass@example.com/logo.png','data:image/svg+xml,bad'])assert.equal(Logo.normalize(bad),null);
});
test('logo cache uses stable IDs and updates blank logos',()=>assert.deepEqual(Logo.cache([{tid:3,imgURL:'img/logo.png'},{tid:8,imgURL:''}]),{3:'/img/logo.png',8:''}));
