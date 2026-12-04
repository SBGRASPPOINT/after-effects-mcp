import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
test('built stdio server exposes workflows and rejects invalid schemas', async () => {
  const transport = new StdioClientTransport({command:process.execPath,args:['build/index.js'],stderr:'pipe'});
  const client = new Client({name:'smoke-test',version:'1.0.0'});
  try {
    await client.connect(transport);
    const {tools} = await client.listTools();
    for (const name of ['get-capabilities','style-text','add-text-animator','set-compositing','create-mesh','export-preview-frame','inspect-project','relink-media','save-project-as','precompose-layers','inspect-render-queue','get-render-templates','submit-render','render-queue-item','get-workflow-help']) {
      assert.ok(tools.some(t => t.name === name), name);
    }
    const help = await client.callTool({name:'get-help',arguments:{}});
    assert.ok(help.content.length);
    const catalog = await client.callTool({name:'get-workflow-help',arguments:{}});
    const entries = JSON.parse(catalog.content[0].text).tools;
    assert.ok(entries.some(t=>t.name==='save-project-as' && t.parameters.includes('outputPath')));
    const denied = await client.callTool({name:'render-queue-item',arguments:{queueIndex:1,compId:1,outputPath:'C:/x.mov'}});
    assert.equal(denied.isError,true);
    const result = await client.callTool({name:'style-text',arguments:{compId:-1,fontSize:0}});
    assert.equal(result.isError,true);
  } finally { await client.close(); }
});
