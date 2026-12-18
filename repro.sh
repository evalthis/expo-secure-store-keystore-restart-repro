#!/bin/sh
# Runs the reproduction on a booted emulator that has the release build installed.
# Usage: ./repro.sh [read|write|down]
#   read   restart the Keystore daemon, then read the item
#   write  restart the Keystore daemon, then save another item
#   down   read the item while the Keystore daemon is stopped
set -e

PKG=com.securestore.keystorerestart
MODE=${1:-read}

# Taps the element with the given testID.
tap() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null
  set -- $(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep "resource-id=\"$1\"" |
    sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
  adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
  sleep 2
}

# Prints the log lines that the app shows.
app_log() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null
  adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep 'resource-id="log-line"' |
    sed -E "s/.* text=(\"[^\"]*\"|'[^']*') resource-id.*/  \1/; s/&quot;/\"/g; s/&#10;/ /g"
}

stored_items() {
  adb shell "cat /data/data/$PKG/shared_prefs/SecureStore.xml" 2>/dev/null | grep -o 'name="[^"]*"' | tr '\n' ' '
  echo
}

launch() {
  adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
  sleep 6
}

report() {
  echo "$1:"
  app_log
  echo "  SecureStore.xml: $(stored_items)"
}

if [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 31 ]; then DAEMON=keystore2; else DAEMON=keystore; fi

adb root >/dev/null
sleep 2
adb shell pm clear $PKG >/dev/null
adb logcat -c

launch
tap save-a
tap read-a
report "Before"

if [ "$MODE" = down ]; then
  echo "Stop the $DAEMON daemon"
  adb shell stop $DAEMON
  sleep 2
  tap read-a
  report "While the daemon is down"
  echo "Start the $DAEMON daemon"
  adb shell start $DAEMON
  sleep 4
  tap read-a
  report "After the daemon start"
else
  echo "Restart the $DAEMON daemon (pid $(adb shell pidof $DAEMON | tr -d '\r'))"
  adb shell "kill -9 \$(pidof $DAEMON)"
  sleep 5
  if [ "$MODE" = write ]; then tap save-b; else tap read-a; fi
  report "After the daemon restart"
fi

launch
tap read-a
report "After the app restart"

echo "logcat:"
adb logcat -d -s ExpoSecureStore:W | grep ExpoSecureStore | sed -E 's/^/  /'
