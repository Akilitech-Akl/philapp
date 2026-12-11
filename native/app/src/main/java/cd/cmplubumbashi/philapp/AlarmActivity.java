package cd.cmplubumbashi.philapp;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Écran du réveil, affiché par-dessus l'écran de verrouillage (comme un réveil d'horloge). */
public class AlarmActivity extends Activity {
    private final Handler h = new Handler(Looper.getMainLooper());
    private TextView clock, playing, progress;
    private Button pauseBtn;
    private boolean seenService;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setPadding(dp(24), dp(56), dp(24), dp(32));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xFF7A3B22, 0xFF2A1A12, 0xFF140C08});
        root.setBackground(bg);

        TextView lbl = text("RÉVEIL · PHILAPP", 12, 0xFFD9A441, true);
        lbl.setLetterSpacing(0.2f);
        root.addView(lbl);

        clock = text("", getResources().getConfiguration().screenHeightDp < 700 ? 64 : 84, Color.WHITE, false);
        clock.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        root.addView(clock);

        root.addView(text(AlarmService.greeting(AlarmStore.name(this)), 22, 0xFFDCE3F7, false));

        View sp = new View(this);
        root.addView(sp, new LinearLayout.LayoutParams(1, 0, 1f));

        root.addView(text("Lecture du jour", 13, 0xFFAFBCE0, true));
        String lang = AlarmStore.lang(this);
        Plan.Day day = Plan.today(this, AlarmStore.plan(this));
        TextView ref = text(Plan.label(this, day, lang), 26, Color.WHITE, true);
        ref.setPadding(0, dp(6), 0, dp(4));
        root.addView(ref);
        if (!day.verse.isEmpty()) root.addView(text("Verset du jour : " + day.verse, 14, 0xFFDCE3F7, false));

        playing = text("", 15, 0xFFD9A441, false);
        playing.setPadding(0, dp(18), 0, 0);
        root.addView(playing);
        progress = text("", 13, 0xFFAFBCE0, false);
        root.addView(progress);

        LinearLayout ctl = new LinearLayout(this);
        ctl.setGravity(Gravity.CENTER);
        ctl.setPadding(0, dp(14), 0, 0);
        ctl.addView(round("⏮", v -> send(AlarmService.ACTION_PREV)));
        pauseBtn = round("⏸", v -> send(AlarmService.ACTION_TOGGLE));
        ctl.addView(pauseBtn);
        ctl.addView(round("⏭", v -> send(AlarmService.ACTION_NEXT)));
        root.addView(ctl);

        View sp2 = new View(this);
        root.addView(sp2, new LinearLayout.LayoutParams(1, 0, 1f));

        Button snooze = pill("Répéter dans " + AlarmStore.SNOOZE_MIN + " min", 0x22FFFFFF, Color.WHITE);
        snooze.setOnClickListener(v -> { send(AlarmService.ACTION_SNOOZE); finish(); });
        root.addView(snooze, full());

        Button stop = pill("Arrêter", 0xFFD9A441, 0xFF2A1A12);
        stop.setOnClickListener(v -> { send(AlarmService.ACTION_STOP); finish(); });
        LinearLayout.LayoutParams lp = full();
        lp.topMargin = dp(12);
        root.addView(stop, lp);

        Button open = pill("Ouvrir la lecture dans Philapp", 0x00000000, 0xFFDCE3F7);
        open.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        open.setOnClickListener(v -> openReading(day));
        LinearLayout.LayoutParams lp2 = full();
        lp2.topMargin = dp(6);
        root.addView(open, lp2);

        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        sv.setFillViewport(true);
        sv.addView(root, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(sv);
    }

    @Override
    protected void onResume() {
        super.onResume();
        h.post(tick);
    }

    @Override
    protected void onPause() {
        super.onPause();
        h.removeCallbacks(tick);
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            clock.setText(DateFormat.format(DateFormat.is24HourFormat(AlarmActivity.this) ? "HH:mm" : "h:mm", System.currentTimeMillis()));
            AlarmService s = AlarmService.current;
            if (s != null) {
                seenService = true;
                if (s.fallback) {
                    playing.setText("Pas de connexion : sonnerie du téléphone");
                    progress.setText("");
                } else {
                    playing.setText(s.loading ? "Chargement de " + s.nowPlaying + "…" : (s.paused ? "En pause · " : "♪ ") + s.nowPlaying);
                    progress.setText(s.total > 1 ? "Chapitre " + (s.index + 1) + " sur " + s.total : "");
                }
                pauseBtn.setText(s.paused ? "▶" : "⏸");
            } else if (seenService) {
                finish(); // le réveil s'est arrêté (fin de lecture, arrêt depuis la notification…)
                return;
            } else {
                playing.setText("");
            }
            h.postDelayed(this, 1000);
        }
    };

    private void openReading(Plan.Day day) {
        send(AlarmService.ACTION_STOP);
        Runnable go = () -> {
            Intent i = new Intent(Intent.ACTION_VIEW,
                    Uri.parse("https://akilitech-akl.github.io/philapp/#/read/" + (day.month + 1) + "/" + day.day),
                    this, LauncherActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            finish();
        };
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked()) {
            km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override public void onDismissSucceeded() { go.run(); }
            });
        } else {
            go.run();
        }
    }

    private void send(String action) {
        try {
            startService(new Intent(this, AlarmService.class).setAction(action));
        } catch (Exception ignored) { }
    }

    @Override
    public void onBackPressed() {
        // Le bouton retour ne coupe pas le réveil : il faut choisir Arrêter ou Répéter.
    }

    // ───────── petits outils d'interface ─────────

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private Button pill(String s, int bgColor, int fg) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(fg);
        GradientDrawable d = new GradientDrawable();
        d.setColor(bgColor);
        d.setCornerRadius(dp(18));
        b.setBackground(d);
        b.setStateListAnimator(null);
        b.setMinHeight(dp(58));
        return b;
    }

    private Button round(String s, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(s);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        b.setTextColor(Color.WHITE);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(0x22FFFFFF);
        b.setBackground(d);
        b.setStateListAnimator(null);
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(60), dp(60));
        lp.setMargins(dp(10), 0, dp(10), 0);
        b.setLayoutParams(lp);
        return b;
    }

    private LinearLayout.LayoutParams full() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }
}
