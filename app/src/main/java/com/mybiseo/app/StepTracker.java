package com.mybiseo.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * 걸음 수: 폰의 걸음 센서(재부팅 뒤 누적 걸음)를 읽어 "오늘 걸음"으로 바꿔 저장한다. 실제로 걸은 만큼만 센다.
 * 걷기 알림: 낮 시간에 한동안 거의 움직이지 않았고 오늘 목표를 아직 못 채웠을 때만 알린다.
 */
public final class StepTracker implements SensorEventListener {
    private static final String PREFS = "steps";
    private static final String CHANNEL = "walk_nudge_v1";
    private static final String ACTION = "com.mybiseo.app.WALK_CHECK";
    private static final int NOTIFY_ID = 31;
    private static final int MOVE_STEPS = 30;      // 이만큼 걸으면 "움직였다"고 본다
    private static final int DAY_START_HOUR = 9;   // 걷기 알림을 보내는 시간대 (9시~21시)
    private static final int DAY_END_HOUR = 21;
    private static final long MIN = 60_000L;

    private static StepTracker running;
    private final Context app;

    private StepTracker(Context app) {
        this.app = app;
    }

    // ---------- 상태 ----------
    static boolean hasSensor(Context c) {
        SensorManager sm = c.getSystemService(SensorManager.class);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    static boolean hasPermission(Context c) {
        return c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static boolean isOn(Context c) {
        return prefs(c).getBoolean("on", false);
    }

    private static String dayKey(long t) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(t));
    }

    private static long startOfDay(long t) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(t);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    /** 오늘 걸음 (날짜가 바뀌었는데 아직 센서 값을 못 받았으면 0) */
    private static int todaySteps(Context c, long now) {
        SharedPreferences sp = prefs(c);
        return dayKey(now).equals(sp.getString("day", "")) ? sp.getInt("today", 0) : 0;
    }

    /** {"sensor":..,"perm":..,"on":..,"steps":..,"day":"2026-12-07","nudgeAt":..} */
    static String status(Context c) {
        long now = System.currentTimeMillis();
        try {
            return new JSONObject()
                    .put("sensor", hasSensor(c))
                    .put("perm", hasPermission(c))
                    .put("on", isOn(c))
                    .put("steps", todaySteps(c, now))
                    .put("day", dayKey(now))
                    .put("nudgeAt", prefs(c).getLong("nudgeAt", 0))
                    .toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    /** 웹 화면의 설정을 저장한다: {"on":..,"goal":..,"remind":..,"every":분,"title":"..","body":".. {n} .."} */
    static void setConfig(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            prefs(c).edit()
                    .putBoolean("on", o.optBoolean("on", false))
                    .putInt("goal", Math.max(100, o.optInt("goal", 8000)))
                    .putBoolean("remind", o.optBoolean("remind", true))
                    .putInt("every", Math.max(15, o.optInt("every", 60)))
                    .putString("title", o.optString("title", ""))
                    .putString("body", o.optString("body", ""))
                    .apply();
        } catch (Exception ignored) { }
        if (isOn(c)) start(c); else stop(c);
    }

    // ---------- 센서 ----------
    /** 걸음 센서를 듣기 시작한다. 여러 번 불러도 한 번만 등록된다 */
    static synchronized void start(Context c) {
        Context app = c.getApplicationContext();
        if (!isOn(app) || !hasPermission(app)) return;
        SensorManager sm = app.getSystemService(SensorManager.class);
        Sensor sensor = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null) return;
        if (running == null) {
            StepTracker t = new StepTracker(app);
            if (sm.registerListener(t, sensor, SensorManager.SENSOR_DELAY_NORMAL)) running = t;
        } else {
            sm.flush(running); // 모아 둔 걸음을 바로 받는다
        }
        scheduleCheck(app);
    }

    static synchronized void stop(Context c) {
        Context app = c.getApplicationContext();
        if (running != null) {
            SensorManager sm = app.getSystemService(SensorManager.class);
            if (sm != null) sm.unregisterListener(running);
            running = null;
        }
        AlarmManager am = app.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(checkIntent(app));
        NotificationManager nm = app.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(NOTIFY_ID);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.values == null || e.values.length == 0) return;
        onCount(app, (long) e.values[0], System.currentTimeMillis());
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    /** 센서의 누적 걸음(재부팅하면 0부터)을 오늘 걸음으로 바꿔 저장한다 */
    private static synchronized void onCount(Context c, long count, long now) {
        SharedPreferences sp = prefs(c);
        String day = dayKey(now), savedDay = sp.getString("day", "");
        long last = sp.getLong("last", -1), lastAt = sp.getLong("lastAt", 0);
        int today = sp.getInt("today", 0), mark = sp.getInt("mark", 0);
        long moveAt = sp.getLong("moveAt", now);

        if (!day.equals(savedDay)) {
            // 날짜가 바뀜: 자정 직전까지 값을 받고 있었다면 그 뒤로 늘어난 걸음은 오늘 것으로 본다
            boolean fresh = last >= 0 && count >= last && lastAt >= startOfDay(now) - 90 * MIN;
            today = fresh ? (int) Math.min(count - last, 200_000L) : 0;
            mark = 0;
            moveAt = now;
        } else if (last < 0 || count < last) {
            if (last >= 0) today += (int) Math.min(count, 200_000L); // 재부팅으로 센서가 0부터 다시 셈
        } else {
            today += (int) Math.min(count - last, 200_000L);
        }
        if (today - mark >= MOVE_STEPS) {
            mark = today;
            moveAt = now;
        }
        sp.edit().putString("day", day).putLong("last", count).putLong("lastAt", now)
                .putInt("today", today).putInt("mark", mark).putLong("moveAt", moveAt).apply();
    }

    // ---------- 걷기 알림 ----------
    private static PendingIntent checkIntent(Context c) {
        Intent i = new Intent(c, WalkReceiver.class).setAction(ACTION);
        return PendingIntent.getBroadcast(c, NOTIFY_ID, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** 다음 확인 시각을 예약한다: 낮에는 15분마다, 밤에는 1시간마다, 그리고 자정 직전에 한 번 */
    static void scheduleCheck(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        if (!isOn(c)) {
            am.cancel(checkIntent(c));
            return;
        }
        long now = System.currentTimeMillis();
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        long next = now + (hour >= DAY_START_HOUR - 1 && hour < DAY_END_HOUR ? 15 : 60) * MIN;
        long beforeMidnight = startOfDay(now) + 24 * 60 * MIN - 2 * MIN;
        if (now < beforeMidnight - MIN && next > beforeMidnight) next = beforeMidnight;
        try {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, checkIntent(c));
        } catch (Exception ignored) { }
    }

    /** 한동안 거의 안 움직였고 목표를 아직 못 채웠으면 걷자고 알린다. 목표를 채운 날은 알리지 않는다 */
    static synchronized void maybeNudge(Context c) {
        SharedPreferences sp = prefs(c);
        if (!sp.getBoolean("on", false) || !sp.getBoolean("remind", true) || !hasPermission(c) || !hasSensor(c)) return;
        long now = System.currentTimeMillis();
        int goal = sp.getInt("goal", 8000), steps = todaySteps(c, now);
        if (steps >= goal) return;
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        if (hour < DAY_START_HOUR || hour >= DAY_END_HOUR) return;
        long every = sp.getInt("every", 60) * MIN;
        long windowStart = startOfDay(now) + DAY_START_HOUR * 60 * MIN;
        long moveAt = dayKey(now).equals(sp.getString("day", "")) ? sp.getLong("moveAt", windowStart) : windowStart;
        if (now - Math.max(moveAt, windowStart) < every) return;
        if (now - sp.getLong("nudgeAt", 0) < every) return;
        sp.edit().putLong("nudgeAt", now).apply();
        if (MainActivity.visible) return; // 앱 화면이 보이는 중이면 비서가 화면에서 직접 말한다

        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.channel_walk), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(c.getString(R.string.channel_walk_desc));
            nm.createNotificationChannel(ch);
        }
        String title = sp.getString("title", ""), body = sp.getString("body", "");
        if (title.isEmpty()) title = c.getString(R.string.walk_title);
        if (body.isEmpty()) body = c.getString(R.string.walk_body);
        body = body.replace("{n}", String.format(Locale.KOREA, "%,d", goal - steps));
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_bell)
                .setColor(c.getColor(R.color.accent))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(AlarmScheduler.openAppIntent(c, NOTIFY_ID, false))
                .build();
        try {
            nm.notify(NOTIFY_ID, n);
        } catch (Exception ignored) { }
    }
}
