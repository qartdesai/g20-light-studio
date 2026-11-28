'use strict';
const OnlineApp = require('oap-sdk/src/core/OnlineApp.js');
const fs = require('fs');
const path = require('path');
const engine = require('./engine.js');
const { Panel } = require('./panel.js');
const telemetry = require('./mgu-telemetry.js');
const headlights = require('./headlight-mgu.js');
// A slow HMI must never hold MainApp's loading state forever.
function bounded(label, fn, ms) {
    let timer;
    return Promise.race([
        Promise.resolve().then(fn),
        new Promise((resolve, reject) => { timer = setTimeout(() => reject(Error(label + ' timeout')), ms); })
    ]).then(v => { clearTimeout(timer); return v; }, err => { clearTimeout(timer); throw err; });
}

class LightStudio extends OnlineApp {
    constructor() {
        super();
        this.pendingEntry = null;
        this.on('appStatusProxyReady', () => this.activate());
        this.on('initialized', () => this.setup().catch(err => { console.error('setup failed:', err); return Promise.resolve(this.initialized()).catch(e => console.error('initialized:', e)); }));
        this.on('entryPointExecute', uuid => this.open(uuid).catch(err => console.error(err)));
        this.on('changeVisibility', event => {
            if (event && event.visible === false && this.panel) this.panel.stop();
        });
        this.on('shutdown', () => {
            if (this.panel) this.panel.stop();
            if (this.telemetryTimer) clearInterval(this.telemetryTimer);
            if (this.telemetry) this.telemetry.close();
            Promise.resolve(this.destroyBundles()).then(() => process.exit(0), () => process.exit(0));
        });
        this.on('error', err => console.error(err));
    }
    activate() {
        if (typeof this.registerActive === 'function') Promise.resolve().then(() => this.registerActive()).catch(err => console.error('registerActive:', err));
    }
    async open(uuid) {
        if (!uuid) return;
        this.pendingEntry = uuid;
        if (!this.ready || this.opening) return;
        this.opening = true;
        try {
            for (let attempt = 0; attempt < 6; attempt++) {
                try {
                    const state = this.rhmiApplication.getByName('STUDIO');
                    await bounded('map entry', () => this.rhmiApplication.mapEntryState(uuid, state), 2500);
                    if (state && state.updateResources) {
                        try { await bounded('screen resources', () => state.updateResources(), 2500); }
                        catch (err) { console.error(err); }
                    }
                    await bounded('open entry', () => this.rhmiApplication.openEntryState(uuid), 2500);
                    this.pendingEntry = null;
                    return;
                } catch (err) {
                    console.error('open attempt:', err);
                    if (attempt < 5) await new Promise(resolve => setTimeout(resolve, 800));
                }
            }
        } finally { this.opening = false; }
    }
    async setup() {
        const hmi = this.rhmiApplication;
        if (!hmi) return this.initialized();
        const dataPath = path.join(__dirname, '..', '..', 'data', 'light-scene.json');
        const slotPath = n => n === 1 ? dataPath : path.join(path.dirname(dataPath), 'scene-' + n + '.json');
        const store = {
            load: n => {
                try { return engine.validate(JSON.parse(fs.readFileSync(slotPath(n), 'utf8'))); }
                catch (err) { if (err.code !== 'ENOENT') console.error(err); return null; }
            },
            remove: n => {
                try { fs.unlinkSync(slotPath(n)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
            },
            save: (pack,n) => {
                const dest = slotPath(n);
                const tmp = dest + '.tmp';
                fs.writeFileSync(tmp, JSON.stringify(engine.validate(pack)), 'utf8');
                fs.renameSync(tmp, dest);
            }
        };
        this.status = hmi.getByName('STATUS');
        this.menu = hmi.getByName('OPTIONS');
        this.rows = [];
        this.pending = false;
        this.revision = 0;
        store.readHeadlights = async () => {
            const link = await headlights.open();
            try {
                const out = {};
                for (const side of ['left', 'right']) {
                    try { out[side] = await link.read(side === 'left' ? 0x43 : 0x44); }
                    catch (err) { out[side] = String(err.message || err); }
                }
                return out;
            } finally { await Promise.resolve(link.close()); }
        };
        this.panel = new Panel(store, () => this.redraw());
        this.menu.on('action', ev => {
            const index = Number(ev && ev.row);
            if (index === 0) { this.panel.stop(); return; }
            if (this.pending) return;
            const row = this.rows[index];
            if (row) this.panel.press(row);
        });
        // Activate and release the loading overlay even if an entry-point operation stalls.
        this.activate();
        const descriptions = this.appDescription && this.appDescription.application && this.appDescription.application.entryPoints || [];
        const entries = this.getEntryPoints() || [];
        const entry = entries.find(ep => descriptions.some(desc => desc.uuid === ep.getDescription().uuid));
        if (entry) {
            try { await bounded('entry init', () => entry.init(), 2500); } catch (err) { console.error(err); }
            try { await bounded('entry availability', () => entry.setAvailability('ENABLED'), 2500); } catch (err) { console.error(err); }
        } else console.error('MGU entry point unavailable');
        await this.initialized();
        this.ready = true;
        const uuid = this.pendingEntry || (this.getLastExecutedEntryPointUuid && this.getLastExecutedEntryPointUuid()) || (descriptions[0] && descriptions[0].uuid);
        if (uuid) this.open(uuid).catch(err => console.error(err));
        this.redraw().catch(err => console.error('redraw:', err));
        try {
            this.telemetry = telemetry.create();
            this.telemetry.start().catch(err => console.error('telemetry:', err));
            this.telemetryTimer = setInterval(() => { if (this.panel && this.panel.page === 'home' && !this.pending) this.redraw(); }, 2000);
        } catch (err) { console.error('telemetry setup:', err); }
    }
    async writeText(component, row, key, text) {
        const values = {};
        values[key] = text;
        await component.getStringBundle().setStrings(values);
        await component.setValue(row, 'Text', key, 'StringId');
    }
    async redraw() {
        this.revision++;
        if (this.pending || !this.panel) return;
        this.pending = true;
        try {
            let seen;
            do {
                seen = this.revision;
                const rows = this.panel.rows();
                const title = this.panel.page === 'home' && this.telemetry ? telemetry.status(this.telemetry.snapshot(), Date.now()) : this.panel.status();
                if (title !== this.lastStatus) {
                    await this.writeText(this.status, 0, 'SID_STUDIO_STATUS', title);
                    this.lastStatus = title;
                }
                if (rows.length !== this.rows.length) await this.menu.setRowCount(rows.length);
                for (let i = 0; i < rows.length; i++) {
                    if (!this.rows[i] || this.rows[i].label !== rows[i].label)
                        await this.writeText(this.menu, i, 'SID_STUDIO_ROW_' + i, rows[i].label);
                }
                this.rows = rows;
            } while (seen !== this.revision);
        } catch (err) { this.rows = []; console.error(err); }
        finally { this.pending = false; }
    }
}
const app = new LightStudio();
app.start().then(() => app.activate()).catch(err => console.error('app start:', err));
