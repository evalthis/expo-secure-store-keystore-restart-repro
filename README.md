# expo-secure-store: item lost after the Android Keystore daemon restarts

Minimal app for a bug in `expo-secure-store` on Android 11 and lower.

`getItemAsync` returns `null` and deletes the item when the Keystore daemon restarted after the app started.

![Read A returns null after the daemon restart](media/before.gif)

## Reproduce

Android 11 emulator (API 30, `google_apis` image). The daemon restart needs `adb root`.

```sh
npm install
npx expo run:android --variant release
./repro.sh        # read after the daemon restart
./repro.sh write  # write after the daemon restart
./repro.sh down   # read while the daemon is down
```

Manual steps:

1. Tap **Save A**, then **Read A**. The log shows `read item-a: "my-secret"`.
2. Run `adb root && adb shell 'kill -9 $(pidof keystore)'`. Android starts the daemon again. The app keeps running.
3. Tap **Read A**.

## Expected

`read item-a: "my-secret"`

## Actual

`read item-a: null`. The item is gone from `shared_prefs/SecureStore.xml`. An app restart does not bring it back.

```
W ExpoSecureStore: An entry was found for key item-a under keychain key_v1, but there is no corresponding KeyStore key. This situation occurs when the app is reinstalled. The value will be removed to avoid future errors. Returning null
```

Write path: tap **Save B** in step 3. The call fails with `Could not retrieve the newly generated secret key entry`, and a new Keystore key replaces the key of the keychain service. After an app restart **Read A** returns `null` and the item is deleted.

```
W ExpoSecureStore: Failed to decrypt the entry for item-a under keychain key_v1. The entry in shared preferences is out of sync with the keystore. It will be removed, returning null.
```

## Results

`expo-secure-store` 58.0.4, release build, emulator, `google_apis` arm64 images.

| Script | Android 11 (API 30) | Android 16 (API 36) |
| --- | --- | --- |
| `./repro.sh` | Read returns `null`, item deleted | Read returns `"my-secret"` |
| `./repro.sh write` | Save fails, item deleted after the app restart | Save succeeds, item kept |
| `./repro.sh down` | Read returns `null`, item deleted | Read fails while the daemon is down, item kept |

## Cause

`SecureStoreModule` keeps one `KeyStore` object. On Android 11 and lower this object holds the connection to the daemon that [`load` opened](https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-11.0.0_r1/keystore/java/android/security/keystore/AndroidKeyStoreSpi.java#1035). When the daemon restarts or is down, [`KeyStore.contains`](https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-11.0.0_r1/keystore/java/android/security/KeyStore.java#290) catches the `RemoteException` and returns `false`, so [`containsAlias`](https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-11.0.0_r1/keystore/java/android/security/keystore/AndroidKeyStoreSpi.java#909) reports that the key is missing. The module then [deletes the item](https://github.com/expo/expo/blob/792dad1a44237ea9b58374c0e9de0714ea2d4150/packages/expo-secure-store/android/src/main/java/expo/modules/securestore/SecureStoreModule.kt#L141-L149) on a read, or [generates a new key](https://github.com/expo/expo/blob/792dad1a44237ea9b58374c0e9de0714ea2d4150/packages/expo-secure-store/android/src/main/java/expo/modules/securestore/SecureStoreModule.kt#L335-L343) under the same alias on a write.
