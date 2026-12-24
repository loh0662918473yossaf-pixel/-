package com.example

import android.annotation.SuppressLint
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color as ComposeColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.example.ui.theme.MyApplicationTheme
import java.io.ByteArrayInputStream

private const val GAME_ORIGIN = "appassets.androidplatform.net"
private const val GAME_ENTRY_URL = "https://$GAME_ORIGIN/assets/www/index.html"
private const val TAG = "BlockWorld"

class MainActivity : ComponentActivity() {

  private var gameWebView: WebView? = null
  private var isPageReady by mutableStateOf(false)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    // Enforce landscape-only orientation (Minecraft PE style)
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes = window.attributes.apply {
        layoutInDisplayCutoutMode =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
          } else {
            WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
          }
      }
    }

    enableEdgeToEdge()
    hideSystemBars()

    // Forward Android back button to pause/close game menus before exiting
    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val wv = gameWebView
          if (wv == null) {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
            return
          }
          wv.evaluateJavascript(
            "(function(){ return window.BlockWorldLifecycle ? window.BlockWorldLifecycle.onBack() : false; })()"
          ) { result ->
            if (result != "true") {
              finish()
            }
          }
        }
      }
    )

    setContent {
      MyApplicationTheme {
        BlockWorldHostScreen(
          isReady = isPageReady,
          onCreateWebView = { createGameWebView() }
        )
      }
    }
  }

  private fun hideSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
  private fun createGameWebView(): WebView {
    val existing = gameWebView
    if (existing != null) return existing

    val webView = WebView(this).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(Color.parseColor("#1B3B2B"))
      setLayerType(View.LAYER_TYPE_HARDWARE, null)
      isHorizontalScrollBarEnabled = false
      isVerticalScrollBarEnabled = false
      isLongClickable = false
      isHapticFeedbackEnabled = true
      overScrollMode = View.OVER_SCROLL_NEVER
      setOnLongClickListener { true }

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = false
        allowFileAccess = false
        allowContentAccess = false
        mediaPlaybackRequiresUserGesture = false
        useWideViewPort = true
        loadWithOverviewMode = true
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        textZoom = 100
        cacheMode = WebSettings.LOAD_DEFAULT
      }

      addJavascriptInterface(WorldStorageBridge(applicationContext), "AndroidBridge")

      webChromeClient = object : WebChromeClient() {
        override fun onConsoleMessage(msg: ConsoleMessage): Boolean {
          val level = msg.messageLevel()
          val text = "${msg.message()} (${msg.sourceId()}:${msg.lineNumber()})"
          when (level) {
            ConsoleMessage.MessageLevel.ERROR -> Log.e(TAG, "JS ERROR: $text")
            ConsoleMessage.MessageLevel.WARNING -> Log.w(TAG, "JS WARN: $text")
            else -> Log.d(TAG, "JS: $text")
          }
          return true
        }
      }

      webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(
          view: WebView,
          request: WebResourceRequest
        ): WebResourceResponse? {
          val url = request.url
          if (url.host != GAME_ORIGIN) {
            return WebResourceResponse(
              "text/plain",
              "UTF-8",
              403,
              "Forbidden",
              emptyMap(),
              ByteArrayInputStream(ByteArray(0))
            )
          }
          val rawPath = url.path ?: return null
          if (!rawPath.startsWith("/assets/www/")) return null
          val assetPath = rawPath.removePrefix("/assets/").trimStart('/')
          if (assetPath.contains("..")) return null

          return try {
            val stream = assets.open(assetPath)
            val mime = guessMimeType(assetPath)
            val headers = mapOf(
              "Access-Control-Allow-Origin" to "https://$GAME_ORIGIN",
              "Cache-Control" to "no-store"
            )
            WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream)
          } catch (e: Exception) {
            Log.e(TAG, "Asset load failed: $assetPath", e)
            null
          }
        }

        override fun shouldOverrideUrlLoading(
          view: WebView,
          request: WebResourceRequest
        ): Boolean {
          return request.url.host != GAME_ORIGIN
        }

        override fun onPageFinished(view: WebView, url: String) {
          super.onPageFinished(view, url)
          isPageReady = true
        }
      }

      loadUrl(GAME_ENTRY_URL)
    }

    gameWebView = webView
    return webView
  }

  private fun guessMimeType(path: String): String {
    return when {
      path.endsWith(".html", ignoreCase = true) -> "text/html"
      path.endsWith(".js", ignoreCase = true) || path.endsWith(".mjs", ignoreCase = true) ->
        "application/javascript"
      path.endsWith(".css", ignoreCase = true) -> "text/css"
      path.endsWith(".json", ignoreCase = true) -> "application/json"
      path.endsWith(".png", ignoreCase = true) -> "image/png"
      path.endsWith(".jpg", ignoreCase = true) || path.endsWith(".jpeg", ignoreCase = true) ->
        "image/jpeg"
      path.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
      path.endsWith(".ttf", ignoreCase = true) -> "font/ttf"
      path.endsWith(".woff2", ignoreCase = true) -> "font/woff2"
      path.endsWith(".wasm", ignoreCase = true) -> "application/wasm"
      else -> "application/octet-stream"
    }
  }

  override fun onPause() {
    gameWebView?.evaluateJavascript(
      "if (window.BlockWorldLifecycle) { window.BlockWorldLifecycle.onPause(); }",
      null
    )
    gameWebView?.onPause()
    super.onPause()
  }

  override fun onResume() {
    super.onResume()
    hideSystemBars()
    gameWebView?.onResume()
  }

  override fun onDestroy() {
    gameWebView?.apply {
      removeJavascriptInterface("AndroidBridge")
      loadUrl("about:blank")
      destroy()
    }
    gameWebView = null
    super.onDestroy()
  }
}

@Composable
private fun BlockWorldHostScreen(
  isReady: Boolean,
  onCreateWebView: () -> WebView
) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(ComposeColor(0xFF1B3B2B))
  ) {
    AndroidView(
      factory = { onCreateWebView() },
      modifier = Modifier
        .fillMaxSize()
        .testTag("game_webview")
    )

    AnimatedVisibility(
      visible = !isReady,
      exit = fadeOut()
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(ComposeColor(0xFF1B3B2B))
          .windowInsetsPadding(WindowInsets.safeDrawing),
        contentAlignment = Alignment.Center
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center
        ) {
          Text(
            text = stringResource(R.string.loading_title),
            color = ComposeColor(0xFF7BF078),
            fontSize = 30.sp,
            fontWeight = FontWeight.ExtraBold
          )
          Spacer(modifier = Modifier.height(16.dp))
          CircularProgressIndicator(
            modifier = Modifier.size(36.dp),
            color = ComposeColor(0xFF52D669),
            trackColor = ComposeColor(0xFF28553F),
            strokeWidth = 3.dp
          )
          Spacer(modifier = Modifier.height(12.dp))
          Text(
            text = stringResource(R.string.loading_terrain),
            color = ComposeColor(0xFFCDE5D2),
            style = MaterialTheme.typography.bodyMedium
          )
        }
      }
    }
  }
}
