package com.doceatelie.gourmet;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Appearance only: no access to shop data or network. */
@CapacitorPlugin(name = "BeelieveAppearance")
public class BeelieveAppearancePlugin extends Plugin {
    @SuppressWarnings("deprecation")
    public static void applyToWindow(Activity activity, boolean dark) {
        int background = Color.parseColor(dark ? "#171c18" : "#FFF9ED");
        activity.getWindow().getDecorView().setBackgroundColor(background);
        activity.getWindow().setStatusBarColor(background);
        activity.getWindow().setNavigationBarColor(background);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
            activity.getWindow(), activity.getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
    }
    public static boolean savedDark(Activity activity) {
        String mode = activity.getSharedPreferences("beelieve_appearance", 0).getString("mode", "system");
        return "dark".equals(mode) || ("system".equals(mode)
            && (activity.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES);
    }
    @PluginMethod
    public void apply(PluginCall call) {
        String theme = call.getString("theme");
        String mode = call.getString("preference", "system");
        if (!("light".equals(theme) || "dark".equals(theme))
            || !("light".equals(mode) || "dark".equals(mode) || "system".equals(mode))) {
            call.reject("Tema inválido."); return;
        }
        getActivity().runOnUiThread(() -> {
            getActivity().getSharedPreferences("beelieve_appearance", 0).edit().putString("mode", mode).apply();
            applyToWindow(getActivity(), "dark".equals(theme));
            getBridge().getWebView().setBackgroundColor(Color.parseColor("dark".equals(theme) ? "#171c18" : "#FFF9ED"));
            call.resolve();
        });
    }
}
