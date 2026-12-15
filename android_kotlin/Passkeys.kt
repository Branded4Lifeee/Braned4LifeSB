package io.github.ghostkrampus.gecko_bible

import android.app.Activity
import android.os.Build
import android.os.CancellationSignal
import androidx.credentials.CreateCredentialResponse
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.credentials.exceptions.CreateCredentialCancellationException
import androidx.credentials.exceptions.CreateCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executor

/**
 * Passkeys for the optional account (lib/account/), through Android's
 * Credential Manager: the phone's screen lock makes and uses them, and Google
 * Password Manager can keep them in step with the reader's other devices. The
 * requests and answers are the same WebAuthn JSON the website uses, so
 * branded4life.net checks them in the same way (it lists this app in
 * /.well-known/assetlinks.json).
 */
class Passkeys(private val activity: Activity) : MethodChannel.MethodCallHandler {
    private val manager by lazy { CredentialManager.create(activity) }
    private val main = Executor { activity.runOnUiThread(it) }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        val json = call.argument<String>("json")
        when {
            call.method == "supported" -> result.success(Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
            json == null -> result.error("failed", "No request", null)
            call.method == "create" -> create(json, result)
            call.method == "get" -> get(json, result)
            else -> result.notImplemented()
        }
    }

    private fun create(json: String, result: MethodChannel.Result) {
        manager.createCredentialAsync(
            activity,
            CreatePublicKeyCredentialRequest(json),
            CancellationSignal(),
            main,
            object : CredentialManagerCallback<CreateCredentialResponse, CreateCredentialException> {
                override fun onResult(response: CreateCredentialResponse) {
                    if (response is CreatePublicKeyCredentialResponse) {
                        result.success(response.registrationResponseJson)
                    } else {
                        result.error("failed", "Not a passkey", null)
                    }
                }

                override fun onError(e: CreateCredentialException) {
                    val code = if (e is CreateCredentialCancellationException) "cancelled" else "failed"
                    result.error(code, e.message ?: e.type, null)
                }
            },
        )
    }

    private fun get(json: String, result: MethodChannel.Result) {
        manager.getCredentialAsync(
            activity,
            GetCredentialRequest(listOf(GetPublicKeyCredentialOption(json))),
            CancellationSignal(),
            main,
            object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                override fun onResult(response: GetCredentialResponse) {
                    val credential = response.credential
                    if (credential is PublicKeyCredential) {
                        result.success(credential.authenticationResponseJson)
                    } else {
                        result.error("failed", "Not a passkey", null)
                    }
                }

                override fun onError(e: GetCredentialException) {
                    val code = when (e) {
                        is GetCredentialCancellationException -> "cancelled"
                        is NoCredentialException -> "none"
                        else -> "failed"
                    }
                    result.error(code, e.message ?: e.type, null)
                }
            },
        )
    }
}
