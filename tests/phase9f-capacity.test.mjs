import test from 'node:test';
import assert from 'node:assert/strict';
import {project} from '../scripts/phase9-capacity.mjs';
test('100k daily ordinary users: no Classroom write/read, warm estimate reduces lesson/media by 90%',()=>{
 const r=project({classroomShare:0});assert.equal(r.monthlySaveRPCs,0);assert.equal(r.monthlyRefreshRPCs,0);assert.equal(r.coldRequestsPerDay,3100000);assert.equal(r.modeledRequestsPerDay,310000);
 assert.ok(Math.abs(r.modeledLessonMediaGB/r.coldLessonMediaGB-.1)<1e-10);
});
test('100k daily with 10% Classroom: exact attempt and refresh accounting, no free tier promise',()=>{
 const r=project({classroomShare:.1});
 assert.equal(r.monthlySaveRPCs,1500000);assert.equal(r.monthlyRefreshRPCs,1200000);assert.equal(r.modeledRequestsPerDay,589000);
 assert.equal(r.modeledDbGrowthMB,1536);assert.equal(r.modeledDbEgressGB,6.4512);assert.equal(r.exceedsDbSize,true);assert.equal(r.exceedsDbEgress,true);
});
test('Classroom bypass is included; all cold or all assigned gives no modeled durable cache savings',()=>{
 for(const args of [{warmHit:0},{classroomShare:1}]){const r=project(args);assert.equal(r.coldRequestsPerDay,r.modeledRequestsPerDay);assert.equal(r.coldLessonMediaGB,r.modeledLessonMediaGB);}
});
test('shared database baseline can exhaust remaining budget',()=>{
 const r=project({classroomShare:.01,baselineDbBytes:400e6,baselineEgressBytes:4.8e9});assert.equal(r.exceedsDbSize,true);assert.equal(r.exceedsDbEgress,true);
});
test('reject invalid parameters',()=>{for(const args of [{classroomShare:1.1},{warmHit:-1},{dailyUsers:NaN}])assert.throws(()=>project(args));});
