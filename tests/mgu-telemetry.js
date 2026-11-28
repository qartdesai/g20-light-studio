'use strict';
const assert = require('assert');
const Module = require('module');
const original = Module._load;
const callbacks = {};
let closed = 0;
Module._load = function(name) {
    if (name === 'oap-sdk/src/someip/someipBuilders') return { buildTypedProxy: async iface => ({
        init: async () => {}, waitUntilAvailable: async () => {}, shutdown: () => { closed++; },
        statusEngineSpeed2: {subscribe: async cb => {callbacks.rpm = cb;}, getValue: async () => ({actualValueRPMEngineCrankshaft: 2776})},
        statusCarSpeed2: {subscribe: async cb => {callbacks.speed = cb;}, getValue: async () => ({speedVehicleCentreOfGravity: 0})}
    })};
    return original.apply(this, arguments);
};
const telemetry = require('../apps/qart_lightstudio/src/mgu-telemetry');
Module._load = original;
(async () => {
    assert(telemetry.status({}, 1000).includes('нет данных'));
    assert(telemetry.status({rpm:{value:694,receivedAt:1000}}, 4000).includes('694 об/мин (3 с назад)'));
    const reader = telemetry.create(); await reader.start();
    await new Promise(resolve => setImmediate(resolve));
    assert.strictEqual(reader.snapshot().rpm.value, 694);
    assert.strictEqual(reader.snapshot().speedKmh.value, 0);
    callbacks.speed({speedVehicleCentreOfGravity: 128});
    assert.strictEqual(reader.snapshot().speedKmh.value, 2);
    await reader.close(); callbacks.speed({speedVehicleCentreOfGravity: 64});
    assert.deepStrictEqual(reader.snapshot(), {}); assert.strictEqual(closed, 2);
    console.log('MGU telemetry SDK wiring tests passed');
})().catch(e => { console.error(e); process.exitCode = 1; });
