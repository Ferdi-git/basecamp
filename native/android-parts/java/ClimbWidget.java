package io.github.ferdigit.basecamp;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** The mountain on the home screen: the photo of your zone, your height, your next camp. */
public class ClimbWidget extends AppWidgetProvider {

    static final int[] ZONES = { R.drawable.zone_0, R.drawable.zone_1, R.drawable.zone_2, R.drawable.zone_3, R.drawable.zone_4 };

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        m.updateAppWidget(new ComponentName(c, ClimbWidget.class), views(c));
        m.updateAppWidget(new ComponentName(c, PlusWidget.class), PlusWidget.views(c));
    }

    private static RemoteViews views(Context c) {
        JSONObject s = Climb.state(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_climb);
        int zone = Math.max(0, Math.min(4, s.optInt("zone")));
        v.setImageViewResource(R.id.photo, ZONES[zone]);
        String camp = s.optString("camp");
        if (s.has("alt")) {
            v.setTextViewText(R.id.height, Climb.metres(s.optDouble("alt")));
            v.setTextViewText(R.id.where, s.optString("zn") + " · " + s.optInt("pct") + "%");
        } else {
            v.setTextViewText(R.id.height, "Basecamp");
            v.setTextViewText(R.id.where, "Open the app once to start");
        }
        String skill = s.optString("skill");
        v.setTextViewText(R.id.camplab, c.getString(R.string.w_next) + (skill.isEmpty() ? "" : " · " + skill));
        v.setTextViewText(R.id.camp, camp);
        v.setViewVisibility(R.id.campbox, camp.isEmpty() ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.root, Climb.open(c, ""));
        v.setOnClickPendingIntent(R.id.campbox, Climb.open(c, "camp"));
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, views(c));
    }
}
