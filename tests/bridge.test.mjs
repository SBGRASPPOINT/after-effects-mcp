import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
await build({entryPoints:['src/bridge.ts'], outfile:'build/test-bridge.mjs', platform:'node', format:'esm'});
const { Bridge } = await import('../build/test-bridge.mjs');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ae-test-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return new Bridge(dir);
}
test('identical commands get isolated requests and correlated results', async t => {
  const b = fixture(t);
  const a = b.enqueue('inspect', {compId:1}), c = b.enqueue('inspect', {compId:2});
  assert.notEqual(a,c);
  assert.equal(fs.readdirSync(path.join(b.directory,'requests')).length,2);
  fs.writeFileSync(path.join(b.directory,'results',a+'.json'), JSON.stringify({requestId:a,status:'succeeded',value:1}));
  assert.equal(JSON.parse(await b.wait(a)).value,1);
  assert.equal(JSON.parse(b.read(c)).status,'pending');
  fs.writeFileSync(path.join(b.directory,'results',c+'.json'), JSON.stringify({requestId:a,status:'succeeded'}));
  assert.throws(() => b.read(c), /correlation/);
});
test('timeout preserves request identity and does not retry', async t => {
  const b = fixture(t), id = b.enqueue('createMesh');
  assert.equal(JSON.parse(await b.wait(id, 1)).status,'unknown');
  assert.equal(fs.readdirSync(path.join(b.directory,'requests')).length,1);
});
test('invalid IDs, oversized payloads, and IO failures reject', t => {
  const b = fixture(t);
  assert.throws(() => b.read('../file'));
  assert.throws(() => b.enqueue('x', {data:'x'.repeat(1024*1024)}), /1 MiB/);
  fs.writeFileSync(path.join(b.directory,'requests'), 'blocked');
  assert.throws(() => b.enqueue('x'));
});
test('readonly blocks mutation but permits inspection', t => {
  const b = fixture(t), old = process.env.AE_MCP_READONLY;
  process.env.AE_MCP_READONLY = '1';
  try { assert.throws(() => b.enqueue('typography'), /READ_ONLY/); b.enqueue('fonts'); }
  finally { if (old === undefined) delete process.env.AE_MCP_READONLY; else process.env.AE_MCP_READONLY = old; }
});
const context = vm.createContext({});
vm.runInContext(fs.readFileSync('src/scripts/parse-json.jsx','utf8'), context);
test('strict JSX parser handles nested JSON and rejects executable input', () => {
  const input = {message:'தமிழ் 😀\n"', values:[0,-2.5,true,null,{x:'a'}]};
  assert.equal(JSON.stringify(context.parseBridgeJSON(JSON.stringify(input))),JSON.stringify(input));
  for (const bad of ['({x:1})','{"x":(function(){return 1})()}','[1,]','{"x":1,}','true false','01','"\n"','{"__proto__":{}}','1e999']) {
    assert.throws(() => context.parseBridgeJSON(bad), undefined, bad);
  }
});
test('workflow handlers preserve animated properties', () => {
  const ctx = vm.createContext({app:{project:{numItems:1,item:()=>comp}}, CompItem:function(){}});
  const comp = vm.runInContext('new CompItem()',ctx);
  comp.id=1; comp.numLayers=1; comp.layer=()=>({id:2,property:()=>({numKeys:2,setValue:()=>{throw Error('must not write')}})});
  vm.runInContext(fs.readFileSync('src/scripts/workflows.jsx','utf8'),ctx);
  assert.throws(()=>ctx.workflowSetProperty({compId:1,layerId:2,propertyPath:[1],value:[1,2]}),/Animated property/);
});
test('packaged bridge contains strict parser and workflow handlers', () => {
  const text = fs.readFileSync('build/scripts/mcp-bridge-auto.jsx','utf8');
  assert.ok(text.includes('function parseBridgeJSON'));
  assert.ok(text.includes('function workflowTypography'));
  assert.ok(!text.includes('eval('));
  new vm.Script(text);
});
test('queue checker expires stale work and always resets busy flag', () => {
  const source = fs.readFileSync('src/scripts/mcp-bridge-auto.jsx','utf8');
  const checker = source.slice(source.indexOf('function checkForCommands()'), source.indexOf('// Set up timer'));
  let removed = false, executed = false, output;
  const request = {id:'12345678-1234-1234-1234-123456789012',expiresAt:1,command:'typography',args:{}};
  const file = {name:request.id+'.json',modified:new Date(),rename:()=>true,open:()=>true,read:()=>JSON.stringify(request),close:()=>{},remove:()=>{removed=true;}};
  const ctx = vm.createContext({autoRunCheckbox:{value:true},isChecking:false,
    getQueueFolder:()=>({getFiles:()=>[file]}),getQueueResultPath:()=>'/result',
    File:function(){return {open:()=>true,write:text=>{output=JSON.parse(text);},close:()=>{}};},
    executeCommand:()=>{executed=true;},logToPanel:()=>{}});
  vm.runInContext(checker,ctx);ctx.checkForCommands();
  assert.equal(output.status,'expired'); assert.equal(executed,false);assert.equal(removed,true);assert.equal(ctx.isChecking,false);
  file.read=()=>'{malformed';ctx.checkForCommands();assert.equal(ctx.isChecking,false);
});

test('ES3 timestamp fallback handles UTC padding, extended years and invalid dates', () => {
  const ctx = vm.createContext({});
  vm.runInContext('Date.prototype.toISOString = undefined; Object.keys = undefined; Date.now = undefined;', ctx);
  vm.runInContext(fs.readFileSync('src/scripts/parse-json.jsx', 'utf8'), ctx);
  for (const time of [0, Date.UTC(2026, 0, 2, 3, 4, 5, 6), -62167219200000, 253402300800000]) {
    assert.equal(vm.runInContext(`new Date(${time}).toISOString()`, ctx), new Date(time).toISOString());
  }
  assert.throws(() => vm.runInContext('new Date(NaN).toISOString()', ctx), /Invalid time/);
});

test('dispatcher returns correlated success and formatting failure without native ISO support', () => {
  const source = fs.readFileSync('src/scripts/mcp-bridge-auto.jsx', 'utf8');
  const dispatcher = source.slice(source.indexOf('function executeCommand('), source.indexOf('function getQueueFolder('));
  let output;
  const ctx = vm.createContext({
    logToPanel:()=>{}, statusText:{}, panel:{update:()=>{}},
    workflowCapabilities:()=>({version:'26.3.0'}), getQueueResultPath:()=>'/result',
    File:function(){return {open:()=>true,write:text=>{output=JSON.parse(text); return true;},close:()=>true};}
  });
  vm.runInContext('Date.prototype.toISOString = undefined; Object.keys = undefined;',ctx);
  vm.runInContext(fs.readFileSync('src/scripts/parse-json.jsx','utf8'),ctx);
  vm.runInContext(dispatcher,ctx);
  ctx.executeCommand('capabilities',{},'test-id');
  assert.equal(output.status,'succeeded');
  assert.equal(output.requestId,'test-id');
  assert.match(output._responseTimestamp,/^\d{4}-\d{2}-\d{2}T/);
  vm.runInContext('Date.prototype.toISOString = function () { throw new Error("timestamp failed"); };',ctx);
  ctx.executeCommand('capabilities',{},'failure-id');
  assert.equal(output.status,'failed');
  assert.equal(output.requestId,'failure-id');
  assert.match(output.message,/timestamp failed/);
});

test('JSX sources avoid known ES5-only helpers (string indexOf remains ES3-safe)', () => {
  for (const file of fs.readdirSync('src/scripts').filter(f=>f.endsWith('.jsx'))) {
    const text = fs.readFileSync('src/scripts/'+file,'utf8');
    assert.doesNotMatch(text, /\b(?:Date\.now|Object\.keys|Array\.isArray)\s*\(|\.(?:trim|forEach|map|filter)\s*\(/, file);
  }
});
test('M2 readonly classification allows inspection but blocks saves, render and template probes', t => {
  const b = fixture(t), old = process.env.AE_MCP_READONLY;
  process.env.AE_MCP_READONLY = '1';
  try {
    b.enqueue('projectInspect'); b.enqueue('queueStatus');
    for (const command of ['saveProject','relinkMedia','precompose','queueSubmit','queueRender','renderTemplates']) assert.throws(()=>b.enqueue(command),/READ_ONLY/);
  } finally { if (old === undefined) delete process.env.AE_MCP_READONLY; else process.env.AE_MCP_READONLY = old; }
});
