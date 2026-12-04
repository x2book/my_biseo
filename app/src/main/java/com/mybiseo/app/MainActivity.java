package com.mybiseo.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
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
    private static final String HOME = "file:///android_asset/www/index.html";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        AlarmScheduler.ensureChannel(this);
        web = new WebView(this);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(getColor(R.color.page_bg));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "NativeBridge");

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

    /** 알람으로 열렸을 때만 잠금화면 위에 표시하고 화면을 켠다 */
    private void applyAlarmWindow(Intent intent) {
        boolean alarm = intent != null && intent.getBooleanExtra("alarm", false);
        setShowWhenLocked(alarm);
        setTurnScreenOn(alarm);
        if (alarm) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.cancelAll();
            if (intent != null) intent.removeExtra("alarm");
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        setShowWhenLocked(false);
        setTurnScreenOn(false);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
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
        private final Activity activity;

        Bridge(Activity a) {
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
