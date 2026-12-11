package cd.cmplubumbashi.philapp;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.app.NotificationManagerCompat;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Réglages du réveil natif + assistant d'autorisations (explications en français).
 * Ouvert depuis Philapp (lien philapp://reveil?...), depuis le raccourci « Réveil » de l'icône,
 * ou en touchant l'icône de réveil de la barre d'état.
 */
public class ReveilActivity extends Activity {
    private static final int REQ_NOTIF = 7;
    private static final String[] DAY_LABELS = {"D", "L", "M", "M", "J", "V", "S"}; // index JS : 0 = dimanche
    private static final int[] DAY_ORDER = {1, 2, 3, 4, 5, 6, 0}; // affichage : lundi → dimanche

    private boolean on;
    private int hour, minute, days;
    private String lang, plan, name;

    private LinearLayout content;
    private boolean wizard;          // assistant en cours (enchaîne les autorisations manquantes)
    private boolean askedBattery, askedFsi, askedExact, askedNotif;
    private AlertDialog dialog;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        AlarmService.ensureChannel(this);
        load();
        applyLink(getIntent());
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setBackgroundColor(0xFFFBF7F1);
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(28), dp(20), dp(32));
        sv.addView(content);
        setContentView(sv);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        load();
        applyLink(intent);
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
        if (wizard) continueWizard();
    }

    private void load() {
        on = AlarmStore.on(this);
        hour = AlarmStore.hour(this);
        minute = AlarmStore.minute(this);
        days = AlarmStore.days(this);
        lang = AlarmStore.lang(this);
        plan = AlarmStore.plan(this);
        name = AlarmStore.name(this);
    }

    /** philapp://reveil?on=1&t=05:30&days=0,1,2,3,4,5,6&lang=fr&plan=fr&name=Jean */
    private void applyLink(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"philapp".equals(u.getScheme()) || u.getQueryParameterNames().isEmpty()) return;
        try {
            String t = u.getQueryParameter("t");
            if (t != null && t.matches("\\d{1,2}:\\d{2}")) {
                String[] p = t.split(":");
                hour = Math.min(23, Integer.parseInt(p[0]));
                minute = Math.min(59, Integer.parseInt(p[1]));
            }
            String d = u.getQueryParameter("days");
            if (d != null) {
                int mask = 0;
                for (String x : d.split(",")) if (x.trim().matches("[0-6]")) mask |= 1 << Integer.parseInt(x.trim());
                days = mask;
            }
            String l = u.getQueryParameter("lang");
            if ("fr".equals(l) || "en".equals(l)) lang = l;
            String p = u.getQueryParameter("plan");
            if ("fr".equals(p) || "en".equals(p)) plan = p;
            String n = u.getQueryParameter("name");
            if (n != null) name = n.length() > 40 ? n.substring(0, 40) : n;
            String o = u.getQueryParameter("on");
            if (o != null) on = "1".equals(o);
        } catch (Exception ignored) { }
        persist();
        if (on && !missing().isEmpty()) startWizard();
        else if (on) toast("Réveil réglé à " + time());
    }

    private void persist() {
        AlarmStore.save(this, on, hour, minute, days, lang, plan, name);
    }

    // ───────── Autorisations ─────────

    private static final int P_NOTIF = 0, P_EXACT = 1, P_FSI = 2, P_BATTERY = 3;

    boolean granted(int p) {
        switch (p) {
            case P_NOTIF:
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
                return NotificationManagerCompat.from(this).areNotificationsEnabled();
            case P_EXACT:
                return AlarmStore.canExact(this);
            case P_FSI:
                if (Build.VERSION.SDK_INT < 34) return true;
                NotificationManager nm = getSystemService(NotificationManager.class);
                return nm == null || nm.canUseFullScreenIntent();
            case P_BATTERY:
                PowerManager pm = getSystemService(PowerManager.class);
                return pm == null || pm.isIgnoringBatteryOptimizations(getPackageName());
        }
        return true;
    }

    private List<Integer> missing() {
        List<Integer> l = new ArrayList<>();
        for (int p = 0; p <= P_BATTERY; p++) if (!granted(p)) l.add(p);
        return l;
    }

    private void startWizard() {
        wizard = true;
        askedBattery = askedFsi = askedExact = askedNotif = false;
        continueWizard();
    }

    private void continueWizard() {
        if (dialog != null && dialog.isShowing()) return;
        if (!granted(P_NOTIF) && !askedNotif) { askedNotif = true; explain(P_NOTIF, true); return; }
        if (!granted(P_EXACT) && !askedExact) { askedExact = true; explain(P_EXACT, true); return; }
        if (!granted(P_FSI) && !askedFsi) { askedFsi = true; explain(P_FSI, true); return; }
        if (!granted(P_BATTERY) && !askedBattery) { askedBattery = true; explain(P_BATTERY, true); return; }
        wizard = false;
        render();
        toast(missing().isEmpty() ? "Tout est prêt. Réveil réglé à " + time() : "Réveil réglé à " + time() + " (certaines autorisations manquent)");
    }

    private String title(int p) {
        switch (p) {
            case P_NOTIF: return "Notifications";
            case P_EXACT: return "Alarmes exactes";
            case P_FSI: return "Affichage plein écran";
            default: return "Batterie sans restriction";
        }
    }

    private String why(int p) {
        switch (p) {
            case P_NOTIF: return "Philapp a besoin d'afficher une notification pour sonner et vous montrer la lecture du jour, avec les boutons Arrêter et Répéter.";
            case P_EXACT: return "Pour sonner exactement à l'heure choisie (et non quelques minutes plus tard), Android demande que vous autorisiez Philapp à programmer des alarmes et des rappels.\n\nDans l'écran qui s'ouvre, activez « Autoriser la définition d'alarmes et de rappels », puis revenez.";
            case P_FSI: return "Pour que le réveil apparaisse en grand sur l'écran de verrouillage, comme le réveil de l'horloge, Android 14 demande une autorisation spéciale.\n\nDans l'écran qui s'ouvre, activez « Autoriser les notifications en plein écran », puis revenez.";
            default: return "Pour que le téléphone ne bloque pas le réveil quand il économise la batterie (surtout la nuit), autorisez Philapp à fonctionner sans restriction.\n\nTouchez « Autoriser » dans la fenêtre qui s'ouvre.";
        }
    }

    private void explain(int p, boolean inWizard) {
        if (dialog != null && dialog.isShowing()) dialog.dismiss();
        dialog = new AlertDialog.Builder(this)
                .setTitle(title(p))
                .setMessage(why(p))
                .setPositiveButton("Continuer", (d, w) -> { dialog = null; request(p); })
                .setNegativeButton("Plus tard", (d, w) -> { dialog = null; if (inWizard) continueWizard(); })
                .setCancelable(false)
                .show();
    }

    private void request(int p) {
        try {
            switch (p) {
                case P_NOTIF:
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
                    } else {
                        startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                    }
                    break;
                case P_EXACT:
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                    break;
                case P_FSI:
                    startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName())));
                    break;
                case P_BATTERY:
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
                    break;
            }
        } catch (ActivityNotFoundException | SecurityException e) {
            openAppSettings();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        // Si l'utilisateur a refusé deux fois, Android n'affiche plus la demande : on ouvre les réglages.
        if (code == REQ_NOTIF && Build.VERSION.SDK_INT >= 33 && !granted(P_NOTIF)
                && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) && !wizard) {
            openAppSettings();
        }
        render();
        if (wizard) continueWizard();
    }

    private void openAppSettings() {
        try {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } catch (Exception ignored) { }
    }

    // ───────── Interface ─────────

    private void render() {
        if (content == null) return;
        content.removeAllViews();

        TextView h1 = text("Réveil Philapp", 28, 0xFF2A1A12, true);
        h1.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        content.addView(h1);
        TextView intro = text("Le réveil sonne à l'heure choisie, même quand Philapp est fermée et le téléphone verrouillé, puis lit à voix haute le chapitre biblique du jour. Sans connexion, la sonnerie du téléphone prend le relais.", 15, 0xFF5B4A3E, false);
        intro.setPadding(0, dp(8), 0, dp(18));
        content.addView(intro);

        // Activer
        LinearLayout card = card();
        Switch sw = new Switch(this);
        sw.setText("Réveil activé");
        sw.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        sw.setTypeface(Typeface.DEFAULT_BOLD);
        sw.setTextColor(0xFF2A1A12);
        sw.setChecked(on);
        sw.setOnCheckedChangeListener((CompoundButton v, boolean c) -> {
            on = c;
            persist();
            if (c && !missing().isEmpty()) startWizard();
            else { render(); if (c) toast("Réveil réglé à " + time()); }
        });
        card.addView(sw);
        TextView next = text(nextText(), 14, 0xFF7A3B22, false);
        next.setGravity(Gravity.START);
        next.setPadding(0, dp(6), 0, 0);
        card.addView(next);
        content.addView(card);

        // Heure
        LinearLayout c2 = card();
        c2.addView(label("Heure"));
        Button time = new Button(this);
        time.setText(time());
        time.setTextSize(TypedValue.COMPLEX_UNIT_SP, 40);
        time.setAllCaps(false);
        time.setTextColor(0xFF2A1A12);
        time.setBackground(null);
        time.setGravity(Gravity.START);
        time.setOnClickListener(v -> new TimePickerDialog(this, (tp, hh, mm) -> { hour = hh; minute = mm; persist(); render(); },
                hour, minute, true).show());
        c2.addView(time);

        c2.addView(label("Jours"));
        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, dp(6), 0, 0);
        for (int js : DAY_ORDER) {
            final int bit = 1 << js;
            Button d = new Button(this);
            d.setText(DAY_LABELS[js]);
            d.setAllCaps(false);
            d.setTypeface(Typeface.DEFAULT_BOLD);
            d.setStateListAnimator(null);
            boolean sel = (days & bit) != 0;
            GradientDrawable g = new GradientDrawable();
            g.setShape(GradientDrawable.OVAL);
            g.setColor(sel ? 0xFF2A1A12 : 0xFFF1E9DD);
            d.setBackground(g);
            d.setTextColor(sel ? Color.WHITE : 0xFF7A6A5E);
            d.setOnClickListener(v -> { days ^= bit; persist(); render(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(42), 1f);
            lp.setMargins(dp(2), 0, dp(2), 0);
            row.addView(d, lp);
        }
        c2.addView(row);

        c2.addView(label("Lecture audio"));
        RadioGroup rg = new RadioGroup(this);
        RadioButton fr = radio("Français · Louis Segond", "fr".equals(lang));
        RadioButton en = radio("English · King James", "en".equals(lang));
        rg.addView(fr);
        rg.addView(en);
        fr.setOnClickListener(v -> { lang = "fr"; persist(); });
        en.setOnClickListener(v -> { lang = "en"; persist(); });
        c2.addView(rg);
        content.addView(c2);

        // Autorisations
        TextView ah = text("Autorisations", 13, 0xFFB5762A, true);
        ah.setGravity(Gravity.START);
        ah.setLetterSpacing(0.12f);
        ah.setPadding(dp(4), dp(18), 0, dp(6));
        content.addView(ah);
        for (int p = 0; p <= P_BATTERY; p++) content.addView(permRow(p));
        content.addView(infoRow("Redémarrage du téléphone", "Le réveil est reprogrammé automatiquement après un redémarrage ou un changement d'heure.", true));
        LinearLayout tip = infoRow("Démarrage automatique (Tecno, Infinix, Xiaomi, Huawei…)",
                "Sur certains téléphones, activez aussi « Démarrage automatique » ou « Lancement automatique » pour Philapp dans les réglages de l'application.", true);
        tip.setOnClickListener(v -> openAppSettings());
        content.addView(tip);

        // Actions
        Button test = button("Tester le réveil maintenant", 0xFFD9A441, 0xFF2A1A12);
        test.setOnClickListener(v -> {
            if (!granted(P_NOTIF)) { explain(P_NOTIF, false); return; }
            Intent s = new Intent(this, AlarmService.class).setAction(AlarmService.ACTION_START);
            androidx.core.content.ContextCompat.startForegroundService(this, s);
        });
        LinearLayout.LayoutParams lp = full();
        lp.topMargin = dp(20);
        content.addView(test, lp);

        Button back = button("Retour à Philapp", 0xFF2A1A12, Color.WHITE);
        back.setOnClickListener(v -> {
            if (isTaskRoot()) startActivity(new Intent(this, LauncherActivity.class));
            finish();
        });
        LinearLayout.LayoutParams lp2 = full();
        lp2.topMargin = dp(10);
        content.addView(back, lp2);

        String hist = AlarmStore.history(this);
        if (!hist.isEmpty()) {
            TextView hh = text("Historique\n" + hist, 12, 0xFF9A8A7E, false);
            hh.setGravity(Gravity.START);
            hh.setPadding(dp(4), dp(22), 0, 0);
            content.addView(hh);
        }
    }

    private View permRow(int p) {
        boolean ok = granted(p);
        LinearLayout c = infoRow(title(p), why(p).split("\n")[0], ok);
        if (!ok) {
            Button b = button("Autoriser", 0xFF2A1A12, Color.WHITE);
            b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            b.setOnClickListener(v -> explain(p, false));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(40));
            lp.topMargin = dp(8);
            c.addView(b, lp);
        }
        return c;
    }

    private LinearLayout infoRow(String t, String body, boolean ok) {
        LinearLayout c = card();
        TextView tt = text((ok ? "✓  " : "⚠  ") + t, 16, ok ? 0xFF2E7D4F : 0xFFB3471D, true);
        tt.setGravity(Gravity.START);
        c.addView(tt);
        TextView bb = text(body, 13, 0xFF5B4A3E, false);
        bb.setGravity(Gravity.START);
        bb.setPadding(0, dp(4), 0, 0);
        c.addView(bb);
        return c;
    }

    private String time() {
        return String.format(Locale.FRANCE, "%02d:%02d", hour, minute);
    }

    private String nextText() {
        if (!on) return "Le réveil est désactivé.";
        if (days == 0) return "Choisissez au moins un jour.";
        long at = AlarmStore.next(this, System.currentTimeMillis());
        if (at == 0) return "";
        String d = new java.text.SimpleDateFormat("EEEE d MMMM", Locale.FRANCE).format(new java.util.Date(at));
        return "Prochain réveil : " + d + " à " + time();
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.15f);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView label(String s) {
        TextView t = text(s.toUpperCase(Locale.FRANCE), 12, 0xFF9A8A7E, true);
        t.setLetterSpacing(0.1f);
        t.setPadding(0, dp(10), 0, 0);
        return t;
    }

    private RadioButton radio(String s, boolean checked) {
        RadioButton r = new RadioButton(this);
        r.setText(s);
        r.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        r.setTextColor(0xFF2A1A12);
        r.setId(View.generateViewId());
        r.setChecked(checked);
        return r;
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setPadding(dp(16), dp(14), dp(16), dp(14));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(dp(18));
        g.setStroke(dp(1), 0xFFEDE3D6);
        c.setBackground(g);
        LinearLayout.LayoutParams lp = full();
        lp.bottomMargin = dp(10);
        c.setLayoutParams(lp);
        return c;
    }

    private Button button(String s, int bg, int fg) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(fg);
        b.setStateListAnimator(null);
        b.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable g = new GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(dp(14));
        b.setBackground(g);
        b.setMinHeight(dp(52));
        return b;
    }

    private LinearLayout.LayoutParams full() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }
}
