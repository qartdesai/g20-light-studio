# Hardware integration: stage 1 findings

Status: **blocked for vehicle effects**. The existing UI and identity remain unchanged; the manifest requests read-only signal access. `src/hardware.js` is a read-only adapter connected to SDK subscriptions in `src/mgu-telemetry.js`; the integration has only been tested with a mock SDK, not on an MGU. It performs no ECU requests and cannot control lights. It exposes RPM and speed samples with their individual receipt times; it does not assert freshness, derive engine state, or treat a stopped sample as proof that the car remains stationary. A provider disconnect or a subscription error must invalidate data before this can be used for safety. There is no confirmed freshness interval. Voltage, gear, engine state, charge and battery health are not yet implemented here.

`checkCompatibility` checks reported address/SGBD pairs only; the caller must obtain these from a trustworthy live source. Matching the three identifiers is necessary but is not proof of ECU hardware or software compatibility. It always returns `hardwareEnabled: false`. No live ECU identity reader is wired up. Manual vehicle measurements supplied for this project are not live samples or safety limits.

## Research

- [Ambient Config strobe.js](https://github.com/cauliflowermossgrape/idrive7-apps/blob/23e128fc4c92d7803ba6daf32ef7c543de31a1d7/apps/ambient_config/strobe.js) describes FLM02 channel read/control and BDC_G05 light functions. It reports timed FLM02 control and session-based return; this is a source claim, not verification of independent restoration on this vehicle or of the user's installed Ambient Config version. Its limits and driving gate are not adopted as proven safety criteria.
- [Live Data](https://github.com/cauliflowermossgrape/idrive7-apps/tree/23e128fc4c92d7803ba6daf32ef7c543de31a1d7/apps/live_data) and [car.js](https://github.com/cauliflowermossgrape/idrive7-apps/blob/23e128fc4c92d7803ba6daf32ef7c543de31a1d7/kit/runtime/car.js) describe SOME/IP RPM and speed signals and conversion factors used in the adapter. The code in this project is independently written; the repository already contains the upstream MIT license.
- [MGU Store publishing](https://github.com/robertnisipeanu/mgu-store/blob/624a130/docs/PUBLISHING.md) says `build: unit` uses the first entry point icon in the package tree. The existing app entry points to `light.png`, present in the repository. Catalog rendering on the actual Store has not been verified.

## Blocking work before any actuator use

1. Validate read-only MGU subscriptions and add provider-loss handling on the target SDK; identify a reliable live source for voltage, engine state, gear and ECU identity/HW/SW. Confirm timestamps and provider loss behavior. Do not use the measured values as limits.
2. Obtain documented, applicable voltage and thermal/load limits, command rate, duration and cooling requirements for the exact hardware/software; confirm channel mappings without guessing or probing unknown commands.
3. Establish and test independent ECU restoration on app crash, process freeze and communication loss, and precedence of normal lighting. Prevent conflicting sessions across applications. Until then all effects remain blocked.
4. Test only on a stationary vehicle with suitable procedures. Stage 1 itself has not been tested on an MGU or vehicle.

The proposed 25-second limit is a requested maximum for a future effect, not a validated thermal limit or a substitute for independent ECU recovery. No actuator command or timed effect is implemented.
