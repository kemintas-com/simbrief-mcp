import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {simbriefDefinition} from '../dist/core.js';

test('stdio client discovers one tool and uses the same contract', async () => {
  const client = new Client({name:'test', version:'1'});
  const transport = new StdioClientTransport({
    command: process.execPath, args:['--import','./test/mock.mjs','dist/stdio.js'],
    env: {SIMBRIEF_ALIAS:'SyntheticFixture'},
  });
  try {
    await client.connect(transport);
    assert.equal(client.getServerVersion().version, (await import("../package.json", {with: {type: "json"}})).default.version);
    assert.deepEqual((await client.listTools()).tools, [simbriefDefinition]);
    const name = simbriefDefinition.name;
    for (const params of [{name,arguments:{username:'other'}},{name:'other',arguments:{}}]) {
      assert.equal((await client.callTool(params)).isError, true);
    }
    const result = await client.callTool({name, arguments:{sections:['route']}});
    const data = JSON.parse(result.content[0].text);
    assert.equal(data.summary.plan_ramp, 1);
    assert.equal(data.sections.route[0].text, 'TEST');
    assert.equal(result.isError, false);
  } finally {
    await client.close();
  }
});

test('invalid startup settings stay out of diagnostics', () => {
  const result = spawnSync(process.execPath, ['dist/stdio.js'], {
    env:{SIMBRIEF_ALIAS:'SyntheticFixture',SIMBRIEF_PILOT_ID:'1'}, encoding:'utf8',
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.doesNotMatch(result.stderr, /SyntheticFixture/);
});
