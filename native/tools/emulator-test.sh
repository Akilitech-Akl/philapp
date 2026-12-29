#!/usr/bin/env bash
# Test du réveil natif sur émulateur : programmation, sonnerie écran verrouillé, lecture audio,
# bouton Arrêter, mode hors ligne (sonnerie locale), re-programmation après redémarrage.
set -u
APK="$1"
PKG=cd.cmplubumbashi.philapp
OUT=test-out
mkdir -p "$OUT"
FAIL=0
RES=""
ok()   { echo "✔ $*"; RES="$RES%0A✔ $*"; }
ko()   { echo "✘ $*"; RES="$RES%0A✘ $*"; FAIL=1; }
# alarmes réellement en attente (l'historique d'Android garde aussi les anciennes)
pending() { adb shell dumpsys alarm | grep -cE "RTC_WAKEUP #[0-9]+: Alarm\{.*$PKG\}"; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
tap_text() { # touche le bouton dont le texte commence par $1 (fait défiler si besoin)
  local k
  for k in 1 2 3 4; do find_tap "$1" && return 0; adb shell input swipe 160 500 160 120 300; sleep 1; done
  echo "bouton « $1 » introuvable"; return 1
}
find_tap() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml > "$OUT/ui.xml"
  local b
  b=$(tr '>' '\n' < "$OUT/ui.xml" | grep -F "text=\"$1" | head -1 | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p')
  [ -z "$b" ] && return 1
  set -- $b
  adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}

adb logcat -c
adb install -r "$APK" || { echo "installation impossible"; exit 1; }
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
adb shell appops set $PKG USE_FULL_SCREEN_INTENT allow
adb shell dumpsys deviceidle whitelist +$PKG
adb shell settings put system screen_off_timeout 600000

# 0) Un seul réglage : le site envoie une première heure, puis la change
send() { adb shell "am start -W -a android.intent.action.VIEW -d 'philapp://reglage?$1'" >/dev/null; sleep 3; }
rlog() { adb logcat -d -s PhilappReveil > "$OUT/reveil.log"; }
adb shell am start -W -n $PKG/.LauncherActivity >/dev/null; sleep 6
rlog; grep -q "Ouverture : al=none" "$OUT/reveil.log" && ok "jamais réglé : le site reçoit « none »" || ko "état initial non transmis"
send "on=1&t=03:33&days=1,3&lang=en&plan=fr&name=Frere%20Test"
rlog; grep -q "Réglé : 03:33" "$OUT/reveil.log" && ok "première heure enregistrée" || ko "première heure perdue"

# 1) Réglage via le lien envoyé par l'application web (réveil dans ~2 minutes)
NOW=$(adb shell date +%s | tr -d '\r')
T=$(( (NOW / 60 + 2) * 60 ))
HM=$(adb shell date -d @$T +%H:%M | tr -d '\r')
echo "Heure de l'émulateur : $(adb shell date +%H:%M:%S | tr -d '\r') ; réveil à $HM"
send "on=1&t=$HM&days=0,1,2,3,4,5,6&lang=fr&plan=fr&name=Frere%20Test"
rlog; grep -q "Réglé : $HM" "$OUT/reveil.log" && ok "nouvelle heure enregistrée ($HM remplace 03:33)" || ko "changement d'heure perdu"
adb shell "am start -W -a android.intent.action.VIEW -d 'philapp://reveil'" >/dev/null
sleep 4
shot 1-reglages
adb shell dumpsys alarm > "$OUT/alarm.txt"
if grep -q "$PKG" "$OUT/alarm.txt"; then ok "réveil programmé dans AlarmManager"; else ko "réveil non programmé"; fi
grep -B2 -A6 "$PKG" "$OUT/alarm.txt" | head -30

# 2) Application fermée + écran éteint et verrouillé
adb shell input keyevent KEYCODE_HOME
adb shell am kill $PKG
sleep 2
adb shell input keyevent KEYCODE_SLEEP
WAIT=$(( T - $(adb shell date +%s | tr -d '\r') + 15 ))
echo "Attente de $WAIT s…"
sleep $WAIT
shot 2-sonnerie
adb shell dumpsys activity activities | grep -E "AlarmActivity" | head -3 > "$OUT/act.txt"
if [ -s "$OUT/act.txt" ]; then ok "écran du réveil affiché (écran verrouillé)"; else ko "écran du réveil absent"; fi
adb shell dumpsys power | grep -iE "mWakefulness=|Display Power" | head -3
if adb shell dumpsys activity services $PKG | grep -q AlarmService; then ok "service du réveil actif"; else ko "service du réveil inactif"; fi
adb shell dumpsys notification --noredact | grep -A3 "pkg=$PKG" | head -12 > "$OUT/notif.txt"
grep -q "pkg=$PKG" "$OUT/notif.txt" && ok "notification affichée" || ko "notification absente"

# 3) La lecture audio du chapitre démarre
sleep 25
shot 3-lecture
adb shell dumpsys media.audio_flinger > "$OUT/audioflinger.txt" 2>&1
adb shell dumpsys audio > "$OUT/audio.txt"
grep -iE "usage=USAGE_ALARM|AUDIO_USAGE_ALARM" "$OUT/audio.txt" | head -5
adb logcat -d -s PhilappReveil > "$OUT/reveil.log"
cat "$OUT/reveil.log"
if grep -q "Lecture : " "$OUT/reveil.log"; then ok "lecture audio du chapitre en cours (wordproaudio)"; else ko "la lecture audio n a pas démarré"; fi
if grep -q "Sonnerie locale" "$OUT/reveil.log"; then echo "(la lecture en ligne n'a pas abouti : sonnerie locale utilisée)"; fi
adb logcat -d | grep -iE "MediaPlayer|wordproaudio|NuPlayer" | tail -15

# 4) Bouton Arrêter
if tap_text "Arrêter"; then
  sleep 3
  if adb shell dumpsys activity services $PKG | grep -q AlarmService; then ko "le service tourne encore après Arrêter"; else ok "Arrêter coupe le réveil"; fi
else ko "bouton Arrêter introuvable"; fi
shot 4-apres-arret

# 5) Hors ligne : sonnerie locale (test immédiat depuis l'écran de réglages)
adb shell svc wifi disable; adb shell svc data disable
sleep 3
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell "am start -W -a android.intent.action.VIEW -d 'philapp://reveil'"
sleep 3
tap_text "Tester le réveil" || ko "bouton Tester introuvable"
sleep 12
shot 5-hors-ligne
adb logcat -d -s PhilappReveil > "$OUT/reveil.log"
if grep -q "Sonnerie locale" "$OUT/reveil.log"; then ok "hors ligne : sonnerie locale"; else ko "pas de sonnerie locale hors ligne"; fi
tap_text "Répéter" && sleep 3
adb shell dumpsys alarm > "$OUT/alarm2.txt"
if grep -q "REVEIL_REPETE" "$OUT/alarm2.txt"; then ok "Répéter programme une nouvelle sonnerie dans 10 min"; else ko "Répéter non programmé"; fi
adb shell svc wifi enable; adb shell svc data enable

# 6) Re-programmation au redémarrage (diffusion BOOT_COMPLETED)
adb root >/dev/null 2>&1; sleep 3
adb shell am broadcast -a android.intent.action.BOOT_COMPLETED -p $PKG >/dev/null 2>&1 && sleep 2
adb shell dumpsys alarm | grep -q "$PKG" && ok "réveil toujours programmé après BOOT_COMPLETED" || ko "réveil perdu après redémarrage"

# 7) Le site reçoit l'état réel, et couper le réveil depuis le site le coupe vraiment
# Application déjà ouverte : Android la ramène au premier plan (rien à retransmettre) → noté pour information
RES="$RES%0Aℹ relance simple : $(adb shell am start -W -n $PKG/.LauncherActivity 2>&1 | tr -d '\r' | grep -iE 'warning|LaunchState' | tr '\n' ' ')"
# Ouverture après fermeture depuis les applications récentes (tâche vidée)
adb logcat -c
adb shell am start -W --activity-clear-task -n $PKG/.LauncherActivity >/dev/null; sleep 6
rlog; grep -q "Ouverture : al=1.${HM/:/}.0123456.fr" "$OUT/reveil.log" && ok "réouverture : le site reçoit l'heure réelle ($HM)" || ko "état réel non transmis à la réouverture"
# Icône du réveil (barre d'état) ou raccourci « Réveil », application déjà ouverte
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'https://akilitech-akl.github.io/philapp/#/alarm-settings' -n $PKG/.LauncherActivity" >/dev/null; sleep 6
rlog; grep -q "Ouverture : al=1.${HM/:/}" "$OUT/reveil.log" && ok "icône du réveil : ouvre Philapp avec l'heure réelle" || ko "icône du réveil : état non transmis"
N=$(pending); [ "$N" -ge 1 ] && ok "réveil actif : $N alarme(s) en attente" || ko "aucune alarme en attente alors que le réveil est actif"
send "on=0&t=$HM"
rlog; grep -q "Désactivé" "$OUT/reveil.log" && ok "désactivation enregistrée" || ko "désactivation perdue"
adb shell dumpsys alarm > "$OUT/alarm3.txt"
N=$(pending); [ "$N" = 0 ] && ok "plus aucune alarme programmée" || ko "$N alarme(s) encore programmée(s) après désactivation"

adb logcat -d > "$OUT/logcat.txt"
adb logcat -d -s PhilappReveil
echo "Résultat : $([ $FAIL = 0 ] && echo SUCCÈS || echo ÉCHEC)"
[ $FAIL = 0 ] && L=notice || L=error
echo "::$L title=Réveil sur Android 14::$RES"
exit $FAIL
