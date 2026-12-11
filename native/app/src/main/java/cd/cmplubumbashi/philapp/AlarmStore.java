package cd.cmplubumbashi.philapp;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.Calendar;

/** Réglages du réveil (heure, jours, langue) et programmation auprès d'AlarmManager. */
final class AlarmStore {
    static final String ACTION_FIRE = "cd.cmplubumbashi.philapp.REVEIL";
    static final String ACTION_SNOOZE_FIRE = "cd.cmplubumbashi.philapp.REVEIL_REPETE";
    static final int SNOOZE_MIN = 10;

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences("reveil", Context.MODE_PRIVATE);
    }

    static boolean on(Context c) { return p(c).getBoolean("on", false); }
    static int hour(Context c) { return p(c).getInt("h", 5); }
    static int minute(Context c) { return p(c).getInt("m", 30); }
    /** bit n = jour n au sens JavaScript (0 = dimanche … 6 = samedi) */
    static int days(Context c) { return p(c).getInt("days", 0x7F); }
    static String lang(Context c) { return p(c).getString("lang", "fr"); }
    static String plan(Context c) { return p(c).getString("plan", "fr"); }
    static String name(Context c) { return p(c).getString("name", ""); }
    static long snoozeAt(Context c) { return p(c).getLong("snooze", 0); }

    static void save(Context c, boolean on, int h, int m, int days, String lang, String plan, String name) {
        p(c).edit().putBoolean("on", on).putInt("h", h).putInt("m", m).putInt("days", days)
                .putString("lang", lang).putString("plan", plan).putString("name", name == null ? "" : name).apply();
        schedule(c);
    }

    static void setOn(Context c, boolean on) {
        p(c).edit().putBoolean("on", on).apply();
        schedule(c);
    }

    static void snooze(Context c) {
        p(c).edit().putLong("snooze", System.currentTimeMillis() + SNOOZE_MIN * 60_000L).apply();
        schedule(c);
    }

    static void clearSnooze(Context c) {
        p(c).edit().putLong("snooze", 0).apply();
    }

    static void log(Context c, String what) {
        String old = p(c).getString("log", "");
        String line = android.text.format.DateFormat.format("dd/MM HH:mm", System.currentTimeMillis()) + " " + what;
        android.util.Log.i("PhilappReveil", what);
        String all = line + (old.isEmpty() ? "" : "\n" + old);
        if (all.length() > 2000) all = all.substring(0, 2000);
        p(c).edit().putString("log", all).apply();
    }

    static String history(Context c) { return p(c).getString("log", ""); }

    /** Prochaine heure de réveil (ms) ou 0 si aucun. */
    static long next(Context c, long now) {
        if (!on(c)) return 0;
        int days = days(c);
        if (days == 0) return 0;
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.set(Calendar.HOUR_OF_DAY, hour(c));
        cal.set(Calendar.MINUTE, minute(c));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        for (int i = 0; i < 8; i++) {
            int js = cal.get(Calendar.DAY_OF_WEEK) - 1;
            if (cal.getTimeInMillis() > now + 1000 && (days & (1 << js)) != 0) return cal.getTimeInMillis();
            cal.add(Calendar.DAY_OF_MONTH, 1);
        }
        return 0;
    }

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    private static PendingIntent firePi(Context c, String action, int code) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent showPi(Context c) {
        Intent i = new Intent(c, ReveilActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 3, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void set(Context c, AlarmManager am, long at, PendingIntent pi) {
        if (canExact(c)) {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPi(c)), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** (Re)programme le prochain réveil et, s'il y en a un, la répétition (snooze). */
    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        long now = System.currentTimeMillis();
        PendingIntent fire = firePi(c, ACTION_FIRE, 1);
        PendingIntent snooze = firePi(c, ACTION_SNOOZE_FIRE, 2);
        am.cancel(fire);
        am.cancel(snooze);
        long at = next(c, now);
        if (at > 0) set(c, am, at, fire);
        long s = snoozeAt(c);
        if (s > now) set(c, am, s, snooze);
        else if (s != 0) clearSnooze(c);
    }

    private AlarmStore() { }
}
