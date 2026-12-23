package io.github.ferdigit.basecamp;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import org.json.JSONObject;

/** The launcher icon of the zone you are in (switch in Settings, off by default). One alias per zone in the manifest. */
final class ZoneIcon {

    private static final String[] NAMES = { ".MainActivity", ".Zone1", ".Zone2", ".Zone3", ".Zone4" };

    private ZoneIcon() {}

    static void apply(Context c) {
        JSONObject s = Climb.state(c);
        int want = s.optBoolean("icon") ? Math.max(0, Math.min(4, s.optInt("zone"))) : 0;
        if (Climb.prefs(c).getInt("icon", 0) == want) return;
        PackageManager m = c.getPackageManager();
        /* the new one first, so there is never a moment without an icon */
        set(c, m, want, true);
        for (int k = 0; k < NAMES.length; k++) if (k != want) set(c, m, k, false);
        Climb.prefs(c).edit().putInt("icon", want).apply();
    }

    private static void set(Context c, PackageManager m, int k, boolean on) {
        m.setComponentEnabledSetting(
            new ComponentName(c.getPackageName(), "io.github.ferdigit.basecamp" + NAMES[k]),
            on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        );
    }
}
