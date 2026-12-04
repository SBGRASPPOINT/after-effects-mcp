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
    for (const name of ['get-capabilities','style-text','add-text-animator','set-compositing','create-mesh','export-preview-frame']) {
      assert.ok(tools.some(t => t.name === name), name);
    }
    const help = await client.callTool({name:'get-help',arguments:{}});
    assert.ok(help.content.length);
    const result = await client.callTool({name:'style-text',arguments:{compId:-1,fontSize:0}});
    assert.equal(result.isError,true);
  } finally { await client.close(); }
});
