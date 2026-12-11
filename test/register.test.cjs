const {test}=require('node:test');const assert=require('node:assert/strict');const {payload,LOCATION}=require('../server/register.cjs');const fields=require('../config/ghl-questions.json').fields;
function input(){const b={first_name:'Test',last_name:'QA',email:'qa@example.com',phone:'+12025550199',landing_path:'/costos',utm_source:'meta',utm_campaign:'nueva'};for(const f of fields)b[f.id]=f.picklistOptions[0];return b;}
test('server validates and sends survey answers plus current attribution only',()=>{const p=payload(input());assert.equal(p.data.locationId,LOCATION);assert.equal(p.result,'aplica');assert.equal(p.data.lastAttributionSource.campaign,'nueva');assert.equal(p.data.customFields.find(f=>f.id==='8sD386EIim4vYYrwRMXd').field_value,'');assert.ok(p.data.lastAttributionSource.url.startsWith('https://metodo.matirandazzook.com/costos?'));assert.equal(p.data.assignedTo,undefined);assert.equal(p.data.tags,undefined);});
test('rejects unknown choices and invalid phone; ignores client qualification',()=>{const b=input();b.qualification='aplica';b['2sg2SekJNPo7FQMGrGJS']='Solamente con planillas Excel';b.DKxaXQRPf3AdTwIqAXJl='No';assert.equal(payload(b).result,'no_aplica');b.DKxaXQRPf3AdTwIqAXJl='Sí';assert.equal(payload(b).result,'aplica');b.phone='123';assert.throws(()=>payload(b));b.phone='+12025550199';b.PddCUxnULUR7V2KwinRk='inventado';assert.throws(()=>payload(b));});
test('datos del anuncio (SOL-261206-03) en /metodo y /metodomeg',()=>{
 const {payload}=require('../server/register.cjs');
 const p=payload({...input(),adname:'AD 231',adset:'MIX',campaign:'CP',h_ad_id:'111',fbc_id:'222'});
 for(const id of ['fbraf4GlIIY4qyaU3ulz','agLfNOcYOIHA3P9raIhT','rywciNKckxiB9Sz2zuHm','8BMK5AwLnR2F6hzMf3eY','QsiV01Qgfv26HZHDGkYq'])assert.ok(p.data.customFields.some(f=>f.id===id&&f.field_value));
 const sin=payload(input());assert.ok(!sin.data.customFields.some(f=>f.id==='8BMK5AwLnR2F6hzMf3eY'));
});
