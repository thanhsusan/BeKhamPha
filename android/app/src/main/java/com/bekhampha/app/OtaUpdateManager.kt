package com.bekhampha.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

class OtaUpdateManager(
    private val activity: MainActivity,
    private val onEvent: (JSONObject) -> Unit
) {
    private val executor = Executors.newSingleThreadExecutor()
    private val otaDir: File by lazy { File(activity.filesDir, "ota") }
    private val otaHtmlFile: File by lazy { File(otaDir, "index.html") }
    private val otaMetaFile: File by lazy { File(otaDir, "ota_meta.json") }
    private val apkCacheDir: File by lazy { File(activity.cacheDir, "updates") }
    private val apkFile: File by lazy { File(apkCacheDir, "update.apk") }

    @Volatile
    private var busy = false

    private fun readOtaMeta(): JSONObject? {
        return try {
            if (!otaMetaFile.exists() || !otaHtmlFile.exists() || otaHtmlFile.length() < 100_000L) {
                null
            } else {
                JSONObject(otaMetaFile.readText(Charsets.UTF_8))
            }
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Returns the active OTA HTML file if it is newer than (or equal to) the bundled APK web patch.
     * Automatically clears stale OTA patches after the user installs a newer major APK.
     */
    fun getActiveOtaHtml(): File? {
        val meta = readOtaMeta() ?: return null
        val otaVersion = meta.optInt("webPatchVersion", 0)
        val otaForVersionCode = meta.optInt("appVersionCode", BuildConfig.VERSION_CODE)
        if (otaForVersionCode < BuildConfig.VERSION_CODE || otaVersion < BuildConfig.WEB_PATCH_VERSION) {
            clearWebPatchSync()
            return null
        }
        return otaHtmlFile
    }

    fun getCurrentInfoJson(): String {
        val meta = readOtaMeta()
        val otaActive = getActiveOtaHtml() != null
        val activePatch = if (otaActive) {
            meta?.optInt("webPatchVersion", BuildConfig.WEB_PATCH_VERSION) ?: BuildConfig.WEB_PATCH_VERSION
        } else {
            BuildConfig.WEB_PATCH_VERSION
        }
        val obj = JSONObject()
        obj.put("isAndroidApp", true)
        obj.put("appVersionCode", BuildConfig.VERSION_CODE)
        obj.put("appVersionName", BuildConfig.VERSION_NAME)
        obj.put("bundledWebPatchVersion", BuildConfig.WEB_PATCH_VERSION)
        obj.put("webPatchVersion", activePatch)
        obj.put("otaActive", otaActive)
        obj.put("githubRepo", BuildConfig.GITHUB_REPO)
        obj.put("manifestUrl", BuildConfig.UPDATE_MANIFEST_URL)
        obj.put("canInstallPackages", canRequestInstalls())
        obj.put("downloadedApkReady", apkFile.exists() && apkFile.length() > 500_000L)
        return obj.toString()
    }

    fun clearWebPatchSync(): Boolean {
        return try {
            if (otaHtmlFile.exists()) otaHtmlFile.delete()
            if (otaMetaFile.exists()) otaMetaFile.delete()
            val tmp = File(otaDir, "index.html.tmp")
            if (tmp.exists()) tmp.delete()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun isTrustedHttpsUrl(urlStr: String): Boolean {
        return try {
            val uri = Uri.parse(urlStr)
            if (!"https".equals(uri.scheme, ignoreCase = true)) return false
            val host = uri.host?.lowercase() ?: return false
            host == "raw.githubusercontent.com" ||
                host == "github.com" ||
                host == "objects.githubusercontent.com" ||
                host.endsWith(".githubusercontent.com")
        } catch (_: Exception) {
            false
        }
    }

    private fun openFollowingRedirects(startUrl: String, timeoutMs: Int): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects < 6) {
            if (!isTrustedHttpsUrl(currentUrl)) {
                throw SecurityException("URL cập nhật không thuộc máy chủ GitHub HTTPS đáng tin cậy.")
            }
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = timeoutMs
                readTimeout = 20_000
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "BeKhamPha/${BuildConfig.VERSION_NAME} Android")
                setRequestProperty("Cache-Control", "no-cache")
            }
            val code = conn.responseCode
            if (code in 301..308) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) throw IllegalStateException("Redirect thiếu Location header.")
                currentUrl = URL(URL(currentUrl), loc).toString()
                redirects++
                continue
            }
            if (code !in 200..299) {
                conn.disconnect()
                throw IllegalStateException("Máy chủ trả mã HTTP $code.")
            }
            return conn
        }
        throw IllegalStateException("Quá nhiều chuyển hướng khi tải cập nhật.")
    }

    private fun sha256Hex(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        BufferedInputStream(FileInputStream(file)).use { input ->
            val buf = ByteArray(16 * 1024)
            while (true) {
                val n = input.read(buf)
                if (n <= 0) break
                digest.update(buf, 0, n)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun emit(type: String, configure: (JSONObject) -> Unit = {}) {
        val obj = JSONObject()
        obj.put("type", type)
        configure(obj)
        onEvent(obj)
    }

    fun checkForUpdates(manifestUrlOverride: String) {
        if (busy) return
        val targetUrl = manifestUrlOverride.ifBlank { BuildConfig.UPDATE_MANIFEST_URL }
        val cacheBusted = if (targetUrl.contains("?")) "$targetUrl&t=${System.currentTimeMillis()}" else "$targetUrl?t=${System.currentTimeMillis()}"
        executor.execute {
            try {
                emit("checking")
                val conn = openFollowingRedirects(cacheBusted, 7_000)
                val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                conn.disconnect()
                val manifest = JSONObject(body)
                emit("check_result") {
                    it.put("manifest", manifest)
                }
            } catch (e: Exception) {
                emit("check_error") {
                    it.put("message", e.message ?: "Không kết nối được GitHub.")
                }
            }
        }
    }

    fun downloadWebPatch(urlStr: String, targetPatchVersion: Int, expectedSha256: String, targetAppVersionCode: Int) {
        if (busy) return
        busy = true
        executor.execute {
            val tmpFile = File(otaDir, "index.html.tmp")
            try {
                if (!otaDir.exists()) otaDir.mkdirs()
                emit("patch_progress") { it.put("percent", 0) }
                val conn = openFollowingRedirects(urlStr, 10_000)
                val total = conn.contentLengthLong
                var downloaded = 0L
                var lastPct = -1
                conn.inputStream.use { input ->
                    FileOutputStream(tmpFile).use { output ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            output.write(buf, 0, n)
                            downloaded += n
                            if (total > 0) {
                                val pct = ((downloaded * 100L) / total).toInt().coerceIn(0, 99)
                                if (pct != lastPct && pct - lastPct >= 3) {
                                    lastPct = pct
                                    emit("patch_progress") { it.put("percent", pct) }
                                }
                            }
                        }
                    }
                }
                conn.disconnect()

                if (tmpFile.length() < 100_000L) {
                    tmpFile.delete()
                    throw IllegalStateException("File bản vá nhỏ bất thường, đã hủy cập nhật.")
                }
                val headBytes = ByteArray(256)
                FileInputStream(tmpFile).use { it.read(headBytes) }
                val head = String(headBytes, Charsets.UTF_8).lowercase()
                if (!head.contains("<!doctype html") && !head.contains("<html")) {
                    tmpFile.delete()
                    throw IllegalStateException("Nội dung tải về không phải trang HTML hợp lệ.")
                }

                if (expectedSha256.isNotBlank()) {
                    val actual = sha256Hex(tmpFile)
                    if (!actual.equals(expectedSha256.trim(), ignoreCase = true)) {
                        tmpFile.delete()
                        throw IllegalStateException("Mã kiểm tra SHA-256 không khớp, đã hủy bản vá.")
                    }
                }

                if (otaHtmlFile.exists()) otaHtmlFile.delete()
                if (!tmpFile.renameTo(otaHtmlFile)) {
                    tmpFile.copyTo(otaHtmlFile, overwrite = true)
                    tmpFile.delete()
                }
                val meta = JSONObject()
                meta.put("webPatchVersion", targetPatchVersion)
                meta.put("appVersionCode", if (targetAppVersionCode > 0) targetAppVersionCode else BuildConfig.VERSION_CODE)
                meta.put("sha256", expectedSha256.trim().lowercase())
                meta.put("updatedAt", System.currentTimeMillis())
                otaMetaFile.writeText(meta.toString(), Charsets.UTF_8)

                emit("patch_ready") {
                    it.put("webPatchVersion", targetPatchVersion)
                }
            } catch (e: Exception) {
                try {
                    if (tmpFile.exists()) tmpFile.delete()
                } catch (_: Exception) {
                }
                emit("patch_error") {
                    it.put("message", e.message ?: "Tải bản cập nhật nhỏ thất bại.")
                }
            } finally {
                busy = false
            }
        }
    }

    fun downloadAndInstallApk(apkUrl: String, expectedSha256: String) {
        if (busy) return
        busy = true
        executor.execute {
            val tmpApk = File(apkCacheDir, "update.apk.tmp")
            try {
                if (!apkCacheDir.exists()) apkCacheDir.mkdirs()
                emit("apk_progress") { it.put("percent", 0) }
                val conn = openFollowingRedirects(apkUrl, 12_000)
                val total = conn.contentLengthLong
                var downloaded = 0L
                var lastPct = -1
                conn.inputStream.use { input ->
                    FileOutputStream(tmpApk).use { output ->
                        val buf = ByteArray(32 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            output.write(buf, 0, n)
                            downloaded += n
                            if (total > 0) {
                                val pct = ((downloaded * 100L) / total).toInt().coerceIn(0, 99)
                                if (pct != lastPct && pct - lastPct >= 2) {
                                    lastPct = pct
                                    emit("apk_progress") {
                                        it.put("percent", pct)
                                        it.put("downloadedBytes", downloaded)
                                        it.put("totalBytes", total)
                                    }
                                }
                            }
                        }
                    }
                }
                conn.disconnect()

                if (tmpApk.length() < 500_000L) {
                    tmpApk.delete()
                    throw IllegalStateException("File APK tải về bị thiếu dung lượng.")
                }
                if (expectedSha256.isNotBlank()) {
                    val actual = sha256Hex(tmpApk)
                    if (!actual.equals(expectedSha256.trim(), ignoreCase = true)) {
                        tmpApk.delete()
                        throw IllegalStateException("Mã kiểm tra SHA-256 của APK không khớp.")
                    }
                }

                if (apkFile.exists()) apkFile.delete()
                if (!tmpApk.renameTo(apkFile)) {
                    tmpApk.copyTo(apkFile, overwrite = true)
                    tmpApk.delete()
                }
                emit("apk_ready") {
                    it.put("percent", 100)
                }
                activity.runOnUiThread {
                    launchApkInstaller()
                }
            } catch (e: Exception) {
                try {
                    if (tmpApk.exists()) tmpApk.delete()
                } catch (_: Exception) {
                }
                emit("apk_error") {
                    it.put("message", e.message ?: "Tải bản cập nhật APK thất bại.")
                }
            } finally {
                busy = false
            }
        }
    }

    private fun canRequestInstalls(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            activity.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun launchApkInstaller() {
        try {
            if (!apkFile.exists()) {
                emit("apk_error") { it.put("message", "Chưa tìm thấy file APK đã tải.") }
                return
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
                emit("need_install_permission") {
                    it.put("message", "Vui lòng bật quyền 'Cài đặt ứng dụng không xác định' cho Bé Khám Phá rồi bấm Cài đặt ngay.")
                }
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${activity.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                activity.startActivity(permIntent)
                return
            }
            val apkUri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                apkFile
            )
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(installIntent)
        } catch (e: Exception) {
            emit("apk_error") {
                it.put("message", "Không mở được trình cài đặt Android: ${e.message}")
            }
        }
    }

    fun openExternalUrl(urlStr: String) {
        try {
            if (!urlStr.startsWith("https://")) return
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(urlStr))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    fun release() {
        executor.shutdownNow()
    }
}
