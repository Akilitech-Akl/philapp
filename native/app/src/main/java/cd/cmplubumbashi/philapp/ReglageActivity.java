package cd.cmplubumbashi.philapp;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Reçoit les réglages envoyés par la page « Réveil spirituel » du site et les enregistre,
 * sans afficher d'écran. S'il manque une autorisation, l'assistant s'ouvre.
 * philapp://reglage?on=1&t=05:30&days=0,1,2,3,4,5,6&lang=fr&plan=fr&name=Jean
 */
public class ReglageActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Uri u = getIntent() == null ? null : getIntent().getData();
        if (AlarmStore.apply(this, u)) {
            boolean on = AlarmStore.on(this);
            Toast.makeText(this, on ? "Réveil réglé à " + AlarmStore.time(this) : "Réveil désactivé", Toast.LENGTH_LONG).show();
            if (on && ReveilActivity.needsAssistant(this)) {
                startActivity(new Intent(this, ReveilActivity.class).putExtra("assistant", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        }
        finish();
    }
}
