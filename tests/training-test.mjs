import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,movement,receive,produce} from '../src/store.js';
import {lessons,completedActions} from '../src/training.js';
test('training records only real new actions, not existing sample rows',()=>{
 const before=seed(),after=structuredClone(before);
 assert.deepEqual(completedActions(before,after),[]);
 after.items.push({id:'EDU-1',name:'실습',stock:0});
 assert.deepEqual(completedActions(before,after),['item']);
 assert.deepEqual(completedActions(before,after,'import'),['import']);
 after.training=completedActions(before,after);
 const b=structuredClone(after);movement(b,{item:'P-001',type:'입고',qty:10});
 assert.deepEqual(completedActions(after,b,'movement'),['item','in']);
 assert.deepEqual(completedActions(after,b),['item']);
 b.training=completedActions(after,b,'movement');
 const c=structuredClone(b);receive(c,'PO-001');
 assert.deepEqual(completedActions(b,c),['item','in','receive']);
 const d=structuredClone(c);produce(d,'BOM-001',1);
 assert.ok(completedActions(c,d).includes('production'));
 assert.equal(new Set(lessons.map(x=>x.id)).size,lessons.length);
});
test('archive and restore are taught without destroying stock or history',()=>{
 const before=seed(),after=structuredClone(before);
 after.items[0].archivedAt='2026-12-22';
 assert.deepEqual(completedActions(before,after),['archive']);
 assert.equal(after.items[0].stock,before.items[0].stock);
 assert.throws(()=>movement(after,{item:'P-001',type:'출고',qty:1}),/사용 중/);
 assert.throws(()=>produce(after,'BOM-001',1),/보관/);
 assert.equal(after.moves.length,before.moves.length);
 after.training=completedActions(before,after);
 const restored=structuredClone(after);restored.items[0].archivedAt='';
 assert.deepEqual(completedActions(after,restored),['archive','restore']);
 movement(restored,{item:'P-001',type:'출고',qty:1});
 assert.equal(restored.items[0].stock,before.items[0].stock-1);
});
test('existing pending order may be received even when item is archived',()=>{
 const data=seed(),p=data.items.find(x=>x.id===data.orders[0].item),old=p.stock;
 p.archivedAt='2026-12-22';
 receive(data,'PO-001');
 assert.equal(p.stock,old+50);
 assert.equal(data.orders[0].status,'입고완료');
 assert.throws(()=>receive(data,'PO-001'),/이미 처리/);
});

import {units,visibleUnits,unitDone,firstAction,nextAction,progress} from '../src/training.js';
import {guideSteps,expectedModal} from '../src/guide.js';
test('seven units cover all eleven existing actions; retail hides only production',()=>{
 assert.equal(units.length,7);
 assert.equal(visibleUnits(false).length,6);
 assert.deepEqual(units.flatMap(u=>u.actions).sort(),lessons.map(l=>l.id).sort());
 assert.deepEqual(progress(visibleUnits(false),['item','production']),{done:1,total:6});
 const unit=units.find(u=>u.id==='movements');
 assert.equal(unitDone(unit,['in']),false);
 assert.equal(firstAction(unit,['in']),'out');
 assert.equal(firstAction(unit,['in','out']),'in');
 assert.equal(nextAction(unit,'in'),'out');
 assert.equal(nextAction(unit,'out'),null);
});
test('all actions have a real control guide and expected modal sequence',()=>{
 for(const l of lessons){
  const steps=guideSteps(l.id,null,false);
  assert.ok(steps.length>0,l.id);
  assert.ok(steps.every(x=>x.selector&&x.title&&x.text),l.id);
  if(expectedModal[l.id]){
   assert.equal(guideSteps(l.id,'다른 화면',false).length,0);
   assert.equal(guideSteps(l.id,expectedModal[l.id],false).at(-1).selector,'[data-tour="modal-submit"]');
  }
 }
 assert.equal(guideSteps('import',null,true)[0].selector,'[data-tour="import-submit"]');
 assert.equal(guideSteps('report',null,false).at(-1).selector,'[data-tour="report-confirm"]');
});
test('replaying a completed action requires another successful mutation',()=>{
 const old=seed();old.training=['item'];const copy=structuredClone(old);
 assert.deepEqual(completedActions({...old,training:[]},copy),[]);
 copy.items.push({id:'EDU-REPLAY',stock:0});
 assert.deepEqual(completedActions({...old,training:[]},copy),['item']);
 assert.deepEqual(completedActions(old,copy),['item']);
});
