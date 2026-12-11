package cd.cmplubumbashi.philapp;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

/** Déclenché par AlarmManager à l'heure du réveil, même application fermée. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        if (AlarmStore.ACTION_SNOOZE_FIRE.equals(intent.getAction())) AlarmStore.clearSnooze(c);
        Intent s = new Intent(c, AlarmService.class).setAction(AlarmService.ACTION_START);
        try {
            ContextCompat.startForegroundService(c, s);
        } catch (Exception e) {
            AlarmStore.log(c, "Erreur démarrage : " + e.getClass().getSimpleName());
        }
        AlarmStore.schedule(c); // réveil suivant
    }
}
