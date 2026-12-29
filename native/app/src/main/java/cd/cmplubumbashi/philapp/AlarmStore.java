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

    static boolean asked(Context c) { return p(c).getBoolean("asked", false); }
    static void setAsked(Context c) { p(c).edit().putBoolean("asked", true).apply(); }

    /** Ouvre la page « Réveil spirituel » de Philapp : le seul endroit où l'on règle l'heure. */
    static Intent settingsIntent(Context c) {
        return new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://akilitech-akl.github.io/philapp/#/alarm-settings"), c, LauncherActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static String time(Context c) { return String.format(java.util.Locale.FRANCE, "%02d:%02d", hour(c), minute(c)); }

    /** État transmis au site : « 1.0530.0123456.fr », ou « none » si le réveil n'a jamais été réglé. */
    static String state(Context c) {
        if (!p(c).contains("on")) return "none";
        StringBuilder d = new StringBuilder();
        for (int i = 0; i < 7; i++) if ((days(c) & (1 << i)) != 0) d.append(i);
        return (on(c) ? "1" : "0") + "." + time(c).replace(":", "") + "." + d + "." + lang(c);
    }

    /** Applique un lien de réglage. Un champ absent ou invalide garde sa valeur actuelle. */
    static boolean apply(Context c, android.net.Uri u) {
        if (u == null || !"philapp".equals(u.getScheme()) || u.getQueryParameterNames().isEmpty()) return false;
        int h = hour(c), m = minute(c), days = days(c);
        String lang = lang(c), plan = plan(c), name = name(c);
        boolean on = on(c);
        String t = u.getQueryParameter("t");
        if (t != null && t.matches("([01]?\\d|2[0-3]):[0-5]\\d")) {
            String[] x = t.split(":");
            h = Integer.parseInt(x[0]);
            m = Integer.parseInt(x[1]);
        }
        String d = u.getQueryParameter("days");
        if (d != null) {
            int mask = 0;
            for (String x : d.split(",")) if (x.trim().matches("[0-6]")) mask |= 1 << Integer.parseInt(x.trim());
            if (mask != 0) days = mask;
        }
        String l = u.getQueryParameter("lang");
        if ("fr".equals(l) || "en".equals(l)) lang = l;
        String pl = u.getQueryParameter("plan");
        if ("fr".equals(pl) || "en".equals(pl)) plan = pl;
        String n = u.getQueryParameter("name");
        if (n != null) name = n.length() > 40 ? n.substring(0, 40) : n;
        String o = u.getQueryParameter("on");
        if (o != null) on = "1".equals(o);
        if (!on) clearSnooze(c); // réveil coupé : la répétition aussi
        save(c, on, h, m, days, lang, plan, name);
        log(c, on ? "Réglé : " + time(c) : "Désactivé");
        return true;
    }

    static void save(Context c, boolean on, int h, int m, int days, String lang, String plan, String name) {
        p(c).edit().putBoolean("on", on).putInt("h", h).putInt("m", m).putInt("days", days)
                .putString("lang", lang).putString("plan", plan).putString("name", name == null ? "" : name).apply();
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
        return PendingIntent.getActivity(c, 3, settingsIntent(c), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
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
