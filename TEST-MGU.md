# MGU read-only telemetry test 0.1.1

This is a test build of G20 Light Studio, not a stable release. It watches RPM and speed only and never controls lights. The home status displays the last value and seconds since the head unit received it; a retained value is not proof of a live connection. No safety decision uses these samples. Signal availability, scaling, SDK behavior and catalog rendering are unverified on the target car. Normal preview remains available; STOP clears preview only.

The MGU Store `build: unit` catalog uses the checked-in source tree and builds with the head unit's own SDK. `dist/qart_lightstudio@0.1.1.src.tgz` is a source archive, not a ready-to-install OAP package. Building an actual OAP requires a compatible donor SDK on the MGU; a synthetic-donor build verifies packaging only. The test branch must be uploaded to GitHub before it can be selected in the Store.

On a stationary car, after installing from the test branch in Store, open the app and note the RPM and speed shown in the top status, including their age; compare to Live Data. A missing value or an increasing age should be reported as-is. Do not operate lighting for this test. No ECU identification, voltage or actuator check is included. Catalog icon and title need visual verification on the head unit.
