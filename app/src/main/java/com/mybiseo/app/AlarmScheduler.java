package com.mybiseo.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** 웹 화면이 넘겨준 알림 목록을 폰 알람으로 예약한다. 목록은 저장해 두었다가 재부팅 후 다시 예약한다. */
public final class AlarmScheduler {
    static final String CHANNEL = "schedule_alarm_v1";
    static final String ACTION = "com.mybiseo.app.ALARM";
    private static final String PREFS = "alarms";
    private static final String KEY = "list";

    private AlarmScheduler() {}

    // ---------- 알림 방식 (화면 켜기 · 진동 · 소리) ----------
    private static final String WAY_PREFS = "alarm_way";

    static void setWay(Context c, boolean screen, boolean vibrate, boolean sound) {
        c.getSharedPreferences(WAY_PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean("screen", screen).putBoolean("vibrate", vibrate).putBoolean("sound", sound).apply();
    }

    static boolean wayScreen(Context c) { return c.getSharedPreferences(WAY_PREFS, Context.MODE_PRIVATE).getBoolean("screen", true); }
    static boolean wayVibrate(Context c) { return c.getSharedPreferences(WAY_PREFS, Context.MODE_PRIVATE).getBoolean("vibrate", true); }
    static boolean waySound(Context c) { return c.getSharedPreferences(WAY_PREFS, Context.MODE_PRIVATE).getBoolean("sound", true); }

    /**
     * 알림 채널의 소리·진동은 만든 뒤에는 앱이 바꿀 수 없어서, 소리/진동 조합마다 채널을 따로 둔다.
     * 지금 설정에 맞는 채널 id 를 돌려준다. (예전 채널 schedule_alarm_v1 은 지운다)
     */
    static String ensureChannel(Context c) {
        boolean vib = wayVibrate(c), snd = waySound(c);
        String id = "schedule_alarm_v2_" + (snd ? "s" : "n") + (vib ? "v" : "n");
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return id;
        try {
            if (nm.getNotificationChannel(CHANNEL) != null) nm.deleteNotificationChannel(CHANNEL);
        } catch (Exception ignored) { }
        if (nm.getNotificationChannel(id) != null) return id;
        String label = c.getString(R.string.channel_alarm) + " (" + (snd ? "소리" : "소리 없음") + " · " + (vib ? "진동" : "진동 없음") + ")";
        NotificationChannel ch = new NotificationChannel(id, label, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(c.getString(R.string.channel_alarm_desc));
        ch.enableVibration(vib);
        if (vib) ch.setVibrationPattern(new long[]{0, 400, 200, 400});
        if (!snd) ch.setSound(null, null);
        ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        return id;
    }

    private static PendingIntent alarmIntent(Context c, String id, String title, String body) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION).setData(Uri.parse("mybiseo://alarm/" + id));
        i.putExtra("id", id).putExtra("title", title).putExtra("body", body);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent openAppIntent(Context c, int requestCode) {
        return openAppIntent(c, requestCode, true);
    }

    static PendingIntent openAppIntent(Context c, int requestCode, boolean alarm) {
        Intent open = new Intent(c, MainActivity.class).putExtra("alarm", alarm);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, requestCode, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** 이전에 예약한 알람을 모두 취소하고 새 목록으로 다시 예약 */
    static synchronized void sync(Context c, String json) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        try {
            JSONArray old = new JSONArray(sp.getString(KEY, "[]"));
            for (int k = 0; k < old.length(); k++) {
                PendingIntent pi = alarmIntent(c, old.getJSONObject(k).optString("id"), "", "");
                am.cancel(pi);
            }
        } catch (Exception ignored) { }
        sp.edit().putString(KEY, json == null ? "[]" : json).apply();
        schedule(c, am, json);
    }

    static void rescheduleSaved(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        schedule(c, am, c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]"));
    }

    private static void schedule(Context c, AlarmManager am, String json) {
        try {
            JSONArray list = new JSONArray(json == null ? "[]" : json);
            long now = System.currentTimeMillis();
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            for (int k = 0; k < list.length(); k++) {
                JSONObject o = list.getJSONObject(k);
                String id = o.optString("id");
                long at = o.optLong("at");
                if (id.isEmpty() || at <= now) continue;
                PendingIntent pi = alarmIntent(c, id, o.optString("title"), o.optString("body"));
                if (exact) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openAppIntent(c, 0)), pi);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
        } catch (Exception ignored) { }
    }
}
