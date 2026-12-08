package com.mybiseo.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.ArrayList;
import java.util.Locale;

/** 음성 대화: 폰의 음성 인식(말 → 글)과 음성 합성(글 → 말)을 쓴다. 모든 호출은 화면(UI) 스레드에서 실행한다. */
final class VoiceBridge {
    interface Listener {
        /** kind: ready | partial | final | error | end */
        void onVoice(String kind, String text);
        /** state: start | done */
        void onSpeak(String state);
    }

    private final Activity activity;
    private final Listener listener;
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String pendingText;
    private float pendingPitch = 1f, pendingRate = 1f;
    private Locale pendingLang = Locale.KOREAN;
    private String listenLang = "ko-KR";

    /** 음성 인식 언어를 정한다 (영어 회화 모드는 en-US) */
    void setListenLang(String lang) {
        listenLang = "en-US".equals(lang) ? "en-US" : "ko-KR";
    }

    VoiceBridge(Activity activity, Listener listener) {
        this.activity = activity;
        this.listener = listener;
    }

    boolean available() {
        try { return SpeechRecognizer.isRecognitionAvailable(activity); } catch (Exception e) { return false; }
    }

    /** 듣기 시작. 마이크 권한은 부르는 쪽에서 미리 확인한다 */
    void startListening() {
        activity.runOnUiThread(() -> {
            try {
                stopSpeakingNow();
                if (recognizer != null) { recognizer.destroy(); recognizer = null; }
                recognizer = SpeechRecognizer.createSpeechRecognizer(activity);
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) { listener.onVoice("ready", ""); }
                    @Override public void onBeginningOfSpeech() { }
                    @Override public void onRmsChanged(float rmsdB) { }
                    @Override public void onBufferReceived(byte[] buffer) { }
                    @Override public void onEndOfSpeech() { listener.onVoice("end", ""); }
                    @Override public void onError(int error) {
                        String why = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "nomatch"
                                : error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "permission"
                                : error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network" : "error" + error;
                        listener.onVoice("error", why);
                    }
                    @Override public void onResults(Bundle results) { listener.onVoice("final", first(results)); }
                    @Override public void onPartialResults(Bundle partial) { String t = first(partial); if (!t.isEmpty()) listener.onVoice("partial", t); }
                    @Override public void onEvent(int eventType, Bundle params) { }
                });
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, listenLang);
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, activity.getPackageName());
                recognizer.startListening(i);
            } catch (Exception e) {
                listener.onVoice("error", "unavailable");
            }
        });
    }

    void stopListening() {
        activity.runOnUiThread(() -> {
            try { if (recognizer != null) recognizer.stopListening(); } catch (Exception ignored) { }
        });
    }

    private static String first(Bundle b) {
        if (b == null) return "";
        ArrayList<String> list = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return list == null || list.isEmpty() || list.get(0) == null ? "" : list.get(0);
    }

    /** 글을 소리 내어 읽는다. pitch·rate 는 1.0 이 보통 */
    void speak(final String text, final float pitch, final float rate) {
        speak(text, pitch, rate, Locale.KOREAN);
    }

    /** 언어를 정해서 읽는다 (영어 단어·예문 발음 듣기에 사용) */
    void speak(final String text, final float pitch, final float rate, final Locale lang) {
        activity.runOnUiThread(() -> {
            if (text == null || text.trim().isEmpty()) { listener.onSpeak("done"); return; }
            pendingText = text;
            pendingPitch = pitch;
            pendingRate = rate;
            pendingLang = lang;
            if (tts == null) {
                try {
                    tts = new TextToSpeech(activity.getApplicationContext(), status -> activity.runOnUiThread(() -> {
                        ttsReady = status == TextToSpeech.SUCCESS;
                        if (!ttsReady) { listener.onSpeak("done"); return; }
                        try { tts.setLanguage(Locale.KOREAN); } catch (Exception ignored) { }
                        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override public void onStart(String id) { listener.onSpeak("start"); }
                            @Override public void onDone(String id) { listener.onSpeak("done"); }
                            @Override public void onError(String id) { listener.onSpeak("done"); }
                        });
                        speakPending();
                    }));
                } catch (Exception e) {
                    listener.onSpeak("done");
                }
            } else if (ttsReady) {
                speakPending();
            }
        });
    }

    private void speakPending() {
        if (pendingText == null || tts == null) return;
        try {
            try { tts.setLanguage(pendingLang); } catch (Exception ignored) { }
            tts.setPitch(Math.max(0.5f, Math.min(2f, pendingPitch)));
            tts.setSpeechRate(Math.max(0.5f, Math.min(2f, pendingRate)));
            tts.speak(pendingText, TextToSpeech.QUEUE_FLUSH, null, "biseo" + System.currentTimeMillis());
        } catch (Exception e) {
            listener.onSpeak("done");
        }
        pendingText = null;
    }

    private void stopSpeakingNow() {
        pendingText = null;
        try { if (tts != null) tts.stop(); } catch (Exception ignored) { }
    }

    void stopSpeaking() {
        activity.runOnUiThread(this::stopSpeakingNow);
    }

    void release() {
        try { if (recognizer != null) recognizer.destroy(); } catch (Exception ignored) { }
        try { if (tts != null) { tts.stop(); tts.shutdown(); } } catch (Exception ignored) { }
        recognizer = null;
        tts = null;
        ttsReady = false;
    }
}
