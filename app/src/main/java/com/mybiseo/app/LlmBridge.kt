package com.mybiseo.app

import android.content.Context
import android.net.Uri
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.ai.edge.litertlm.SamplerConfig
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** 폰 안에서 돌아가는 AI(LiteRT-LM). 사용자가 고른 .litertlm 모델 파일을 앱 저장공간에 복사해 두고 쓴다. */
object LlmBridge {
    interface Listener {
        fun onStatus(status: String)
        fun onPart(reqId: String, text: String)
        fun onDone(reqId: String, ok: Boolean, text: String)
    }

    private val worker = Executors.newSingleThreadExecutor()
    @Volatile private var engine: Engine? = null
    @Volatile private var state = "none" // none | copying:NN | loading | ready | error:메시지
    @Volatile @JvmStatic var listener: Listener? = null

    private fun modelFile(c: Context) = File(c.filesDir, "model.litertlm")

    private fun setState(s: String) {
        state = s
        listener?.onStatus(s)
    }

    @JvmStatic
    fun status(): String = state

    /** 모델 파일이 있으면 미리 불러 둔다 */
    @JvmStatic
    fun warmUp(c: Context) {
        val app = c.applicationContext
        if (engine != null || !modelFile(app).exists() || state == "loading" || state.startsWith("copying")) return
        setState("loading")
        worker.execute { load(app) }
    }

    private fun load(c: Context) {
        val path = modelFile(c).absolutePath
        var last: Throwable? = null
        for (useGpu in listOf(true, false)) { // GPU 로 먼저 시도하고 안 되면 CPU 로
            try {
                val backend: Backend = if (useGpu) Backend.GPU() else Backend.CPU()
                val e = Engine(EngineConfig(modelPath = path, backend = backend, cacheDir = c.cacheDir.absolutePath))
                e.initialize()
                engine = e
                setState("ready")
                return
            } catch (t: Throwable) {
                last = t
            }
        }
        setState("error:" + (last?.message ?: "모델을 불러오지 못했어요"))
    }

    /** 사용자가 고른 모델 파일을 앱 저장공간으로 복사한 뒤 불러온다 */
    @JvmStatic
    fun importModel(c: Context, uri: Uri) {
        val app = c.applicationContext
        setState("copying:0")
        worker.execute {
            val tmp = File(app.filesDir, "model.tmp")
            try {
                val total = try { app.contentResolver.openAssetFileDescriptor(uri, "r")?.use { it.length } ?: -1L } catch (t: Throwable) { -1L }
                app.contentResolver.openInputStream(uri).use { input ->
                    if (input == null) throw IllegalStateException("파일을 열 수 없어요")
                    FileOutputStream(tmp).use { out ->
                        val buf = ByteArray(1 shl 20)
                        var done = 0L
                        var lastPct = -1
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            done += n
                            if (total > 0) {
                                val pct = (done * 100 / total).toInt()
                                if (pct != lastPct) { lastPct = pct; setState("copying:$pct") }
                            }
                        }
                    }
                }
                try { engine?.close() } catch (t: Throwable) { }
                engine = null
                val dst = modelFile(app)
                if (dst.exists()) dst.delete()
                if (!tmp.renameTo(dst)) throw IllegalStateException("모델 파일을 저장하지 못했어요")
                setState("loading")
                load(app)
            } catch (t: Throwable) {
                tmp.delete()
                setState("error:" + (t.message ?: "모델 파일을 가져오지 못했어요"))
            }
        }
    }

    @JvmStatic
    fun removeModel(c: Context) {
        val app = c.applicationContext
        worker.execute {
            try { engine?.close() } catch (t: Throwable) { }
            engine = null
            modelFile(app).delete()
            setState("none")
        }
    }

    /** 한 번 묻고 답 받기. 답은 조각(onPart)으로 오다가 onDone 으로 끝난다 */
    @JvmStatic
    fun ask(reqId: String, system: String, prompt: String) {
        worker.execute {
            val e = engine
            if (e == null) {
                listener?.onDone(reqId, false, "AI 모델이 아직 준비되지 않았어요")
                return@execute
            }
            try {
                val config = ConversationConfig(
                    systemInstruction = Contents.of(system),
                    samplerConfig = SamplerConfig(topK = 40, topP = 0.95, temperature = 0.8),
                )
                val conversation = e.createConversation(config)
                val sb = StringBuilder()
                val latch = CountDownLatch(1)
                var failure: Throwable? = null
                conversation.sendMessageAsync(prompt, object : MessageCallback {
                    override fun onMessage(message: Message) {
                        sb.append(message.toString())
                        listener?.onPart(reqId, sb.toString())
                    }
                    override fun onDone() { latch.countDown() }
                    override fun onError(throwable: Throwable) { failure = throwable; latch.countDown() }
                })
                val finished = latch.await(180, TimeUnit.SECONDS)
                try { conversation.close() } catch (t: Throwable) { }
                val f = failure
                when {
                    f != null -> listener?.onDone(reqId, false, f.message ?: "답을 만들다 오류가 났어요")
                    !finished -> listener?.onDone(reqId, sb.isNotEmpty(), if (sb.isNotEmpty()) sb.toString() else "답이 너무 오래 걸려서 멈췄어요")
                    else -> listener?.onDone(reqId, true, sb.toString())
                }
            } catch (t: Throwable) {
                listener?.onDone(reqId, false, t.message ?: "답을 만들다 오류가 났어요")
            }
        }
    }
}
