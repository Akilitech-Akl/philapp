package cd.cmplubumbashi.philapp;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Re-programme le réveil après un redémarrage, une mise à jour ou un changement d'heure. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        AlarmStore.schedule(c);
    }
}
