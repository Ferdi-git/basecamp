package io.github.ferdigit.basecamp;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/** Sunday at 18:00, and only if a skill has been left alone: one quiet notification.
    Also redraws the lock screen line every day, and puts everything back after a restart. */
public class Reminder extends BroadcastReceiver {

    private static final long DAY = 86400000L;

    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction("sunday"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** The lock screen line is redrawn just after midnight: days left, metres of the last 7 days. */
    static void midnight(Context c, boolean on) {
        AlarmManager m = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 2, new Intent(c, Reminder.class).setAction("live"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (!on) {
            m.cancel(p);
            return;
        }
        Calendar t = Calendar.getInstance();
        t.add(Calendar.DAY_OF_YEAR, 1);
        t.set(Calendar.HOUR_OF_DAY, 0);
        t.set(Calendar.MINUTE, 1);
        m.set(AlarmManager.RTC, t.getTimeInMillis(), p);
    }

    static void schedule(Context c) {
        AlarmManager m = c.getSystemService(AlarmManager.class);
        if (!Climb.state(c).optBoolean("remind")) {
            m.cancel(alarm(c));
            return;
        }
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, 18);
        t.set(Calendar.MINUTE, 0);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        while (t.get(Calendar.DAY_OF_WEEK) != Calendar.SUNDAY || t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.DAY_OF_YEAR, 1);
        /* a few minutes late is fine: no exact-alarm permission needed */
        m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), alarm(c));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if ("sunday".equals(i.getAction())) remind(c);
        else LiveClimb.show(c);
        schedule(c);
    }

    private static void remind(Context c) {
        JSONObject s = Climb.state(c);
        if (!s.optBoolean("remind") || !Climb.mayNotify(c)) return;
        JSONArray skills = s.optJSONArray("skills");
        JSONObject worst = null;
        long now = System.currentTimeMillis();
        long most = s.optInt("idle", 7) - 1;
        for (int k = 0; skills != null && k < skills.length(); k++) {
            JSONObject x = skills.optJSONObject(k);
            if (x == null || x.optString("nx").isEmpty()) continue;
            long days = (now - x.optLong("last", now)) / DAY;
            if (days > most) {
                most = days;
                worst = x;
            }
        }
        if (worst == null) return;
        Notification n = new Notification.Builder(c, Climb.REMINDER)
            .setSmallIcon(R.drawable.ic_peak)
            .setContentTitle(worst.optString("n") + " has waited " + most + " days")
            .setContentText("Next camp: " + worst.optString("nx"))
            .setContentIntent(Climb.open(c, ""))
            .setAutoCancel(true)
            .build();
        Climb.notifications(c).notify(1, n);
    }
}
