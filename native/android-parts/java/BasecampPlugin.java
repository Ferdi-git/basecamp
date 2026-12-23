package io.github.ferdigit.basecamp;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;
import android.speech.RecognizerIntent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;

/** What the page can ask of the phone (src/web/android.js). */
@CapacitorPlugin(name = "Basecamp", permissions = @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class BasecampPlugin extends Plugin {

    private static final int SIDE = 2048;
    private String go = "";
    private Uri shared;

    @Override
    public void load() {
        read(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent i) {
        super.handleOnNewIntent(i);
        read(i);
        if (!go.isEmpty()) getBridge().triggerWindowJSEvent("basecampgo");
    }

    private void read(Intent i) {
        /* an intent already used comes back when the app is reopened from the recent apps: ignore it */
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        if (Intent.ACTION_SEND.equals(i.getAction()) && i.getType() != null && i.getType().startsWith("image/")) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            /* only what another app shares through a provider, never a path to this app's own files */
            if (u != null && "content".equals(u.getScheme()) && !String.valueOf(u.getAuthority()).startsWith(getContext().getPackageName())) {
                shared = u;
                go = "share";
            }
            return;
        }
        String g = i.getStringExtra("go");
        if (g != null) go = g;
    }

    /** What the app was opened for, once: {go, image}. */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject r = new JSObject();
        r.put("go", go);
        if ("share".equals(go) && shared != null) {
            try {
                r.put("image", picture(shared));
            } catch (Exception | OutOfMemoryError e) {
                r.put("error", true);
            }
        }
        go = "";
        shared = null;
        call.resolve(r);
    }

    /** The shared picture as a JPEG of at most 2048 px, in base64. */
    private String picture(Uri u) throws Exception {
        Bitmap b;
        if (Build.VERSION.SDK_INT >= 28) {
            b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContext().getContentResolver(), u), (d, info, s) -> {
                int w = info.getSize().getWidth();
                int h = info.getSize().getHeight();
                float k = Math.min(1f, (float) SIDE / Math.max(w, h));
                d.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        } else {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = getContext().getContentResolver().openInputStream(u)) {
                BitmapFactory.decodeStream(in, null, o);
            }
            o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, Math.max(o.outWidth, o.outHeight) / SIDE)));
            o.inJustDecodeBounds = false;
            try (InputStream in = getContext().getContentResolver().openInputStream(u)) {
                b = BitmapFactory.decodeStream(in, null, o);
            }
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 86, out);
        b.recycle();
        return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    /** The page's state: refreshes the widgets, the reminder and the lock screen (the icon waits until the app is left). */
    @PluginMethod
    public void sync(PluginCall call) {
        Climb.prefs(getContext()).edit().putString("state", call.getData().toString()).apply();
        ClimbWidget.refresh(getContext());
        Reminder.schedule(getContext());
        LiveClimb.show(getContext());
        call.resolve();
    }

    @PluginMethod
    public void askNotify(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notify") != PermissionState.GRANTED) requestPermissionForAlias("notify", call, "asked");
        else asked(call);
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Climb.mayNotify(getContext()));
        call.resolve(r);
    }

    /** The phone's picture chooser: {image}, empty when nothing was chosen. */
    @PluginMethod
    public void pick(PluginCall call) {
        try {
            startActivityForResult(call, new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), "picked");
        } catch (Exception e) {
            call.reject("unavailable");
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri u = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        /* decoding a big photo takes a moment: not on the screen's thread */
        getBridge().execute(() -> {
            JSObject r = new JSObject();
            try {
                r.put("image", u == null ? "" : picture(u));
                call.resolve(r);
            } catch (Exception | OutOfMemoryError e) {
                call.reject("unreadable");
            }
        });
    }

    /** Hands a file the page made (the climb's video or picture) to Android's share sheet: {name, type, data in base64}. */
    @PluginMethod
    public void give(PluginCall call) {
        String type = call.getString("type", "");
        String name = String.valueOf(call.getString("name", "")).replaceAll("[^A-Za-z0-9._-]", "");
        try {
            File dir = new File(getContext().getCacheDir(), "share");
            dir.mkdirs();
            File f = new File(dir, name.isEmpty() ? "my-climb" : name);
            try (FileOutputStream out = new FileOutputStream(f)) {
                out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri(null, u));
            getActivity().startActivity(Intent.createChooser(i, null));
            call.resolve();
        } catch (Exception e) {
            call.reject("unavailable");
        }
    }

    /** The phone's own dictation window: no microphone permission needed. */
    @PluginMethod
    public void listen(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "What did you just do?");
        try {
            startActivityForResult(call, i, "heard");
        } catch (Exception e) {
            call.reject("unavailable");
        }
    }

    @ActivityCallback
    private void heard(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        ArrayList<String> l = result.getResultCode() == Activity.RESULT_OK && result.getData() != null
            ? result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            : null;
        r.put("text", l == null || l.isEmpty() ? "" : l.get(0));
        call.resolve(r);
    }
}
