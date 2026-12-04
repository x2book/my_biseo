package com.mybiseo.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 예약한 시각이 되면 호출된다. 전체 화면 알림을 띄워 꺼진 화면을 켜고 앱의 등장 알림 화면을 연다. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        AlarmScheduler.ensureChannel(c);
        String id = intent.getStringExtra("id");
        if (id == null) id = "alarm";
        PendingIntent open = AlarmScheduler.openAppIntent(c, id.hashCode());
        Notification n = new Notification.Builder(c, AlarmScheduler.CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_bell)
                .setColor(c.getColor(R.color.accent))
                .setContentTitle(intent.getStringExtra("title"))
                .setContentText(intent.getStringExtra("body"))
                .setStyle(new Notification.BigTextStyle().bigText(intent.getStringExtra("body")))
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(open)
                .setFullScreenIntent(open, true)
                .build();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id.hashCode(), n);
    }
}
