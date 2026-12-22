import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Readable} from 'node:stream';
import {createReader, simbriefDefinition, project, validSelection} from '../dist/core.js';

const {inputSchema} = simbriefDefinition;
const sections = inputSchema.properties.sections.items.enum;
const plan = {
  fetch:{status:'Success', userid:'OMIT_ME'},
  params:{time_generated:'2026-01-01T09:00:00+09:00', units:'kgs', request_id:'OMIT_ME'},
  general:{flight_number:'0123', sid_ident:'DEMO1', star_ident:'TEST2', route:'ABC DCT DEF', pilot:'OMIT_ME'},
  aircraft:{icao_code:'A320', reg:'OMIT_ME'},
  origin:{icao_code:'ZZZZ', plan_rwy:'06', metar:'SYNTHETIC', notams:[{notam_id:'A001',notam_text:'TEST'}]},
  destination:{icao_code:'YYYY', taf:'SYNTHETIC'},
  navlog:[{ident:'TOC'}, {ident:'TOD', altitude_feet:'32000', time_total:'02:10:12'}],
  alternate:[{icao_code:'XXXX', burn:400, route:'TEST'}],
  weights:{est_tow:60000}, fuel:{plan_ramp:4000, extra:0}, times:{est_off:'2026-01-01T02:10:00Z'},
  files:{directory:'https://www.simbrief.com/ofp/flightplans/', pdf:{link:'ZZZZYYYY_TEST.pdf'}},
  text:{plan_html:'OMIT_ME'},
};

test('summary, all nine sections, missing data and page continuity', () => {
  const summary = project(plan, {});
  assert.equal(summary.generated_at, '2026-01-01T00:00:00.000Z');
  assert.equal(summary.units.mass, 'kg');
  assert.equal(summary.sections, undefined);
  assert.equal(summary.summary.flight_number, '0123');
  const result = project(plan, {sections});
  assert.doesNotMatch(JSON.stringify(result), /OMIT_ME/);
  assert.deepEqual(result.missing, []);
  const s = result.sections;
  assert.equal(s.navlog[1].ident, 'TOD');
  assert.equal(s.route[0].star_ident, 'TEST2');
  assert.equal(s.route[0].sid_ident, 'DEMO1');
  assert.equal(s.route[1].text, plan.general.route);
  assert.equal(s.fuel[0].extra, 0);
  assert.equal(s.weights[0].est_tow, 60000);
  assert.equal(s.times[0].est_off, plan.times.est_off);
  assert.equal(s.weather.length, 2);
  assert.equal(s.notams[0].notam_id, 'A001');
  assert.equal(s.alternates[0].icao_code, 'XXXX');
  assert.equal(s.pdf[0].url, plan.files.directory + plan.files.pdf.link);
  const sparse = project({origin:{icao_code:'AAAA'}, destination:plan.destination,
    files:{pdf:{link:'//example.test/test.pdf'}}, params:{units:'lbs',time_generated:1767225600},
    navlog:{fix:{ident:'TOD'}}}, {sections:['navlog','pdf','notams']});
  assert.equal(sparse.units.mass, 'lb');
  assert.equal(sparse.generated_at, summary.generated_at);
  assert.equal(sparse.sections.navlog[0].ident, 'TOD');
  assert.deepEqual(sparse.missing, ['pdf','notams']);
  assert.equal(project({fetch:{status:'OMIT_ME'}}, {}).error,'ofp_unavailable');
  assert.equal(project({}, {}).error,'invalid_ofp');

  const legs = Array.from({length:1000}, () => ({ident:'FIX', stage:'CRZ'}));
  const first = project({...plan,navlog:[...legs, {ident:'T/D', distance:20}]}, {sections:['navlog']});
  assert.ok(first.next_cursor);
  assert.equal(first.milestones.TOD.distance,20);
  const long = structuredClone(plan);
  const text = 'a' + '夜🌙'.repeat(15000);
  long.origin.notams = {notam:{notam_text:text}};
  let page = project(long, {sections});
  const cursor = page.next_cursor;
  assert.ok(validSelection({sections,cursor}));
  assert.equal(project(plan,{sections,cursor}).error, 'plan_or_selection_changed');
  assert.equal(project(long,{sections:['navlog'],cursor}).error, 'plan_or_selection_changed');
  let restored = '';
  for (let i = 0; i < 20; i++) {
    assert.ok(Buffer.byteLength(JSON.stringify(page)) < 30000);
    restored += page.sections.notams.map(part => part.text).join('');
    if (!page.next_cursor) break;
    page = project(long, {sections, cursor:page.next_cursor});
  }
  assert.equal(restored, text);
});

function response(statusCode, data = JSON.stringify(plan)) {
  return Object.assign(Readable.from([Buffer.from(data)]), {statusCode});
}

test('one local identity, encoded as a single query parameter', async () => {
  for (const options of [{}, {alias:''}, {alias:'two words'}, {pilotId:'12345678'},
    {pilotId:'abc'}, {pilotId:'1',alias:'test'}]) assert.throws(() => createReader(options));
  for (const [settings, expected] of [[{alias:'test+&名'}, 'username'], [{pilotId:'0000001'}, 'userid']]) {
    let count = 0;
    const read = createReader(settings, async (url, signal) => {
      count++;
      assert.equal(url.origin + url.pathname, 'https://www.simbrief.com/api/xml.fetcher.php');
      assert.equal(signal.aborted, false);
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        [expected]: Object.values(settings)[0], client:'simbrief-mcp', json:'v2',
      });
      return response(200);
    });
    for (const args of [null, [], {alias:'other'}, {url:'x'}, {cursor:'x'}, {sections:[]},
      {sections:['pdf','pdf']}, {sections:['bad']}, {sections:['times'],cursor:1}]) {
      assert.deepEqual(await read(args), {error:'invalid_selection'});
    }
    assert.equal(count, 0);
    const first = read({sections});
    assert.deepEqual(await read({}), {error:'busy'});
    assert.deepEqual(await first, project(plan, {sections}));
    assert.equal(count, 1);
  }
});

test('bounded responses, no retries or error details', async () => {
  for (const [code, data, error] of [
    [302, '', 'upstream_error'], [400, '', 'ofp_unavailable'], [404, '', 'ofp_unavailable'],
    [429, '', 'rate_limited'], [503, '', 'upstream_error'], [200, 'bad', 'invalid_ofp'],
    [200, 'x'.repeat(16 * 1024 * 1024 + 1), 'response_too_large'],
    [0, '', 'upstream_error'], [-1, '', 'timeout'],
  ]) {
    let count = 0;
    const read = createReader({alias:'test'}, async () => {
      count++;
      if (code <= 0) throw new DOMException('OMIT_ME', code ? 'TimeoutError' : 'Error');
      return response(code, data);
    });
    assert.deepEqual(await read({}), {error});
    assert.equal(count, 1);
  }
});
