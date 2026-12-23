package io.github.ferdigit.basecamp;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.text.NumberFormat;
import java.util.Locale;
import org.json.JSONObject;

/** The last state the web page sent (src/web/android.js), kept so widgets and reminders work while the app is closed. */
final class Climb {

    static final String REMINDER = "reminder";
    static final String LIVE = "live";

    private Climb() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("basecamp", Context.MODE_PRIVATE);
    }

    static JSONObject state(Context c) {
        try {
            return new JSONObject(prefs(c).getString("state", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static String metres(double m) {
        return NumberFormat.getIntegerInstance(Locale.US).format(Math.round(m)) + " m";
    }

    /** Opens the app; go is what the page does next: "did", "photo", "camp" or "" (web/android.js). */
    static PendingIntent open(Context c, String go) {
        Intent i = new Intent(c, AppActivity.class)
            .setAction("io.github.ferdigit.basecamp.GO_" + go)
            .putExtra("go", go)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static NotificationManager notifications(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(REMINDER, "Sunday reminder", NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel live = new NotificationChannel(LIVE, "Lock screen", NotificationManager.IMPORTANCE_LOW);
        live.setShowBadge(false);
        m.createNotificationChannel(live);
        return m;
    }

    static boolean mayNotify(Context c) {
        return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
}
