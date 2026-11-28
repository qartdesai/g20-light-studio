'use strict';
// Read-only signal adapter. The caller must supply the MGU SOME/IP watch implementation.
// No diagnostic transport or actuator operation is exposed here.
const specs = [
    ['de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', 'actualValueRPMEngineCrankshaft', 'rpm', 0.25],
    ['de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', 'speedVehicleCentreOfGravity', 'speedKmh', 1 / 64]
];
const expected = [
    { address: 0x43, sgbd: '0F26C0' },
    { address: 0x44, sgbd: '0F26D0' },
    { address: 0x40, sgbd: '0F2680' }
];
function checkCompatibility(observed) {
    const entries = Array.isArray(observed) ? observed : [];
    const matches = expected.map(e => {
        const found = entries.filter(x => x && x.address === e.address);
        return { address: e.address, matched: found.length === 1 && typeof found[0].sgbd === 'string' && found[0].sgbd.toUpperCase() === e.sgbd };
    });
    // Identifiers alone do not verify hardware/software, recovery or safety limits.
    return { matches, identityMatches: matches.every(x => x.matched), hardwareEnabled: false };
}
class ReadOnlyTelemetry {
    constructor(watch, now) {
        if (typeof watch !== 'function') throw Error('MGU signal watch required');
        this.watch = watch; this.now = now || Date.now; this.samples = {}; this.subs = []; this.closed = false;
    }
    async start() {
        if (this.started || this.closed) throw Error('adapter already started or closed');
        this.started = true;
        for (const [iface, field, rawField, name, scale] of specs) {
            if (this.closed) break;
            const handlers = {};
            handlers[field] = value => {
                if (this.closed) return;
                const raw = value && value[rawField];
                if (!Number.isInteger(raw) || raw < 0 || raw >= 65535) { delete this.samples[name]; return; }
                this.samples[name] = { value: raw * scale, receivedAt: this.now() };
            };
            try {
                const sub = await this.watch(iface, '1', handlers);
                if (!sub || sub.error) { this.samples[name] = undefined; if (sub && sub.shutdown) await sub.shutdown(); continue; }
                if (this.closed) { if (sub.shutdown) await sub.shutdown(); break; }
                this.subs.push(sub);
            } catch (_) { delete this.samples[name]; }
        }
    }
    snapshot() {
        const result = {};
        for (const key of Object.keys(this.samples)) if (this.samples[key]) result[key] = Object.assign({}, this.samples[key]);
        return result;
    }
    async close() {
        this.closed = true; this.samples = {};
        await Promise.all(this.subs.splice(0).map(s => Promise.resolve().then(() => s.shutdown && s.shutdown()).catch(() => {})));
    }
}
module.exports = { ReadOnlyTelemetry, checkCompatibility };
