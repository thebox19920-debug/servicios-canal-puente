import assert from 'node:assert/strict';
import {syncScpUserProfile} from '../worker/module-a-schema.mjs';
let rows=[{auth_subject:'old',email:'aina@test.test'}];
const db={prepare(sql){let v=[];const b={bind(...x){v=x;return b},async all(){return{results:rows.filter(r=>r.auth_subject===v[0]||r.email.toLowerCase()===String(v[1]).toLowerCase())}},async run(){let changes=0;if(sql.startsWith('DELETE')){const before=rows.length;rows=rows.filter(r=>!(r.email.toLowerCase()===v[0]&&r.auth_subject!==v[1]));changes=before-rows.length}else if(sql.startsWith('UPDATE')){for(const r of rows)if(r.auth_subject===v[7]||r.email.toLowerCase()===v[8]){Object.assign(r,{auth_subject:v[0],email:v[1]});changes++}}else if(sql.startsWith('INSERT')){if(!rows.some(r=>r.auth_subject===v[0]||r.email===v[1])){rows.push({auth_subject:v[0],email:v[1]});changes=1}}return{meta:{changes}}}};return b}};
await syncScpUserProfile({DB:db},{id:'new',email:'Aina@Test.Test'},null,true);
assert.deepEqual(rows,[{auth_subject:'new',email:'aina@test.test'}]);
console.log('cp-perfiles-duplicados ok');
