'use strict';
// Read-only decoding of FLM_KANAL_ERGEBNISSE, as described by Ambient Config.
// This module sends no requests and cannot control a light.
function parseFlm02(data) {
    if (!(Array.isArray(data) || Buffer.isBuffer(data) || data instanceof Uint8Array)) throw Error('invalid response');
    const b = Array.prototype.slice.call(data);
    if (b.length !== 78 || !b.every(n => Number.isInteger(n) && n >= 0 && n <= 255) || b[0] !== 0x62 || b[1] !== 0xd6 || b[2] !== 0xdb) throw Error('invalid FLM02 response');
    const channels = [];
    for (let i = 0; i < 15; i++) {
        const p = 3 + i * 5;
        if (b[p] > 100) throw Error('unknown PWM encoding');
        channels.push({ channel: i + 1, pwmPercent: b[p], currentMilliamp: b[p + 1] * 256 + b[p + 2], rawVoltage: b[p + 3], rawPhase: b[p + 4] });
    }
    return channels;
}
module.exports = { parseFlm02 };
