package com.doceatelie.gourmet;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Saves only the report explicitly requested by the user, using Android's document picker. */
@CapacitorPlugin(name = "BeelieveReports")
public class BeelieveReportsPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String content = call.getString("content");
        String filename = call.getString("filename", "relatorio.csv");
        if (content == null || content.length() > 5 * 1024 * 1024
                || !filename.matches("[A-Za-z0-9_-]+\\.csv")) {
            call.reject("Relatório inválido ou muito grande para exportar.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/csv");
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "saveResult");
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject response = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        String content = call.getString("content");
        if (uri == null || content == null) {
            call.reject("Não foi possível escolher o destino do relatório.");
            return;
        }
        try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "w")) {
            if (stream == null) throw new java.io.IOException("No output stream");
            stream.write(content.getBytes(StandardCharsets.UTF_8));
            response.put("saved", true);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Não foi possível salvar o relatório no destino escolhido.");
        }
    }
}
