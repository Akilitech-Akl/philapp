package cd.cmplubumbashi.philapp;

import android.net.Uri;
import android.util.Log;

/**
 * Ouvre le site Philapp en plein écran (Trusted Web Activity).
 * L'adresse transmet au site l'état réel du réveil (al=…) : la page « Réveil spirituel »
 * montre toujours ce qui est vraiment programmé sur le téléphone.
 */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    @Override
    protected Uri getLaunchingUrl() {
        Uri u = super.getLaunchingUrl();
        try {
            Uri.Builder b = u.buildUpon().clearQuery();
            for (String k : u.getQueryParameterNames()) {
                if (k.equals("app") || k.equals("al")) continue;
                for (String v : u.getQueryParameters(k)) b.appendQueryParameter(k, v);
            }
            u = b.appendQueryParameter("app", "android5").appendQueryParameter("al", AlarmStore.state(this)).build();
            Log.i("PhilappReveil", "Ouverture : al=" + AlarmStore.state(this));
        } catch (Exception ignored) { }
        return u;
    }
}
