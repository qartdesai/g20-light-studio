'use strict';
const fs = require('fs');
const path = require('path');
const { HeadlightReader } = require('./headlight-reader.js');
const iface = 'com.harman.infotainment.systemfunctions.tasu.tasu.InternalTasu';
async function open() {
    // Native SOME/IP is supplied by the head unit; no SDK or vehicle simulation is packaged.
    const nativeModule = 'someip';
    const someip = require(nativeModule);
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'someipInterfaces', iface.replace(/\./g, '_') + '.json'), 'utf8'));
    const proxy = await someip.buildProxy(config, 'SystemFunctionsInternalTasuInst1');
    await proxy.init();
    const reader = new HeadlightReader(proxy);
    try { await reader.init(); return reader; }
    catch (err) { if (proxy.shutdown) await proxy.shutdown(); throw err; }
}
module.exports = {open};
