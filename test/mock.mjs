// Preload in the child before the server imports HTTPS. No network access.
import https from 'node:https';
import {syncBuiltinESMExports} from 'node:module';
import {Readable} from 'node:stream';
import {EventEmitter} from 'node:events';

let calls = 0;
https.get = (url, options, callback) => {
  const data = {origin:{icao_code:'ZZZZ'}, destination:{icao_code:'YYYY'},
    general:{route:'TEST'}, fuel:{plan_ramp:++calls}};
  callback(Object.assign(Readable.from([Buffer.from(JSON.stringify(data))]), {statusCode:200}));
  return new EventEmitter();
};
syncBuiltinESMExports();
