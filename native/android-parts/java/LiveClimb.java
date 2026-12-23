package io.github.ferdigit.basecamp;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/** A quiet line on the lock screen: the countdown to a date, or the metres climbed this week. */
final class LiveClimb {

    private LiveClimb() {}

    static void show(Context c) {
        NotificationManager m = Climb.notifications(c);
        JSONObject live = Climb.state(c).optJSONObject("live");
        long now = System.currentTimeMillis();
        boolean date = live != null && "date".equals(live.optString("k"));
        long at = live == null ? 0 : live.optLong("at");
        if (live == null || !Climb.mayNotify(c) || (date && at <= now)) {
            m.cancel(2);
            Reminder.midnight(c, false);
            return;
        }
        Notification.Builder b = new Notification.Builder(c, Climb.LIVE)
            .setSmallIcon(R.drawable.ic_peak)
            .setContentIntent(Climb.open(c, ""))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setOngoing(true);
        if (date) {
            b.setContentTitle(live.optString("n")).setTimeoutAfter(at - now);
            /* the page sends the start of that day: nights left to sleep; the last day counts down by itself */
            long days = Math.round((at - midnight(now)) / 86400000.0);
            if (days > 1) b.setContentText(days + " days left").setShowWhen(false);
            else b.setContentText("Tomorrow").setUsesChronometer(true).setChronometerCountDown(true).setShowWhen(true).setWhen(at);
        } else {
            int goal = Math.max(1, live.optInt("goal"));
            int got = week(live.optJSONArray("days"), now);
            b
                .setContentTitle(Climb.metres(got) + " of " + Climb.metres(goal) + " this week")
                .setContentText(got >= goal ? "Goal reached" : "Next camp: " + Climb.state(c).optString("camp"))
                .setProgress(goal, Math.min(got, goal), false)
                .setShowWhen(false);
        }
        m.notify(2, b.build());
        Reminder.midnight(c, true);
    }

    private static long midnight(long t) {
        Calendar d = Calendar.getInstance();
        d.setTimeInMillis(t);
        d.set(Calendar.HOUR_OF_DAY, 0);
        d.set(Calendar.MINUTE, 0);
        d.set(Calendar.SECOND, 0);
        d.set(Calendar.MILLISECOND, 0);
        return d.getTimeInMillis();
    }

    /** The metres of the last 7 days, today included: days = [[start of the day, metres], …]. */
    private static int week(JSONArray days, long now) {
        double m = 0;
        long from = midnight(now) - 6 * 86400000L - 7200000L;
        for (int k = 0; days != null && k < days.length(); k++) {
            JSONArray d = days.optJSONArray(k);
            if (d != null && d.optLong(0) >= from) m += d.optDouble(1, 0);
        }
        return (int) Math.max(0, Math.round(m));
    }
}
