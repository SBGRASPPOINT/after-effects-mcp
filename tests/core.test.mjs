import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function host(extra = {}) {
  const ctx = vm.createContext({
    app: {project: {numItems: 0}},
    KeyframeInterpolationType: {HOLD: 1, LINEAR: 2, BEZIER: 3},
    PropertyValueType: {TwoD: 2, ThreeD: 3},
    KeyframeEase: function(speed, influence) { this.speed = speed; this.influence = influence; },
    ...extra
  });
  vm.runInContext('Date.now=undefined; Object.keys=undefined; Array.isArray=undefined;',ctx);
  for (const p of ['workflows.jsx','core-workflows.jsx']) vm.runInContext(fs.readFileSync('src/scripts/'+p,'utf8'),ctx);
  return ctx;
}
test('property lookup rejects localized/ambiguous names, accepts indices', () => {
  const ctx = host(), child = {matchName:'ADBE Effect'};
  const parent = {numProperties:2, property:()=>child};
  assert.throws(()=>ctx.workflowProperty(parent,['Glow']),/match name/);
  assert.throws(()=>ctx.workflowProperty(parent,['ADBE Effect']),/Ambiguous/);
  assert.equal(ctx.workflowProperty(parent,[1]),child);
});
test('easing broadcasts spatial/scalar ease and validates vector dimensions', () => {
  const ctx = host();
  const ease = [{speed:0,influence:33}];
  assert.equal(ctx.coreEase({propertyValueType:2},ease).length,2);
  assert.equal(ctx.coreEase({propertyValueType:9},ease).length,1);
  assert.throws(()=>ctx.coreEase({propertyValueType:3},[...ease,...ease]),/dimensions/);
});
test('precompose resolves stable IDs after reordering and rejects duplicates before mutation', () => {
  const ctx = host(); let called;
  ctx.workflowComp=()=>({id:1,layers:{precompose:(indices,name,move)=>{called={indices:[...indices],name,move};return{id:20,name};}}});
  ctx.workflowLayer=(_,a)=>({index:a.layerId===10?3:1,locked:false});
  assert.throws(()=>ctx.corePrecompose({compId:1,layerIds:[10,10],name:'Nested'}),/Duplicate/);
  assert.equal(called,undefined);
  assert.equal(ctx.corePrecompose({compId:1,layerIds:[10,11],name:'Nested'}).compId,20);
  assert.deepEqual(called,{indices:[1,3],name:'Nested',move:true});
});
test('output guard refuses relative paths, missing directories, existing files and wrong extension', () => {
  const ctx = host({File:function(path){this.name=path;this.parent={exists:!path.includes('missing')};this.exists=path.includes('exists');}});
  assert.throws(()=>ctx.coreOutput('relative.aep',/\.aep$/),/Absolute/);
  assert.throws(()=>ctx.coreOutput('C:/exists.aep',/\.aep$/),/exists/);
  assert.throws(()=>ctx.coreOutput('C:/missing/file.aep',/\.aep$/),/directory/);
  assert.throws(()=>ctx.coreOutput('C:/file.txt',/\.aep$/),/extension/);
  assert.ok(ctx.coreOutput('C:/new.aep',/\.aep$/));
});
test('animation validates complete ease batch before changing keys, applies asymmetric interpolation', () => {
  const ctx = host(); let writes=0, interpolation;
  const prop={value:0,canVaryOverTime:true,propertyValueType:3,isInterpolationTypeValid:()=>true,setValueAtTime:()=>writes++,nearestKeyIndex:()=>1,
    setInterpolationTypeAtKey:(...args)=>{interpolation=args;},numKeys:1};
  ctx.workflowComp=()=>({});ctx.workflowLayer=()=>({});ctx.workflowProperty=()=>prop;
  const args={keyframes:[{time:0,value:1},{time:1,value:2,easeIn:[{speed:0,influence:30},{speed:0,influence:30}]}]};
  assert.throws(()=>ctx.workflowAnimate(args),/dimensions/);assert.equal(writes,0);
  ctx.workflowAnimate({keyframes:[{time:0,value:1,inInterpolation:'hold',outInterpolation:'bezier'}]});
  assert.deepEqual(interpolation,[1,1,3]);
});
test('render submission rolls back temporary item on invalid template', () => {
  let removed=false;
  const module={templates:['Lossless']};
  const item={templates:['Best'],outputModule:()=>module,remove:()=>{removed=true;}};
  const ctx=host({app:{project:{renderQueue:{rendering:false,items:{add:()=>item}}}}});
  ctx.workflowComp=()=>({});ctx.coreOutput=()=>({name:'new.mov'});
  assert.throws(()=>ctx.coreQueueSubmit({renderTemplate:'Missing',outputTemplate:'Lossless'}),/Unknown render/);
  assert.equal(removed,true);
});
test('render verifies composition and path before starting, restores other pending jobs', () => {
  let rendered=false;
  const jobs=[{comp:{id:9},status:1,render:true,numOutputModules:1,outputModule:()=>({file:{fsName:'C:/new.mov'},getSettings:()=>({Format:'QuickTime'})})},
    {comp:{id:10},status:1,render:true}];
  const queue={rendering:false,numItems:2,item:i=>jobs[i-1],render:()=>{assert.equal(jobs[1].render,false);rendered=true;}};
  const ctx=host({app:{project:{renderQueue:queue}},RQItemStatus:{QUEUED:1,UNQUEUED:2},GetSettingsFormat:{STRING:1},File:function(path){this.fsName=path;}});
  ctx.coreOutput=()=>({});
  assert.throws(()=>ctx.coreQueueRender({queueIndex:1,compId:99,outputPath:'C:/new.mov'}),/changed/);
  assert.equal(rendered,false);
  ctx.coreQueueRender({queueIndex:1,compId:9,outputPath:'C:/new.mov'});
  assert.equal(rendered,true); assert.equal(jobs[1].render,true);
});
test('relink rejects missing footage and preserves the item ID on replacement', () => {
  const ctx=host({FootageItem:function(){},File:function(path){this.exists=path!=='missing';this.fsName=path;}});
  const footage=vm.runInContext('new FootageItem()',ctx);
  footage.id=5;footage.file={fsName:'old'};footage.replace=file=>{footage.file=file;};
  ctx.coreItem=()=>footage;
  assert.throws(()=>ctx.coreRelink({itemId:5,filePath:'missing'}),/not found/);
  assert.equal(footage.file.fsName,'old');
  assert.equal(ctx.coreRelink({itemId:5,filePath:'new'}).itemId,5);
  assert.equal(footage.file.fsName,'new');
});
test('save validates new output before calling project.save', () => {
  let saves=0;
  const project={save:file=>{saves++;project.file=file;}};
  const ctx=host({app:{project}});
  ctx.coreOutput=()=>{throw Error('Output exists');};
  assert.throws(()=>ctx.coreSave({outputPath:'C:/existing.aep'}),/exists/);assert.equal(saves,0);
  ctx.coreOutput=()=>({fsName:'C:/new.aep'});
  assert.equal(ctx.coreSave({outputPath:'C:/new.aep'}).path,'C:/new.aep');assert.equal(saves,1);
});
