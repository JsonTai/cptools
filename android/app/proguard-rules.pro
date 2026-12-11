# 保留 WebView JS 桥接相关（当前无 @JavascriptInterface，预留）
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
