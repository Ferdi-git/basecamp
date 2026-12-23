package io.github.ferdigit.basecamp;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** One square: your height and a +, which opens "I just did…". */
public class PlusWidget extends AppWidgetProvider {

    static RemoteViews views(Context c) {
        JSONObject s = Climb.state(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_plus);
        v.setTextViewText(R.id.height, s.has("alt") ? Climb.metres(s.optDouble("alt")) : "Basecamp");
        v.setOnClickPendingIntent(R.id.root, Climb.open(c, "did"));
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, views(c));
    }
}
