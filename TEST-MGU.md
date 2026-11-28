# Read-only headlight test 0.1.2

This test performs no light control and does not open a diagnostic session. The headlight screen offers an explicit one-shot physical read for each FLM02 (0x43 and 0x44), using the FLM_KANAL_ERGEBNISSE identifier described in upstream Ambient Config. It displays the raw channel number, PWM and current. These values do not identify the function of a channel or authorize output control. An ECU refusal, busy transport, unavailable SOME/IP service or timeout is shown as an error; no retries or session switching are performed. Close other diagnostic applications before testing. The reader uses the head unit's native SOME/IP module; it has not yet been run on the target vehicle or real SDK.

On a stationary car open G20 Light Studio, select `Проверка фар FLM02`, then `Прочитать обе фары`. Send images of both lists or errors. Return to the main menu to stop viewing data. No persistent coding, programming, or lamp output command is sent. The 25-second effect limit remains a proposal for a later implementation, not proof of thermal safety.

Node tests and a build against a synthetic donor pass. The synthetic donor does not provide a real BMW SDK and does not validate actual head-unit execution.
