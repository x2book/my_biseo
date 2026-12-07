package com.mybiseo.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;

/** 주기적으로 깨어나 걸음 센서 값을 받아 두고, 걷기 알림을 보낼 때인지 확인한 뒤 다음 확인을 예약한다. */
public class WalkReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        final Context app = context.getApplicationContext();
        final PendingResult pending = goAsync();
        StepTracker.start(app); // 센서를 등록(또는 모아 둔 값 요청)하고 다음 확인을 예약
        // 센서 값이 도착할 시간을 잠깐 준 뒤 판단한다
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                StepTracker.maybeNudge(app);
                StepTracker.scheduleCheck(app);
            } finally {
                pending.finish();
            }
        }, 3000);
    }
}
