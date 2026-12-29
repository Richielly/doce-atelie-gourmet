package com.doceatelie.gourmet;

import android.os.Build;
import android.os.CancellationSignal;
import androidx.core.content.ContextCompat;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CreateCredentialResponse;
import androidx.credentials.CreatePublicKeyCredentialRequest;
import androidx.credentials.CreatePublicKeyCredentialResponse;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.GetPublicKeyCredentialOption;
import androidx.credentials.PublicKeyCredential;
import androidx.credentials.exceptions.CreateCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** OS-managed passkeys. No biometric material is read, saved or exposed to JavaScript. */
@CapacitorPlugin(name = "ElumePasskeys")
public class ElumePasskeysPlugin extends Plugin {
    private boolean busy = false;
    private boolean ready(PluginCall call) {
        if (Build.VERSION.SDK_INT < 28) { call.reject("Passkeys exigem Android 9 ou superior. Use recuperação por código."); return false; }
        if (busy) { call.reject("Conclua a verificação atual."); return false; }
        if (call.getString("options") == null) { call.reject("Opções de verificação ausentes."); return false; }
        busy = true;
        return true;
    }
    @PluginMethod
    public void register(PluginCall call) {
        if (!ready(call)) return;
        getActivity().runOnUiThread(() -> {
            try {
                CreatePublicKeyCredentialRequest request = new CreatePublicKeyCredentialRequest(call.getString("options"));
                CredentialManager.create(getContext()).createCredentialAsync(getActivity(), request, new CancellationSignal(),
                    ContextCompat.getMainExecutor(getContext()), new CredentialManagerCallback<CreateCredentialResponse, CreateCredentialException>() {
                        public void onResult(CreateCredentialResponse result) {
                            busy = false;
                            if (!(result instanceof CreatePublicKeyCredentialResponse)) { call.reject("Resposta de passkey inválida."); return; }
                            JSObject value = new JSObject();
                            value.put("credential", ((CreatePublicKeyCredentialResponse) result).getRegistrationResponseJson());
                            call.resolve(value);
                        }
                        public void onError(CreateCredentialException error) { busy = false; call.reject("Passkey não criada. Confira o domínio associado e o gerenciador de credenciais, ou use um código."); }
                    });
            } catch (Exception error) { busy = false; call.reject("Não foi possível iniciar a passkey."); }
        });
    }
    @PluginMethod
    public void login(PluginCall call) {
        if (!ready(call)) return;
        getActivity().runOnUiThread(() -> {
            try {
                GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(new GetPublicKeyCredentialOption(call.getString("options"))).build();
                CredentialManager.create(getContext()).getCredentialAsync(getActivity(), request, new CancellationSignal(),
                    ContextCompat.getMainExecutor(getContext()), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        public void onResult(GetCredentialResponse result) {
                            busy = false;
                            if (!(result.getCredential() instanceof PublicKeyCredential)) { call.reject("Resposta de passkey inválida."); return; }
                            JSObject value = new JSObject();
                            value.put("credential", ((PublicKeyCredential) result.getCredential()).getAuthenticationResponseJson());
                            call.resolve(value);
                        }
                        public void onError(GetCredentialException error) { busy = false; call.reject("Acesso não confirmado. Tente uma passkey disponível ou um código de recuperação."); }
                    });
            } catch (Exception error) { busy = false; call.reject("Não foi possível iniciar a verificação."); }
        });
    }
}
