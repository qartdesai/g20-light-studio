'use strict';
const builders = require('oap-sdk/src/someip/someipBuilders');
const { ReadOnlyTelemetry } = require('./hardware.js');

// Read-only SDK subscriptions. Their values are diagnostic observations only;
// no actuator or safety decision consumes them.
function watch(iface, instance, handlers) {
    let proxy, closed = false;
    return builders.buildTypedProxy(iface, instance).then(p => {
        proxy = p;
        return p.init();
    }).then(() => {
        const sub = { shutdown: () => {
            closed = true;
            if (proxy && typeof proxy.shutdown === 'function') return proxy.shutdown();
        }};
        proxy.waitUntilAvailable().then(() => {
            if (closed) return;
            Object.keys(handlers).forEach(field => {
                const signal = proxy[field];
                if (!signal || typeof signal.subscribe !== 'function') return;
                Promise.resolve(signal.subscribe(value => { if (!closed) handlers[field](value); }))
                    .then(() => {
                        if (!closed && typeof signal.getValue === 'function') return signal.getValue().then(value => { if (!closed) handlers[field](value); });
                    }).catch(err => console.error('telemetry ' + field + ':', err));
            });
        }).catch(err => console.error('telemetry unavailable:', err));
        return sub;
    });
}
function create() { return new ReadOnlyTelemetry(watch); }
function status(samples, now) {
    function value(name, unit) {
        const s = samples[name];
        if (!s || !Number.isFinite(s.value) || !Number.isFinite(s.receivedAt)) return 'нет данных';
        const age = Math.max(0, Math.floor((now - s.receivedAt) / 1000));
        return s.value + ' ' + unit + ' (' + age + ' с назад)';
    }
    return 'Тест чтения · обороты: ' + value('rpm', 'об/мин') + ' · скорость: ' + value('speedKmh', 'км/ч');
}
module.exports = { create, watch, status };
