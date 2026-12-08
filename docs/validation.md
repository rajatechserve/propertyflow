# Validation evidence

## Current verdict

**BLOCKED / NOT PRODUCTION-CERTIFIED.** Source generation is not equivalent to successful dependency installation, compilation, database migration, measured coverage, browser validation or Android APK validation.

## Environment

| Check | Result |
| --- | --- |
| `node --version` | Available: v22.6.0 |
| `npm --version` | Available: 10.8.2 |
| Docker | Executable not installed; no container/Compose runtime validation possible |
| PostgreSQL CLI | `psql` not found |
| Java 21 | Available at `C:\Program Files\Android\openjdk\jdk-21.0.8`; `java -version` returned OpenJDK 21.0.8 |
| Android SDK | Available at `C:\Program Files (x86)\Android\android-sdk`; sdkmanager lists installed platforms 34/35/36, build tools 32/34/35/36/37, platform-tools, emulator and system images |
| Android device | `adb devices -l` exited 0; no running or connected devices |
| Android AVDs | Pixel 5 API 34 AVD is configured; no emulator currently running |
| npm configured registry | DNS `ENOTFOUND` for configured organizational registry |
| Public npm registry probe | HTTP `E403 Forbidden`; no attempts to bypass the restriction |
| npm local cache | Empty |
| `npm install --offline --ignore-scripts --fetch-retries=0` | Exit 1: `ENOTCACHED` |
| `npm exec --offline -- playwright install chromium` | Exit 1: `ENOTCACHED`; browser package/binaries unavailable |
| Environment templates | Creation denied by organizational content-exclusion policy; no alternate access or renamed workaround attempted |

## Checks performed

- Root build/test scripts are present.
- `node --check` passed for all four native Node API test files.
- `npm run test:harness` exited **0**: **5 passed, 0 failed**. Three use a local HTTP fixture to test acceptance-harness opt-in safety, authenticated JSON transport and error assertions; two verify the Android cleartext-traffic build policy. These do **not** validate the application API or run an Android app.
- Root `npm test` exited **1**, because Jest is unavailable after the blocked dependency installation.
- Root `npm run build` exited **1**: `nest` is not installed.
- Root `npm run lint` exited **1**: `eslint` is not installed.
- `npm --prefix .\propertyflow-mobile run build` exited **1**: `tsc` is not installed, so Expo bundle export and native Gradle build were not reached.
- Framework builds, lints, Vitest, React Native tests and Jest coverage cannot be certified until dependencies are installed.
- PostgreSQL migrations, constraints, invoice scheduler and real concurrent payment behavior remain unverified at runtime.
- Playwright journeys are provided but not executed.
- Docker images and Compose deployment are provided but not executed.
- Native Android build/install remains unverified because dependencies are unavailable and no emulator/device is running. JDK 21 and Android SDK prerequisites are present at the paths in the [mobile guide](../propertyflow-mobile/README.md).

## Independent capability gaps

- **Infrastructure tier:** Docker is unavailable. No verified installed PostgreSQL instance was discovered. SQLite/mock results would not prove PostgreSQL partial-index or payment-concurrency behavior.
- **Browser tier:** Node is available, but approved offline Playwright installation failed independently of Docker. Actual browser rendering remains unverified.
- **Mobile tier:** JDK/SDK and a Pixel 5 API 34 AVD are installed, but no emulator/device is running. Dependency installation is still blocked; the mobile `build` command stops at missing `tsc`, so no JS bundle, native project generation, APK build, install or device-flow evidence exists.

## Required re-validation

Run the commands in the [setup guide](../README.md) on an approved development environment. Release acceptance requires every test/build/lint command to exit zero, backend coverage at least 80%, real database and browser acceptance tests to pass, successful Android build/device flows, and verified persistent Docker deployment.

No passing test counts or coverage numbers are claimed for tests that could not execute.
