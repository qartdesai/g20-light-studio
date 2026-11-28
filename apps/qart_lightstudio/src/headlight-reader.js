'use strict';
// Deliberately fixed, physical, read-only requests. No session changes or actuator services.
const { parseFlm02 } = require('./flm02-read.js');
function bytes(value) {
    if (value && value.data) value = value.data;
    if (!value || typeof value.length !== 'number') return [];
    return Array.prototype.slice.call(value);
}
class HeadlightReader {
    constructor(proxy) { this.proxy = proxy; this.busy = false; this.closed = false; }
    async init() {
        await this.proxy.subscribe({name:'sendTasuResponse', onReceive: value => this.receive(value)});
    }
    receive(value) {
        if (!this.pending || !value || (value.errorCode !== undefined && value.errorCode !== 'NO_ERROR' && value.errorCode !== 0)) return;
        const b = bytes(value.udsResponse);
        if (b.length < 10 || b[6] !== this.pending.address) return;
        const u = b.slice(9);
        if (u[0] === 0x7f && u[1] === 0x22 && u[2] === 0x78) return;
        if ((u[0] === 0x62 && u[1] === 0xd6 && u[2] === 0xdb) || (u[0] === 0x7f && u[1] === 0x22)) this.pending.finish(u);
    }
    async read(address) {
        if (address !== 0x43 && address !== 0x44) throw Error('unsupported address');
        if (this.closed || this.busy) throw Error('diagnostics busy');
        this.busy = true;
        let timer, done;
        const answer = new Promise(resolve => {
            done = result => { if (!this.pending) return; clearTimeout(timer); this.pending = null; resolve(result); };
            this.pending = {address, finish:done};
            timer = setTimeout(() => done(null), 5000);
        });
        try {
            const verdict = await this.proxy.callMethod('sendTasuRequest', {
                sourceAddress:0xf2, targetAddress:address, serviceID:0x22, subroutineID:0,
                udsDataLength:2, udsData:Buffer.from([0xd6,0xdb]), deadlockTime:0
            }, 5000);
            const v = verdict && typeof verdict === 'object' ? verdict.TasuErrorEnum : verdict;
            if (v !== undefined && v !== 'NO_ERROR' && v !== 'REQUEST_PENDING' && v !== 0 && v !== 1) throw Error('diagnostic transport: ' + v);
            const result = await answer;
            if (!result) throw Error('no response');
            if (result[0] === 0x7f) throw Error('ECU refusal ' + result[2]);
            return parseFlm02(result);
        } finally { done(null); this.busy = false; }
    }
    close() { this.closed = true; if (this.pending) this.pending.finish(null); return this.proxy.shutdown && this.proxy.shutdown(); }
}
module.exports = {HeadlightReader};
