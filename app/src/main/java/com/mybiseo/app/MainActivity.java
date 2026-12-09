package com.mybiseo.app;

import android.Manifest;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.IntentFilter;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** 앱에 함께 들어 있는 웹 화면(assets/www)을 띄우고, 이미지 저장·알람 예약·사진 고르기를 연결한다. */
public class MainActivity extends Activity {
    private static final int REQ_FILE = 11;
    private static final int REQ_NOTIFY = 12;
    private static final int REQ_MODEL = 13;
    private static final int REQ_MIC = 14;
    private static final int REQ_STEPS = 15;
    /** 앱 화면이 지금 보이는 중인지 (보이는 동안에는 걷기 알림을 알림창 대신 화면의 비서가 말한다) */
    static volatile boolean visible;
    private static final String HOME = "file:///android_asset/www/index.html";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private boolean shownForLock;
    private BroadcastReceiver unlockReceiver;
    private VoiceBridge voice;
    private static final String PREFS = "my_biseo_ui";
    private static final String PREF_THEME = "theme";

    /** 화면 테마(light · dark · black)에 맞춰 창 배경·상태바·내비게이션바 색과 아이콘 밝기를 바꾼다 */
    private void applyTheme(String theme) {
        boolean light = !("dark".equals(theme) || "black".equals(theme));
        int bg = "black".equals(theme) ? 0xFF000000 : "dark".equals(theme) ? 0xFF211B23 : getColor(R.color.page_bg);
        getWindow().setBackgroundDrawable(new ColorDrawable(bg));
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        View decor = getWindow().getDecorView();
        int flags = decor.getSystemUiVisibility();
        int lightBars = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(light ? flags | lightBars : flags & ~lightBars);
        if (web != null) web.setBackgroundColor(bg);
    }

    private boolean isSystemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    /** 폰의 다크 모드가 바뀌면 웹 화면에 알려 '폰 설정' 테마가 바로 따라가게 한다 */
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        callJs("window.__biseoTheme && window.__biseoTheme()");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        AlarmScheduler.ensureChannel(this);
        web = new WebView(this);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        applyTheme(getSharedPreferences(PREFS, MODE_PRIVATE).getString(PREF_THEME, "light"));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "NativeBridge");
        // 폰 내장 AI 의 상태·답변을 웹 화면으로 전달
        LlmBridge.setListener(new LlmBridge.Listener() {
            @Override public void onStatus(String status) { callJs("window.__biseoAiStatus && window.__biseoAiStatus(" + JSONObject.quote(status) + ")"); }
            @Override public void onPart(String reqId, String text) { callJs("window.__biseoAiPart && window.__biseoAiPart(" + JSONObject.quote(reqId) + "," + JSONObject.quote(text) + ")"); }
            @Override public void onDone(String reqId, boolean ok, String text) { callJs("window.__biseoAiDone && window.__biseoAiDone(" + JSONObject.quote(reqId) + "," + ok + "," + JSONObject.quote(text) + ")"); }
        });
        // 음성 대화: 들은 말·말하기 상태를 웹 화면으로 전달
        voice = new VoiceBridge(this, new VoiceBridge.Listener() {
            @Override public void onVoice(String kind, String text) { callJs("window.__biseoVoice && window.__biseoVoice(" + JSONObject.quote(kind) + "," + JSONObject.quote(text) + ")"); }
            @Override public void onSpeak(String state) { callJs("window.__biseoSpeak && window.__biseoSpeak(" + JSONObject.quote(state) + ")"); }
        });
        LlmBridge.warmUp(this);
        if (LockService.isEnabled(this)) {
            try { startForegroundService(new Intent(this, LockService.class)); } catch (Exception ignored) { }
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u != null && u.toString().startsWith("file:///android_asset/")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true; // 앱 화면 밖의 주소는 웹뷰에서 열지 않는다
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(pick, getString(R.string.pick_image)), REQ_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });

        // 잠금화면 비서로 떠 있다가 잠금이 풀리면 뒤로 물러나 원래 쓰던 화면이 보이게 한다
        unlockReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent intent) {
                if (shownForLock) {
                    shownForLock = false;
                    moveTaskToBack(true);
                }
            }
        };
        registerReceiver(unlockReceiver, new IntentFilter(Intent.ACTION_USER_PRESENT));

        if (savedInstanceState == null) web.loadUrl(HOME); else web.restoreState(savedInstanceState);
        applyAlarmWindow(getIntent());
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        applyAlarmWindow(intent);
    }

    private void callJs(final String js) {
        runOnUiThread(() -> { try { web.evaluateJavascript(js, null); } catch (Exception ignored) { } });
    }

    /** 마이크 권한이 있으면 듣기 시작, 없으면 권한을 먼저 묻는다 */
    void startVoice() {
        runOnUiThread(() -> {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                return;
            }
            voice.startListening();
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_STEPS) {
            StepTracker.start(this);
            return;
        }
        if (requestCode != REQ_MIC) return;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) voice.startListening();
        else callJs("window.__biseoVoice && window.__biseoVoice('error','permission')");
    }

    /** 사용자가 AI 모델 파일을 고르게 한다 */
    void pickModelFile() {
        runOnUiThread(() -> {
            try {
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                startActivityForResult(Intent.createChooser(pick, getString(R.string.pick_model)), REQ_MODEL);
            } catch (Exception ignored) { }
        });
    }

    /** 알람으로 열렸거나 잠금화면 비서가 켜져 있으면 잠금화면 위에 표시한다. 화면을 켜는 것은 알람일 때만 */
    private void applyAlarmWindow(Intent intent) {
        boolean alarm = intent != null && intent.getBooleanExtra("alarm", false);
        boolean lock = LockService.isEnabled(this);
        setShowWhenLocked(alarm || lock);
        setTurnScreenOn(alarm);
        if (intent != null && intent.getBooleanExtra("lock", false)) {
            intent.removeExtra("lock");
            shownForLock = true;
            callJs("window.__biseoLock && window.__biseoLock()");
        }
        if (alarm) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.cancelAll();
            if (intent != null) intent.removeExtra("alarm");
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        StepTracker.start(this);
    }

    /** 걸음 센서를 읽는 권한(신체 활동)과 알림 권한을 요청한다. 이미 있으면 바로 세기 시작한다 */
    void requestStepPermission() {
        runOnUiThread(() -> {
            java.util.ArrayList<String> need = new java.util.ArrayList<>();
            if (checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.ACTIVITY_RECOGNITION);
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS);
            if (need.isEmpty()) StepTracker.start(this);
            else requestPermissions(need.toArray(new String[0]), REQ_STEPS);
        });
    }

    @Override
    protected void onStop() {
        super.onStop();
        visible = false;
        setShowWhenLocked(LockService.isEnabled(this));
        setTurnScreenOn(false);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    protected void onDestroy() {
        if (unlockReceiver != null) {
            try { unregisterReceiver(unlockReceiver); } catch (Exception ignored) { }
        }
        LlmBridge.setListener(null);
        if (voice != null) voice.release();
        super.onDestroy();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        moveTaskToBack(true);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_MODEL) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) LlmBridge.importModel(this, data.getData());
            return;
        }
        if (requestCode != REQ_FILE || fileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                result = new Uri[clip.getItemCount()];
                for (int i = 0; i < clip.getItemCount(); i++) result[i] = clip.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    /** 웹 화면(window.NativeBridge)에서 부르는 기능 */
    static final class Bridge {
        private final Context app;
        private final MainActivity activity;

        Bridge(MainActivity a) {
            activity = a;
            app = a.getApplicationContext();
        }

        private File imageDir() {
            File d = new File(app.getFilesDir(), "images");
            if (!d.exists()) d.mkdirs();
            return d;
        }

        private static String safe(String key) {
            return key == null ? "" : key.replaceAll("[^A-Za-z0-9_]", "");
        }

        /** 저장해 둔 이미지 전체를 {키: 데이터주소} 로 돌려준다 */
        @JavascriptInterface
        public String allImages() {
            JSONObject out = new JSONObject();
            File[] files = imageDir().listFiles();
            if (files == null) return "{}";
            for (File f : files) {
                try (FileInputStream in = new FileInputStream(f)) {
                    byte[] buf = new byte[(int) f.length()];
                    int off = 0;
                    while (off < buf.length) {
                        int n = in.read(buf, off, buf.length - off);
                        if (n < 0) break;
                        off += n;
                    }
                    out.put(f.getName(), new String(buf, 0, off, StandardCharsets.UTF_8));
                } catch (Exception ignored) { }
            }
            return out.toString();
        }

        /** 이미지 저장. data 가 비어 있으면 삭제. 성공 여부를 돌려준다 */
        @JavascriptInterface
        public boolean putImage(String key, String data) {
            String k = safe(key);
            if (k.isEmpty()) return false;
            File f = new File(imageDir(), k);
            if (data == null || data.isEmpty()) return !f.exists() || f.delete();
            try (FileOutputStream os = new FileOutputStream(f)) {
                os.write(data.getBytes(StandardCharsets.UTF_8));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void clearImages() {
            File[] files = imageDir().listFiles();
            if (files != null) for (File f : files) f.delete();
        }

        @JavascriptInterface
        public void syncAlarms(String json) {
            AlarmScheduler.sync(app, json);
        }

        /** 일정 알림이 울리는 방식(화면 켜기·진동·소리)을 저장한다 */
        @JavascriptInterface
        public void alarmConfig(boolean screen, boolean vibrate, boolean sound) {
            AlarmScheduler.setWay(app, screen, vibrate, sound);
            AlarmScheduler.ensureChannel(app);
        }

        // ---------- 바깥 정보 가져오기 (날씨·백과·뉴스) ----------
        /** 허용한 주소(https)만 대신 받아 와서 window.__biseoHttp(reqId, 성공여부, 내용) 으로 돌려준다 */
        @JavascriptInterface
        public void httpGet(final String reqId, final String url) {
            new Thread(() -> {
                String body = null;
                java.net.HttpURLConnection conn = null;
                try {
                    java.net.URL u = new java.net.URL(url);
                    String host = u.getHost();
                    boolean allowed = "https".equals(u.getProtocol()) && ("api.open-meteo.com".equals(host) || "geocoding-api.open-meteo.com".equals(host) || "ko.wikipedia.org".equals(host) || "news.google.com".equals(host) || "html.duckduckgo.com".equals(host) || "www.bing.com".equals(host)
                            || "www.dhlottery.co.kr".equals(host)
                            || ("raw.githubusercontent.com".equals(host) && u.getPath().startsWith("/chpark924/ai-lotto-generator/")));
                    boolean lottoSite = "www.dhlottery.co.kr".equals(host);
                    boolean searchSite = "html.duckduckgo.com".equals(host) || "www.bing.com".equals(host) || lottoSite;
                    if (allowed) {
                        conn = (java.net.HttpURLConnection) u.openConnection();
                        conn.setConnectTimeout(8000);
                        conn.setReadTimeout(8000);
                        conn.setInstanceFollowRedirects(true);
                        // 검색 사이트는 브라우저가 아니면 결과 대신 빈 화면을 주므로 브라우저 표시를 쓴다
                        conn.setRequestProperty("User-Agent", searchSite ? "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36" : "MyBiseo/0.5 (Android app)");
                        conn.setRequestProperty("Accept-Language", "ko-KR,ko;q=0.9,en;q=0.6");
                        if (lottoSite) {
                            // 동행복권 당첨 번호 조회는 결과 화면에서 부르는 것처럼 보내야 답이 온다
                            conn.setRequestProperty("Referer", "https://www.dhlottery.co.kr/lt645/result");
                            conn.setRequestProperty("Accept", "application/json, text/plain, */*");
                        }
                        final int maxBytes = "raw.githubusercontent.com".equals(host) ? 1500000 : 600000;
                        if (conn.getResponseCode() == 200) {
                            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                            try (java.io.InputStream in = conn.getInputStream()) {
                                byte[] buf = new byte[8192];
                                int n;
                                while ((n = in.read(buf)) > 0 && out.size() < maxBytes) out.write(buf, 0, n);
                            }
                            body = new String(out.toByteArray(), StandardCharsets.UTF_8);
                        }
                    }
                } catch (Exception ignored) {
                } finally {
                    if (conn != null) conn.disconnect();
                }
                activity.callJs("window.__biseoHttp && window.__biseoHttp(" + JSONObject.quote(reqId) + "," + (body != null) + "," + JSONObject.quote(body == null ? "" : body) + ")");
            }).start();
        }

        /** 찾은 글을 폰의 브라우저로 연다 (http·https 만) */
        @JavascriptInterface
        public void openUrl(final String url) {
            if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
            activity.runOnUiThread(() -> {
                try {
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)));
                } catch (Exception ignored) {
                }
            });
        }

        // ---------- 음성 대화 ----------
        @JavascriptInterface
        public boolean voiceAvailable() {
            return activity.voice != null && activity.voice.available();
        }

        @JavascriptInterface
        public void voiceStart() {
            if (activity.voice != null) activity.voice.setListenLang("ko-KR");
            activity.startVoice();
        }

        /** 언어를 정해 듣기 시작한다 (영어 회화 모드: en-US) */
        @JavascriptInterface
        public void voiceStartLang(String lang) {
            if (activity.voice != null) activity.voice.setListenLang(lang);
            activity.startVoice();
        }

        @JavascriptInterface
        public void voiceStop() {
            if (activity.voice != null) activity.voice.stopListening();
        }

        @JavascriptInterface
        public void speak(String text, double pitch, double rate) {
            if (activity.voice != null) activity.voice.speak(text, (float) pitch, (float) rate);
        }

        /** 영어 발음으로 읽는다 (오늘의 영어) */
        @JavascriptInterface
        public void speakEn(String text) {
            if (activity.voice != null) activity.voice.speak(text, 1.0f, 0.9f, java.util.Locale.US);
        }

        @JavascriptInterface
        public void speakStop() {
            if (activity.voice != null) activity.voice.stopSpeaking();
        }

        // ---------- 똑똑한 AI (Gemini API, 사용자가 넣은 무료 키) ----------
        /** body 가 비어 있으면 쓸 수 있는 모델 목록, 있으면 그 모델에게 답을 요청한다. 결과는 window.__biseoGem(reqId, 상태코드, 내용) */
        @JavascriptInterface
        public void gemini(final String reqId, final String model, final String key, final String body) {
            new Thread(() -> {
                int code = 0;
                String out = "";
                java.net.HttpURLConnection conn = null;
                try {
                    boolean list = body == null || body.isEmpty();
                    if (key == null || key.trim().isEmpty() || (!list && (model == null || !model.matches("[A-Za-z0-9._-]{1,80}")))) throw new IllegalArgumentException();
                    java.net.URL u = new java.net.URL("https://generativelanguage.googleapis.com/v1beta/models" + (list ? "?pageSize=200" : "/" + model + ":generateContent"));
                    conn = (java.net.HttpURLConnection) u.openConnection();
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(60000);
                    conn.setRequestProperty("x-goog-api-key", key.trim());
                    if (!list) {
                        conn.setRequestMethod("POST");
                        conn.setDoOutput(true);
                        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                        try (java.io.OutputStream os = conn.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); }
                    }
                    code = conn.getResponseCode();
                    java.io.InputStream in = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
                    if (in != null) {
                        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                        try (java.io.InputStream src = in) {
                            byte[] buf = new byte[8192];
                            int n;
                            while ((n = src.read(buf)) > 0 && bo.size() < 800000) bo.write(buf, 0, n);
                        }
                        out = new String(bo.toByteArray(), StandardCharsets.UTF_8);
                    }
                } catch (Exception e) {
                    code = 0;
                } finally {
                    if (conn != null) conn.disconnect();
                }
                activity.callJs("window.__biseoGem && window.__biseoGem(" + JSONObject.quote(reqId) + "," + code + "," + JSONObject.quote(out) + ")");
            }).start();
        }

        // ---------- 폰 내장 AI ----------
        @JavascriptInterface
        public String aiStatus() {
            return LlmBridge.status();
        }

        /** "nano" = 폰 기본 AI, "file" = 모델 파일, "" = 없음 */
        @JavascriptInterface
        public String aiProvider() {
            return LlmBridge.provider();
        }

        @JavascriptInterface
        public void aiPickModel() {
            activity.pickModelFile();
        }

        @JavascriptInterface
        public void aiRemoveModel() {
            LlmBridge.removeModel(app);
        }

        @JavascriptInterface
        public void aiAsk(String reqId, String system, String prompt) {
            LlmBridge.ask(reqId, system, prompt);
        }

        // ---------- 걸음 수 · 걷기 알림 ----------
        /** {"sensor":..,"perm":..,"on":..,"steps":오늘 걸음,"day":"2026-12-07","nudgeAt":마지막 걷기 알림 시각} */
        @JavascriptInterface
        public String stepStatus() {
            return StepTracker.status(app);
        }

        /** 걸음 수 설정(켜기·목표·걷기 알림·간격·알림 문구)을 저장한다 */
        @JavascriptInterface
        public void stepConfig(String json) {
            StepTracker.setConfig(app, json);
        }

        /** 걸음 센서 권한을 요청한다 */
        @JavascriptInterface
        public void stepRequest() {
            activity.requestStepPermission();
        }

        // ---------- 화면 테마 ----------
        /** 폰이 다크 모드인지 */
        @JavascriptInterface
        public boolean systemDark() {
            return activity.isSystemDark();
        }

        /** 웹 화면이 고른 테마(light · dark · black)를 창 색에 반영하고, 다음 실행 때 바로 쓰도록 저장한다 */
        @JavascriptInterface
        public void setTheme(final String theme) {
            final String t = "dark".equals(theme) || "black".equals(theme) ? theme : "light";
            app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(PREF_THEME, t).apply();
            activity.runOnUiThread(() -> activity.applyTheme(t));
        }

        // ---------- 잠금화면 비서 ----------
        /** {"enabled":true/false,"overlay":true/false,"locked":true/false} */
        @JavascriptInterface
        public String lockStatus() {
            KeyguardManager km = app.getSystemService(KeyguardManager.class);
            try {
                return new JSONObject().put("enabled", LockService.isEnabled(app)).put("overlay", Settings.canDrawOverlays(app)).put("locked", km != null && km.isKeyguardLocked()).toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        /** 켜면 화면 꺼짐을 감지하는 서비스를 시작한다. '다른 앱 위에 표시' 권한이 없으면 그 설정 화면을 연다 */
        @JavascriptInterface
        public void setLockScreen(boolean on) {
            activity.runOnUiThread(() -> {
                try {
                    LockService.setEnabled(app, on);
                    activity.setShowWhenLocked(on);
                    if (on && !Settings.canDrawOverlays(app)) {
                        activity.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + app.getPackageName())));
                    }
                } catch (Exception ignored) { }
            });
        }

        /** 잠금 해제 화면(지문·PIN)을 띄운다 */
        @JavascriptInterface
        public void unlock() {
            activity.runOnUiThread(() -> {
                KeyguardManager km = app.getSystemService(KeyguardManager.class);
                if (km != null) km.requestDismissKeyguard(activity, null);
            });
        }

        /** 이 앱의 알림 설정 화면을 연다 (알림·전체 화면 알림·알람 권한 확인용) */
        @JavascriptInterface
        public void openAlarmSettings() {
            activity.runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + app.getPackageName()));
                    activity.startActivity(i);
                } catch (Exception ignored) { }
            });
        }
    }
}
