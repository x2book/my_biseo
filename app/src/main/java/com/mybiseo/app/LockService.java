package com.mybiseo.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/**
 * 잠금화면 비서: 화면이 꺼질 때 비서 화면을 맨 앞으로 올려 두어, 다시 켜면 잠금화면 위에 비서가 보이게 한다.
 * 화면 꺼짐 신호는 앱이 살아 있어야 받을 수 있어서 상시 알림이 있는 서비스로 돈다.
 */
public class LockService extends Service {
    static final String PREFS = "lock";
    static final String KEY = "enabled";
    private static final String CHANNEL = "lock_screen_v1";
    private BroadcastReceiver screenReceiver;

    static boolean isEnabled(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY, false);
    }

    static void setEnabled(Context c, boolean on) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY, on).apply();
        Intent i = new Intent(c, LockService.class);
        if (on) c.startForegroundService(i); else c.stopService(i);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.channel_lock), NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Notification n = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_bell)
                .setContentTitle(getString(R.string.lock_running))
                .setContentIntent(AlarmScheduler.openAppIntent(this, 7, false))
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(21, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(21, n);

        screenReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent intent) {
                if (!isEnabled(c)) return;
                try {
                    Intent open = new Intent(c, MainActivity.class).putExtra("lock", true);
                    open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
                    c.startActivity(open);
                } catch (Exception ignored) { }
            }
        };
        registerReceiver(screenReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        StepTracker.start(this); // 서비스가 도는 동안에는 걸음도 끊기지 않고 센다
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (screenReceiver != null) {
            try { unregisterReceiver(screenReceiver); } catch (Exception ignored) { }
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
