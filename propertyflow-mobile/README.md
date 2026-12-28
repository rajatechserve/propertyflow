# PropertyFlow Android application

React Native client with strict, role-selected mobile navigation:

- `ADMIN`: platform users, organizations, subscription plans and owner subscriptions.
- `MANAGER`: the property-owner workspace (dashboard, properties, tenants, rent collection, payments, maintenance, visitors, accounting and reports). In the API, `MANAGER` users are assigned the organization `OWNER` membership role.
- `TENANT`: invoices, native Razorpay payments, payment history, maintenance and visitor requests.

The app never renders management screens for the tenant or admin routes. Primary actions appear in the bottom navigation; the remaining role-specific routes are available from the compact navigation drawer.

Online payments use the native `react-native-razorpay` module, which needs a development build (`npx expo prebuild`) and does not work in Expo Go. Push tokens are registered through `src/utils/deviceToken.ts` once a push provider is configured.

## Local Android tools

The Android SDK and Java locations from the supplied Visual Studio screenshot are installed on this machine:

- Android SDK: `C:\Program Files (x86)\Android\android-sdk`
- Java 21: `C:\Program Files\Android\openjdk\jdk-21.0.8`

The SDK has `platform-tools`, emulator, SDK command-line tools, Android platforms 34/35/36, build-tools, and emulator system images installed. The configured `pixel_5_-_api_34_1` AVD is present. `adb devices -l` currently lists no connected or running emulator.

For Android commands, set these values in the PowerShell terminal that will run Expo/Gradle (they do not permanently change machine settings):

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\openjdk\jdk-21.0.8'
$env:ANDROID_HOME = 'C:\Program Files (x86)\Android\android-sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:PATH"
java -version
adb devices -l
```

If needed, start the configured emulator from the Android SDK:

```powershell
& "$env:ANDROID_SDK_ROOT\emulator\emulator.exe" -avd pixel_5_-_api_34_1
```

## Install and run

Dependency installation is currently blocked by the configured npm registry (DNS failure) and an explicit HTTP 403 from the public registry. Do not bypass these organizational registry restrictions. After approved package access is restored:

```powershell
npm install --prefix .
npm install --prefix .\propertyflow-mobile
npm --prefix .\propertyflow-mobile run typecheck
npm --prefix .\propertyflow-mobile test
npm --prefix .\propertyflow-mobile run lint
npm --prefix .\propertyflow-mobile run build
```

The `build` script type-checks and exports the Android JavaScript bundle; it is **not** an APK build. With the Android SDK variables set and a connected device/emulator, generate the native project, compile, install and launch:

```powershell
Set-Location .\propertyflow-mobile
npx expo prebuild --platform android
npx expo run:android
```

Expo generates the native `android` project from `app.json` and managed configuration. Verify the app launches on the intended Android version and exercise login, authentication restoration, logout, dashboard, property/tenant search, rent collection, payment history and reports against a reachable API. The emulator reaches the host machine using `http://10.0.2.2:<api-port>/api`; configure `EXPO_PUBLIC_API_URL` accordingly at bundle time. A physical device must use a reachable development-server LAN address instead.

Android cleartext HTTP is disabled by default. Only for a trusted local debug server, explicitly opt in before prebuild/run:

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://10.0.2.2:3000/api'
$env:PROPERTYFLOW_ALLOW_HTTP = 'true'
npx expo prebuild --platform android
npx expo run:android
```

Do not set `PROPERTYFLOW_ALLOW_HTTP` for release builds or expose an HTTP endpoint to the internet. Use HTTPS for deployed environments.

Do not treat TypeScript export, `adb` discovery or an installed SDK as proof of a built APK or a working app. See [runtime-validation evidence](../docs/validation.md).
