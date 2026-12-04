package com.mybiseo.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 폰을 다시 켜거나 앱을 업데이트하면 예약 알람이 지워지므로 저장해 둔 목록으로 다시 예약한다. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        AlarmScheduler.rescheduleSaved(c);
        if (LockService.isEnabled(c)) {
            try { c.startForegroundService(new Intent(c, LockService.class)); } catch (Exception ignored) { }
        }
    }
}
