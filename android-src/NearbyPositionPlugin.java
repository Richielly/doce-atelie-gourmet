package com.doceatelie.gourmet;

import android.Manifest;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import android.os.Handler;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name="NearbyPosition", permissions={
    @Permission(alias="position", strings={Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION})
})
public class NearbyPositionPlugin extends Plugin implements LocationListener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall pending;
    private LocationManager manager;
    private final Runnable timeout = () -> finish(null);

    @PluginMethod
    public void position(PluginCall call) {
        if (getPermissionState("position") != PermissionState.GRANTED) {
            if (!call.getBoolean("ask", false)) {
                call.reject("Localização desativada.");
                return;
            }
            requestPermissionForAlias("position",call,"locate");
            return;
        }
        locate(call);
    }

    @PermissionCallback
    private void locate(PluginCall call) {
        main.post(() -> {
            if (getPermissionState("position") != PermissionState.GRANTED || !getActivity().hasWindowFocus() || pending != null) {
                call.reject("Permita a localização precisa durante o uso.");
                return;
            }
            pending = call;
            manager = (LocationManager) getContext().getSystemService(android.content.Context.LOCATION_SERVICE);
            try {
                main.postDelayed(timeout, 15000);
                for (String provider : new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}) {
                    if (manager.isProviderEnabled(provider)) {
                        manager.requestLocationUpdates(provider,1000,0,this,Looper.getMainLooper());
                    }
                }
            } catch (SecurityException | IllegalArgumentException error) {
                finish(null);
            }
        });
    }

    private void finish(Location location) {
        if (pending == null) return;
        main.removeCallbacks(timeout);
        manager.removeUpdates(this);
        PluginCall call = pending;
        pending = null;
        if (location == null) {
            call.reject("Confira a localização precisa e tente de novo.");
            return;
        }
        JSObject result = new JSObject();
        result.put("latitude", location.getLatitude());
        result.put("longitude", location.getLongitude());
        result.put("accuracy", location.getAccuracy());
        call.resolve(result);
    }

    @Override public void onLocationChanged(Location location) {
        if (location.hasAccuracy() && location.getAccuracy()<=100 &&
            android.os.SystemClock.elapsedRealtimeNanos()-location.getElapsedRealtimeNanos()<=15000000000L) finish(location);
    }
    @Override protected void handleOnPause() { finish(null); }
    @Override public void onProviderDisabled(String provider) {}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onStatusChanged(String provider,int status,Bundle extras) {}
}
