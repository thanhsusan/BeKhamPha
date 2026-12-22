package com.bekhampha.app

import android.Manifest
import android.annotation.SuppressLint
import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import java.io.FileInputStream

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bridge: AndroidBridge
    private lateinit var otaManager: OtaUpdateManager
    private var pendingMicSlot: String? = null
    private var lastBackPressedMs = 0L

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val slot = pendingMicSlot
        pendingMicSlot = null
        if (granted && slot != null) {
            bridge.beginRecordingInternal(slot)
        } else if (slot != null) {
            Toast.makeText(this, "Cần quyền Micro để ghi âm giọng Bố Mẹ.", Toast.LENGTH_SHORT).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveMode()

        webView = WebView(this)
        webView.setBackgroundColor(android.graphics.Color.parseColor("#FAF3E3"))
        webView.overScrollMode = android.view.View.OVER_SCROLL_NEVER
        webView.isHorizontalScrollBarEnabled = false
        webView.isVerticalScrollBarEnabled = false
        setContentView(webView)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        otaManager = OtaUpdateManager(this) { payload ->
            val escaped = org.json.JSONObject.quote(payload.toString())
            runOnUiThread {
                webView.evaluateJavascript("window.__onUpdateEvent && window.__onUpdateEvent($escaped);", null)
            }
        }

        bridge = AndroidBridge(this, webView, otaManager) { slot ->
            pendingMicSlot = slot
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
        webView.addJavascriptInterface(bridge, "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val url = request.url
                if (url.host == "appassets.androidplatform.net" && url.path == "/assets/www/index.html") {
                    val otaFile = otaManager.getActiveOtaHtml()
                    if (otaFile != null) {
                        return try {
                            WebResourceResponse(
                                "text/html",
                                "utf-8",
                                FileInputStream(otaFile)
                            )
                        } catch (_: Exception) {
                            assetLoader.shouldInterceptRequest(url)
                        }
                    }
                }
                return assetLoader.shouldInterceptRequest(url)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.__handleAndroidBack ? window.__handleAndroidBack() : 'home'") { res ->
                    val cleaned = res?.replace("\"", "") ?: "home"
                    if (cleaned == "home") {
                        val now = System.currentTimeMillis()
                        if (now - lastBackPressedMs < 2000L) {
                            finish()
                        } else {
                            lastBackPressedMs = now
                            Toast.makeText(
                                this@MainActivity,
                                "Nhấn thêm lần nữa để thoát Bé Khám Phá",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    private fun applyImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveMode()
    }

    override fun onPause() {
        webView.evaluateJavascript("window.__onAppPause && window.__onAppPause();", null)
        super.onPause()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        webView.evaluateJavascript("window.__onAppResume && window.__onAppResume();", null)
        applyImmersiveMode()
    }

    override fun onDestroy() {
        otaManager.release()
        bridge.release()
        webView.destroy()
        super.onDestroy()
    }
}
