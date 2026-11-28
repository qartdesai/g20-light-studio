'use strict';
const assert = require('assert');
const {HeadlightReader} = require('../apps/qart_lightstudio/src/headlight-reader');
(async () => {
    let callback; const calls = [];
    const proxy = {subscribe: async s => {callback=s.onReceive;}, callMethod: async (name, req) => {
        calls.push({name, req});
        const data = [0x62,0xd6,0xdb]; for(let i=0;i<15;i++) data.push(i,0,20,0,0);
        callback({errorCode:'NO_ERROR',udsResponse:Buffer.from([0,0,0,0,0,0,req.targetAddress,0,0].concat(data))});
        return {TasuErrorEnum:'NO_ERROR'};
    }};
    const reader = new HeadlightReader(proxy); await reader.init();
    assert.strictEqual((await reader.read(0x43)).length,15);
    assert.strictEqual((await reader.read(0x44))[14].pwmPercent,14);
    assert.deepStrictEqual(calls.map(x=>x.req.targetAddress),[0x43,0x44]);
    calls.forEach(x=>{ assert.strictEqual(x.req.serviceID,0x22); assert.deepStrictEqual(Array.from(x.req.udsData),[0xd6,0xdb]); });
    await assert.rejects(() => reader.read(0x40));
    reader.close(); await assert.rejects(() => reader.read(0x43));
    const denied = new HeadlightReader({subscribe:async s=>{callback=s.onReceive},callMethod:async (_,req)=>{
        callback({errorCode:'NO_ERROR',udsResponse:Buffer.from([0,0,0,0,0,0,req.targetAddress,0,0,0x7f,0x22,0x31])}); return 'NO_ERROR';
    }});
    await denied.init(); await assert.rejects(() => denied.read(0x43),/ECU refusal/);
    console.log('Headlight read-only transport tests passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
