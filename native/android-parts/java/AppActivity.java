package io.github.ferdigit.basecamp;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

/** The app's screen. The launcher sees it as ".MainActivity" (an alias in the manifest), so home screen icons keep working. */
public class AppActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BasecampPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    /** The icon changes only once the app is out of sight: some launchers close the app when it does. */
    @Override
    public void onStop() {
        super.onStop();
        ZoneIcon.apply(this);
    }
}
