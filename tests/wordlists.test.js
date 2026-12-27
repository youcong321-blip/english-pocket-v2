'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function load(){
  const context={window:{},Date};
  vm.runInNewContext(fs.readFileSync(require.resolve('../wordlists.js'),'utf8'),context);
  return context.window.EnglishPocketWordlists;
}
const vocab=[{id:1,word:'mother'},{id:2,word:'father'},{id:3,word:"don't"},{id:4,word:'well-known'}];
test('imports whitespace, CSV and punctuation separated words case-insensitively',()=>{
  const api=load();
  const result=api.parseImport("MOTHER, father; DON'T\nwell-known!",vocab);
  assert.deepEqual(Array.from(result.ids),[1,2,3,4]);
  assert.equal(result.unknown.length,0);
});
test('deduplicates known words and reports unknown tokens',()=>{
  const result=load().parseImport('mother MOTHER unknown stranger',vocab);
  assert.deepEqual(Array.from(result.ids),[1]);
  assert.deepEqual(Array.from(result.unknown),['unknown','stranger']);
});
test('round-trips the portable JSON word-list format',()=>{
  const api=load();
  const data=api.exportData({name:'Travel',context:'Airport'},[{word:'mother',meaning:'母亲'},{word:'father',meaning:'父亲'}]);
  const parsed=api.parseImport(JSON.stringify(data),vocab);
  assert.deepEqual(Array.from(parsed.ids),[1,2]);
});
test('rejects malformed and unsupported JSON instead of guessing',()=>{
  const api=load();
  assert.throws(()=>api.parseImport('{broken',vocab),/invalid-json/);
  assert.throws(()=>api.parseImport('{"words":["mother"]}',vocab),/unsupported-format/);
  assert.throws(()=>api.parseImport('   ',vocab),/empty/);
});
