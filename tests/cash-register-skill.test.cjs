const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../.agents/skills/cash-register');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'references/templates-draft.json'), 'utf8'));
const skill = fs.readFileSync(path.join(root, 'SKILL.md'), 'utf8');
assert.match(skill, /^---\nname: cash-register\n/);
assert.ok(fs.existsSync(path.join(root, 'references/template-design.md')));
assert.equal(catalog.status, 'draft-not-an-import-format');
assert.equal(catalog.stepOrder, 'lexicographic');
function checkMap(value) {
  if (!value || typeof value !== 'object') return;
  assert.equal(Array.isArray(value), false);
  assert.equal(Object.hasOwn(value, 'id'), false);
  Object.values(value).forEach(checkMap);
}
checkMap(catalog);
const {T04,T05} = catalog.templates;
function structure(t) {
  return Object.keys(t.steps).sort().map(k => {
    const x=t.steps[k];
    return [x.source.type,x.source.ref,x.relation,x.recipient.type,x.recipient.ref];
  });
}
assert.deepEqual(structure(T04),[
 ['Фонд','tractorFund','Нал','Участник','participant'],
 ['Участник','participant',{ref:'materialRelation'},'Фонд','tractorFund'],
 ['Участник','participant','Нал','Фонд','clearingFund']
]);
for (const x of Object.values(T04.steps)) {
  assert.deepEqual(x.amount,{ref:'amount'});
  assert.deepEqual(x.date,{ref:'date'});
}
assert.match(T04.precondition, /в одну дату/);
assert.match(skill, /h × \(rT \+ rP\)/);
assert.doesNotMatch(skill, /\| Работа (1200|700) р\/ч \|/);
assert.deepEqual(T04.parameters.materialRelation.allowed,{'Запчасти':true,'Солярка':true});
assert.deepEqual(structure(T05),[
 ['Фонд','tractorFund',{ref:'tractorWorkRelation'},'Фонд','clearingFund'],
 ['Участник','driver',{ref:'driverWorkRelation'},'Фонд','clearingFund'],
 ['Фонд','clearingFund',{ref:'internalPaymentRelation'},'Фонд','tractorFund'],
 ['Фонд','clearingFund',{ref:'driverPaymentRelation'},'Участник','driver']
]);
const profile=catalog.profiles[T05.profile];
assert.equal(profile.internalPaymentRelation,'Нал');
assert.equal(profile.tractorWorkRelation,'Работа '+profile.tractorRate+' р/ч');
assert.equal(profile.driverWorkRelation,'Работа '+profile.driverRate+' р/ч');
const keys=['01','02','03','04'];
for (const [i,k] of keys.entries()) {
  const x=T05.steps[k];
  assert.deepEqual(x.amount,{mul:{left:{ref:'hours'},right:{ref:i%2===0?'tractorRate':'driverRate'}}});
  assert.deepEqual(x.date,{ref:['workDate','workDate','tractorPaymentDate','driverPaymentDate'][i]});
}
for(const [h,expected] of [[2,[2400,1400,3800]],[3,[3600,2100,5700]]]) {
  const a=h*profile.tractorRate,b=h*profile.driverRate;
  assert.deepEqual([a,b,a+b],expected);
}
console.log('Cash-register skill draft: structure, directions, date bindings and synthetic arithmetic PASS');
