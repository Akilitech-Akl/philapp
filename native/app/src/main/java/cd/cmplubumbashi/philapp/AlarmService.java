package cd.cmplubumbashi.philapp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/**
 * Le réveil qui sonne : notification plein écran (écran de verrouillage) + lecture audio
 * du chapitre du jour (WordProject), ou sonnerie locale si le réseau ne répond pas.
 */
public class AlarmService extends Service {
    static final String ACTION_START = "start";
    static final String ACTION_STOP = "stop";
    static final String ACTION_SNOOZE = "snooze";
    static final String ACTION_TOGGLE = "toggle";
    static final String ACTION_NEXT = "next";
    static final String ACTION_PREV = "prev";

    static final String CHANNEL = "reveil_v1";
    static final int NOTIF_ID = 4242;

    private static final long MAX_RUN_MS = 60 * 60_000L;   // lecture : 1 h au plus
    private static final long MAX_RING_MS = 10 * 60_000L;  // sonnerie seule : 10 min au plus
    private static final long PREPARE_TIMEOUT_MS = 25_000L;

    /** État lu par l'écran du réveil. */
    static volatile AlarmService current;
    volatile String title = "";
    volatile String nowPlaying = "";
    volatile int index = 0, total = 0;
    volatile boolean fallback = false, paused = false, loading = false;

    private final Handler h = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private ToneGenerator tone;
    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private Plan.Day day;
    private String lang;
    private boolean running;
    private int errors;

    private final AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build();

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? ACTION_START : intent.getAction();
        if (a == null) a = ACTION_START;
        switch (a) {
            case ACTION_STOP: finish("arrêté"); break;
            case ACTION_SNOOZE: AlarmStore.snooze(this); finish("répété (" + AlarmStore.SNOOZE_MIN + " min)"); break;
            case ACTION_TOGGLE: toggle(); break;
            case ACTION_NEXT: if (running && !fallback) playAt(index + 1); break;
            case ACTION_PREV: if (running && !fallback) playAt(Math.max(0, index - 1)); break;
            default: start();
        }
        return START_NOT_STICKY;
    }

    private void start() {
        lang = AlarmStore.lang(this);
        day = Plan.today(this, AlarmStore.plan(this));
        title = Plan.label(this, day, lang);
        total = day.chapters.size();
        index = 0;
        // Toujours passer en premier plan immédiatement (exigence Android).
        Notification n = buildNotification();
        try {
            ServiceCompat.startForeground(this, NOTIF_ID, n,
                    Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);
        } catch (Exception e) {
            AlarmStore.log(this, "Premier plan refusé : " + e.getClass().getSimpleName());
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIF_ID, n);
            stopSelf();
            return;
        }
        if (running) return; // déjà en train de sonner
        running = true;
        current = this;
        AlarmStore.log(this, "Réveil : " + title);

        PowerManager pm = getSystemService(PowerManager.class);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "philapp:reveil");
        wake.acquire(MAX_RUN_MS + 60_000L);
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm != null) {
            wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "philapp:reveil");
            try { wifi.acquire(); } catch (Exception ignored) { }
        }
        audio = getSystemService(AudioManager.class);
        requestFocus();
        h.postDelayed(() -> finish("fin (durée maximale)"), MAX_RUN_MS);

        // Ouvre l'écran du réveil si possible (sinon : la notification plein écran s'en charge).
        try {
            startActivity(new Intent(this, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) { }

        vibrate();
        chime(() -> {
            if (!running) return;
            if (online()) playAt(0);
            else ringFallback("pas de réseau");
        });
    }

    // ───────── Lecture du chapitre ─────────

    private void playAt(int i) {
        if (!running) return;
        if (i >= total) { finish("lecture terminée"); return; }
        index = i;
        paused = false;
        loading = true;
        nowPlaying = Plan.chapterLabel(this, day.chapters.get(i), lang);
        update();
        releasePlayer();
        final MediaPlayer mp = new MediaPlayer();
        player = mp;
        mp.setAudioAttributes(attrs);
        mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        final Runnable timeout = () -> {
            if (player == mp && loading) onStreamError("délai dépassé");
        };
        mp.setOnPreparedListener(x -> {
            if (player != mp) return;
            h.removeCallbacks(timeout);
            loading = false;
            errors = 0;
            mp.start();
            AlarmStore.log(AlarmService.this, "Lecture : " + nowPlaying);
            update();
        });
        mp.setOnCompletionListener(x -> { if (player == mp) playAt(index + 1); });
        mp.setOnErrorListener((x, what, extra) -> {
            h.removeCallbacks(timeout);
            if (player == mp) onStreamError("erreur " + what);
            return true;
        });
        try {
            mp.setDataSource(this, Uri.parse(Plan.audioUrl(day.chapters.get(i), lang)));
            mp.prepareAsync();
            h.postDelayed(timeout, PREPARE_TIMEOUT_MS);
        } catch (Exception e) {
            onStreamError(e.getClass().getSimpleName());
        }
    }

    private void onStreamError(String why) {
        loading = false;
        releasePlayer();
        errors++;
        // Premier chapitre injoignable, ou deux échecs de suite : on passe à la sonnerie locale.
        if (index == 0 || errors >= 2) ringFallback(why);
        else playAt(index + 1);
    }

    // ───────── Sonnerie locale (hors ligne) ─────────

    private void ringFallback(String why) {
        if (!running || fallback) return;
        AlarmStore.log(this, "Sonnerie locale (" + why + ")");
        fallback = true;
        loading = false;
        paused = false;
        nowPlaying = "";
        update();
        releasePlayer();
        h.postDelayed(() -> finish("sonnerie arrêtée (10 min)"), MAX_RING_MS);
        Uri uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        try {
            MediaPlayer mp = new MediaPlayer();
            player = mp;
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            mp.setDataSource(this, uri);
            mp.setLooping(true);
            mp.prepare();
            mp.start();
        } catch (Exception e) {
            releasePlayer();
            beepLoop();
        }
    }

    private void beepLoop() {
        if (!running) return;
        try {
            if (tone == null) tone = new ToneGenerator(AudioManager.STREAM_ALARM, 100);
            if (!paused) tone.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 1200);
        } catch (Exception ignored) { }
        h.postDelayed(this::beepLoop, 2500);
    }

    /** Petite sonnerie d'introduction (trois bips), puis la suite. */
    private void chime(Runnable then) {
        try {
            tone = new ToneGenerator(AudioManager.STREAM_ALARM, 85);
            tone.startTone(ToneGenerator.TONE_PROP_BEEP2, 400);
            h.postDelayed(() -> { try { tone.startTone(ToneGenerator.TONE_PROP_BEEP2, 400); } catch (Exception ignored) { } }, 900);
            h.postDelayed(() -> { try { tone.startTone(ToneGenerator.TONE_PROP_BEEP2, 600); } catch (Exception ignored) { } }, 1800);
            h.postDelayed(then, 3000);
        } catch (Exception e) {
            h.post(then);
        }
    }

    private void vibrate() {
        try {
            Vibrator v = getSystemService(Vibrator.class);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 600, 400, 600, 400, 600}, -1));
            else v.vibrate(new long[]{0, 600, 400, 600, 400, 600}, -1);
        } catch (Exception ignored) { }
    }

    private void toggle() {
        if (!running) return;
        paused = !paused;
        if (player != null) {
            try { if (paused) player.pause(); else player.start(); } catch (Exception ignored) { }
        }
        update();
    }

    private boolean online() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm == null) return false;
        NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void requestFocus() {
        if (audio == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    .setAudioAttributes(attrs).setOnAudioFocusChangeListener(f -> { }).build();
            audio.requestAudioFocus(focus);
        } else {
            audio.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
        }
    }

    // ───────── Notification ─────────

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Réveil Philapp", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Le réveil de la lecture biblique du jour");
        ch.setSound(null, null); // le son vient de la lecture audio
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setBypassDnd(true);
        nm.createNotificationChannel(ch);
    }

    private PendingIntent servicePi(String action, int code) {
        return PendingIntent.getService(this, code, new Intent(this, AlarmService.class).setAction(action),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification() {
        ensureChannel(this);
        PendingIntent screen = PendingIntent.getActivity(this, 10,
                new Intent(this, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String text = fallback ? "Lecture du jour : " + title + " (hors ligne)"
                : nowPlaying.isEmpty() ? "Lecture du jour : " + title
                : (paused ? "En pause · " : "") + nowPlaying + (total > 1 ? "  (" + (index + 1) + "/" + total + ")" : "");
        return new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_alarm)
                .setContentTitle(greeting(AlarmStore.name(this)))
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setColor(0xFFD9A441)
                .setContentIntent(screen)
                .setFullScreenIntent(screen, true)
                .addAction(0, "Arrêter", servicePi(ACTION_STOP, 11))
                .addAction(0, "Répéter (" + AlarmStore.SNOOZE_MIN + " min)", servicePi(ACTION_SNOOZE, 12))
                .build();
    }

    static String greeting(String name) {
        int hr = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
        String g = hr < 12 ? "Bonjour" : hr < 18 ? "Bon après-midi" : "Bonsoir";
        if (name != null && !name.trim().isEmpty()) g += ", " + name.trim().split("\\s+")[0];
        return g;
    }

    private void update() {
        if (!running) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(NOTIF_ID, buildNotification());
    }

    // ───────── Fin ─────────

    private void releasePlayer() {
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) { }
            try { player.release(); } catch (Exception ignored) { }
            player = null;
        }
    }

    private void finish(String why) {
        if (running) AlarmStore.log(this, "Fin : " + why);
        running = false;
        h.removeCallbacksAndMessages(null);
        releasePlayer();
        if (tone != null) { try { tone.release(); } catch (Exception ignored) { } tone = null; }
        if (audio != null) {
            if (Build.VERSION.SDK_INT >= 26 && focus != null) audio.abandonAudioFocusRequest(focus);
            else audio.abandonAudioFocus(null);
        }
        if (wake != null && wake.isHeld()) wake.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        if (current == this) current = null;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (running) finish("service détruit");
        super.onDestroy();
    }
}
