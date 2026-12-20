package com.bekhampha.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.io.File
import java.util.Locale

class AndroidBridge(
    private val activity: MainActivity,
    private val webView: WebView,
    private val otaManager: OtaUpdateManager,
    private val requestMicPermission: (pendingSlot: String) -> Unit
) : TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var hasVietnameseTts = false
    private var triedGoogleEngine = false
    private var activeVoiceName = ""
    private var activeEngineName = ""

    private var recorder: MediaRecorder? = null
    private var player: MediaPlayer? = null
    private var activeSlot: String? = null

    private val voiceDir: File by lazy {
        File(activity.filesDir, "parent_voices").apply {
            if (!exists()) mkdirs()
        }
    }

    init {
        tts = TextToSpeech(activity.applicationContext, this)
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            if (!triedGoogleEngine) {
                triedGoogleEngine = true
                tts = TextToSpeech(activity.applicationContext, this, "com.google.android.tts")
            }
            return
        }

        val viLocale = Locale("vi", "VN")
        val res = tts?.setLanguage(viLocale) ?: TextToSpeech.LANG_NOT_SUPPORTED
        val ok = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED

        if (!ok && !triedGoogleEngine) {
            triedGoogleEngine = true
            try {
                tts?.shutdown()
            } catch (_: Exception) {
            }
            tts = TextToSpeech(activity.applicationContext, this, "com.google.android.tts")
            return
        }

        hasVietnameseTts = ok
        activeEngineName = tts?.defaultEngine ?: ""

        if (ok) {
            val bestVoice = pickBestVietnameseVoice(tts?.voices)
            if (bestVoice != null) {
                tts?.voice = bestVoice
                activeVoiceName = bestVoice.name
            }
        }

        ttsReady = true
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                dispatchJs("window.__onTtsState && window.__onTtsState(true);")
            }

            override fun onDone(utteranceId: String?) {
                dispatchJs("window.__onTtsState && window.__onTtsState(false);")
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                dispatchJs("window.__onTtsState && window.__onTtsState(false);")
            }
        })
    }

    private fun pickBestVietnameseVoice(voices: Set<Voice>?): Voice? {
        if (voices == null) return null
        val viVoices = voices.filter { it.locale.language.equals("vi", ignoreCase = true) }
        if (viVoices.isEmpty()) return null
        return viVoices.sortedWith(
            compareBy<Voice> { it.isNetworkConnectionRequired }
                .thenBy { it.quality < Voice.QUALITY_HIGH }
        ).firstOrNull()
    }

    private fun slotFile(slot: String, ext: String = "m4a"): File {
        val safe = slot.replace(Regex("[^a-zA-Z0-9_-]"), "")
        val safeExt = ext.replace(Regex("[^a-zA-Z0-9]"), "").lowercase().ifEmpty { "m4a" }
        return File(voiceDir, "$safe.$safeExt")
    }

    private fun findSlotFile(slot: String): File? {
        val exts = listOf("m4a", "mp3", "wav", "ogg", "webm")
        for (ext in exts) {
            val f = slotFile(slot, ext)
            if (f.exists() && f.length() > 0L) return f
        }
        return null
    }

    private fun removeAllSlotFiles(slot: String) {
        val exts = listOf("m4a", "mp3", "wav", "ogg", "webm")
        for (ext in exts) {
            val f = slotFile(slot, ext)
            if (f.exists()) f.delete()
        }
    }

    private fun dispatchJs(script: String) {
        activity.runOnUiThread {
            webView.evaluateJavascript(script, null)
        }
    }

    private fun emitRecorderEvent(type: String, slot: String? = null, message: String? = null) {
        val obj = JSONObject()
        obj.put("type", type)
        if (slot != null) obj.put("slot", slot)
        if (message != null) obj.put("message", message)
        val escaped = JSONObject.quote(obj.toString())
        dispatchJs("window.__onRecorderEvent && window.__onRecorderEvent($escaped);")
    }

    @JavascriptInterface
    fun speak(text: String, rate: Float, pitch: Float, interrupt: Boolean) {
        speakWithVolume(text, rate, pitch, interrupt, 1.0f)
    }

    @JavascriptInterface
    fun speakWithVolume(text: String, rate: Float, pitch: Float, interrupt: Boolean, volume: Float) {
        // Never spell Vietnamese with a non-Vietnamese system voice!
        if (!ttsReady || !hasVietnameseTts || text.isBlank() || volume <= 0.01f) return
        activity.runOnUiThread {
            tts?.setSpeechRate(rate.coerceIn(0.75f, 1.35f))
            tts?.setPitch(pitch.coerceIn(0.8f, 1.3f))
            val mode = if (interrupt) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
            val params = Bundle().apply {
                putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume.coerceIn(0f, 1f))
            }
            tts?.speak(text, mode, params, "bekhampha_${System.currentTimeMillis()}")
        }
    }

    @JavascriptInterface
    fun stopSpeak() {
        activity.runOnUiThread {
            tts?.stop()
            dispatchJs("window.__onTtsState && window.__onTtsState(false);")
        }
    }

    @JavascriptInterface
    fun openTtsSettings() {
        activity.runOnUiThread {
            try {
                val intent = Intent("com.android.settings.TTS_SETTINGS")
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                activity.startActivity(intent)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun vibrate(ms: Int) {
        val dur = ms.coerceIn(5, 80).toLong()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator?.vibrate(
                    VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } else {
                @Suppress("DEPRECATION")
                val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                v?.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun startRecording(slot: String) {
        activity.runOnUiThread {
            val granted = ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                requestMicPermission(slot)
                return@runOnUiThread
            }
            beginRecordingInternal(slot)
        }
    }

    fun beginRecordingInternal(slot: String) {
        stopRecordingInternal()
        try {
            removeAllSlotFiles(slot)
            val outFile = slotFile(slot, "m4a")
            val rec = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(activity)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }
            rec.setAudioSource(MediaRecorder.AudioSource.MIC)
            rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            rec.setAudioSamplingRate(44100)
            rec.setAudioEncodingBitRate(96000)
            rec.setOutputFile(outFile.absolutePath)
            rec.prepare()
            rec.start()
            recorder = rec
            activeSlot = slot
            emitRecorderEvent("recording_started", slot)
        } catch (e: Exception) {
            stopRecordingInternal()
            emitRecorderEvent("error", slot, "Không thể bắt đầu ghi âm: ${e.message}")
        }
    }

    @JavascriptInterface
    fun stopRecording(slot: String) {
        activity.runOnUiThread {
            val finishedSlot = activeSlot ?: slot
            val wasRecording = recorder != null
            stopRecordingInternal()
            if (wasRecording) {
                emitRecorderEvent("recording_stopped", finishedSlot)
            }
        }
    }

    private fun stopRecordingInternal() {
        try {
            recorder?.stop()
        } catch (_: Exception) {
        }
        try {
            recorder?.release()
        } catch (_: Exception) {
        }
        recorder = null
        activeSlot = null
    }

    @JavascriptInterface
    fun saveRecordingBase64(slot: String, base64Data: String, ext: String): Boolean {
        return try {
            val bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT)
            if (bytes.isEmpty()) return false
            removeAllSlotFiles(slot)
            val outFile = slotFile(slot, ext)
            outFile.writeBytes(bytes)
            emitRecorderEvent("recording_stopped", slot)
            true
        } catch (e: Exception) {
            emitRecorderEvent("error", slot, "Không lưu được file âm thanh: ${e.message}")
            false
        }
    }

    @JavascriptInterface
    fun playRecording(slot: String) {
        activity.runOnUiThread {
            val file = findSlotFile(slot) ?: return@runOnUiThread
            try {
                player?.release()
                player = MediaPlayer().apply {
                    setDataSource(file.absolutePath)
                    setOnCompletionListener {
                        emitRecorderEvent("playback_done", slot)
                    }
                    prepare()
                    start()
                }
            } catch (e: Exception) {
                emitRecorderEvent("error", slot, "Không phát được bản ghi: ${e.message}")
            }
        }
    }

    @JavascriptInterface
    fun deleteRecording(slot: String) {
        removeAllSlotFiles(slot)
    }

    @JavascriptInterface
    fun hasRecording(slot: String): Boolean {
        return findSlotFile(slot) != null
    }

    @JavascriptInterface
    fun getDeviceInfo(): String {
        val obj = JSONObject()
        obj.put("isAndroidApp", true)
        obj.put("ttsReady", ttsReady)
        obj.put("hasVietnameseTts", hasVietnameseTts)
        obj.put("engineName", activeEngineName)
        obj.put("voiceName", activeVoiceName)
        obj.put("appVersionCode", BuildConfig.VERSION_CODE)
        obj.put("appVersionName", BuildConfig.VERSION_NAME)
        obj.put("webPatchVersion", BuildConfig.WEB_PATCH_VERSION)
        return obj.toString()
    }

    @JavascriptInterface
    fun getUpdateInfo(): String {
        return otaManager.getCurrentInfoJson()
    }

    @JavascriptInterface
    fun checkForUpdates(manifestUrl: String) {
        otaManager.checkForUpdates(manifestUrl)
    }

    @JavascriptInterface
    fun downloadWebPatch(url: String, patchVersion: Int, expectedSha256: String, targetAppVersionCode: Int) {
        otaManager.downloadWebPatch(url, patchVersion, expectedSha256, targetAppVersionCode)
    }

    @JavascriptInterface
    fun downloadAndInstallApk(apkUrl: String, expectedSha256: String) {
        otaManager.downloadAndInstallApk(apkUrl, expectedSha256)
    }

    @JavascriptInterface
    fun installDownloadedApk() {
        activity.runOnUiThread {
            otaManager.launchApkInstaller()
        }
    }

    @JavascriptInterface
    fun clearWebPatch(): Boolean {
        return otaManager.clearWebPatchSync()
    }

    @JavascriptInterface
    fun reloadApp() {
        activity.runOnUiThread {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        activity.runOnUiThread {
            otaManager.openExternalUrl(url)
        }
    }

    fun release() {
        stopRecordingInternal()
        try {
            player?.release()
        } catch (_: Exception) {
        }
        player = null
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {
        }
        tts = null
    }
}
