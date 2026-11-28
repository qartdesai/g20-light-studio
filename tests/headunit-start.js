'use strict';
const assert=require('assert');
const EventEmitter=require('events');
const Module=require('module');
const original=Module._load;
let instance;
class OnlineApp extends EventEmitter {
    constructor() {
        super(); instance=this; this.steps=[];
        const status={getStringBundle:()=>({setStrings:()=>new Promise(()=>{})})};
        const menu={on:()=>{},setRowCount:async()=>{}};
        this.rhmiApplication={getByName:n=>n==='STATUS'?status:n==='OPTIONS'?menu:{updateResources:async()=>this.steps.push('resources')},mapEntryState:async()=>this.steps.push('map'),openEntryState:async()=>this.steps.push('open')};
        this.appDescription={application:{entryPoints:[{uuid:'test'}]}};
    }
    getEntryPoints(){return [{getDescription:()=>({uuid:'test'}),init:async()=>this.steps.push('entry-init'),setAvailability:async()=>this.steps.push('enabled')}]}
    registerActive(){this.active=(this.active||0)+1;return Promise.resolve()}
    initialized(){this.steps.push('initialized');return Promise.resolve()}
    getLastExecutedEntryPointUuid(){return 'test'}
    start(){setImmediate(()=>this.emit('initialized'));return Promise.resolve()}
}
Module._load=function(name){
    if(name==='oap-sdk/src/core/OnlineApp.js')return OnlineApp;
    if(name==='oap-sdk/src/someip/someipBuilders')return {buildTypedProxy:()=>new Promise(()=>{})};
    return original.apply(this,arguments);
};
require('../apps/qart_lightstudio/src/headunit');
Module._load=original;
setTimeout(()=>{
    try {
        assert.deepStrictEqual(instance.steps,['entry-init','enabled','initialized','map','resources','open']);
        assert(instance.active >= 1, 'app registered active');
        assert(instance.pending,'delayed text rendering should not block app opening');
        clearInterval(instance.telemetryTimer);
        console.log('MGU startup test passed (blocked rendering does not prevent launch)');
    } catch(e) {console.error(e);process.exitCode=1;clearInterval(instance.telemetryTimer);}
},50);
