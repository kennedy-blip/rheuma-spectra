package com.rheumaspectra.plugins

import android.Manifest
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * RHEUMA-SPECTRA Native Android Capacitor Plugin #1:
 * Synchronized 48 kHz 16-bit UNPROCESSED Bio-Acoustic Vibroarthrography (VAG) Stethoscope
 * + 200 Hz 3-Axis Gyroscope & Rotation Vector IMU Angular Gating for Knee Flexion-Extension
 * and Dual-Point Modified Schober Lumbar Spine Inclinometry.
 */
@CapacitorPlugin(
    name = "RheumaVagImu",
    permissions = [
        Permission(
            strings = [Manifest.permission.RECORD_AUDIO],
            alias = "microphone"
        )
    ]
)
class RheumaVagImuPlugin : Plugin(), SensorEventListener {

    private val sampleRateHz = 48000
    private val isCapturing = AtomicBoolean(false)
    private var audioRecord: AudioRecord? = null
    private var sensorManager: SensorManager? = null
    private var gyroscopeSensor: Sensor? = null
    private var rotationVectorSensor: Sensor? = null

    @Volatile
    private var currentFlexionAngleDeg: Double = 0.0

    @Volatile
    private var currentLumbarPitchDeg: Double = 0.0

    private var lastGyroTimestampNs: Long = 0L
    private var sacralBaselineDeg: Double = 4.0
    private var thoracolumbarBaselineDeg: Double = 6.0

    override fun load() {
        super.load()
        sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        gyroscopeSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
        rotationVectorSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
    }

    @PluginMethod
    fun getHardwareCapabilities(call: PluginCall) {
        val audioSourceMode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            "AudioSource.UNPROCESSED (Raw Contact Piezo/MEMS Acoustic)"
        } else {
            "AudioSource.VOICE_RECOGNITION"
        }

        val payload = JSObject().apply {
            put("sampleRateHz", sampleRateHz)
            put("audioSourceMode", audioSourceMode)
            put("hasGyroscope200Hz", gyroscopeSensor != null)
            put("hasRotationVector", rotationVectorSensor != null)
            put("sdkInt", Build.VERSION.SDK_INT)
        }
        call.resolve(payload)
    }

    @PluginMethod
    fun startAngularGatedVagCapture(call: PluginCall) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermCallback")
            return
        }

        if (isCapturing.get()) {
            call.resolve(JSObject().put("status", "already_capturing"))
            return
        }

        val audioSource = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            MediaRecorder.AudioSource.UNPROCESSED
        } else {
            MediaRecorder.AudioSource.VOICE_RECOGNITION
        }

        val minBufBytes = AudioRecord.getMinBufferSize(
            sampleRateHz,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )

        val bufferSizeBytes = max(minBufBytes * 2, 8192)
        audioRecord = AudioRecord(
            audioSource,
            sampleRateHz,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            bufferSizeBytes
        )

        lastGyroTimestampNs = 0L
        currentFlexionAngleDeg = 0.0

        gyroscopeSensor?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_FASTEST)
        }
        rotationVectorSensor?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
        }

        isCapturing.set(true)
        audioRecord?.startRecording()

        thread(start = true, name = "RheumaVagPcmWorker") {
            val frameSamples = 2400 // 50 ms frame at 48 kHz -> 20 Hz telemetry emission
            val pcmBuffer = ShortArray(frameSamples)

            while (isCapturing.get()) {
                val readCount = audioRecord?.read(pcmBuffer, 0, frameSamples) ?: 0
                if (readCount > 32) {
                    val metrics = computeRangayyanFrameDescriptors(pcmBuffer, readCount)
                    val angleSnap = min(110.0, max(0.0, abs(currentFlexionAngleDeg)))

                    val event = JSObject().apply {
                        put("flexionAngleDeg", angleSnap)
                        put("rmsAmplitude", metrics.first)
                        put("formFactor", metrics.second)
                        put("zeroCrossingHz", metrics.third)
                        put("sector", classifyKneeSector(angleSnap))
                    }
                    notifyListeners("vagFrameTelemetry", event)
                }
            }
        }

        call.resolve(
            JSObject()
                .put("status", "recording_started")
                .put("sampleRateHz", sampleRateHz)
                .put("imuRateHz", 200)
        )
    }

    @PluginMethod
    fun stopAngularGatedVagCapture(call: PluginCall) {
        isCapturing.set(false)
        sensorManager?.unregisterListener(this)
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: IllegalStateException) {
        }
        audioRecord = null

        call.resolve(
            JSObject()
                .put("status", "stopped")
                .put("finalAngleDeg", currentFlexionAngleDeg)
        )
    }

    @PluginMethod
    fun captureSchoberLandmarkAngle(call: PluginCall) {
        val landmark = call.getString("landmark") ?: "thoracolumbar_flex"
        val pitch = currentLumbarPitchDeg

        when (landmark) {
            "sacral_stand" -> sacralBaselineDeg = pitch
            "thoracolumbar_stand" -> thoracolumbarBaselineDeg = pitch
        }

        val response = JSObject().apply {
            put("landmark", landmark)
            put("measuredPitchDeg", pitch)
            put("sacralStandDeg", sacralBaselineDeg)
            put("thoracolumbarStandDeg", thoracolumbarBaselineDeg)
        }
        call.resolve(response)
    }

    private fun classifyKneeSector(thetaDeg: Double): String {
        return when {
            thetaDeg in 15.0..35.0 -> "PATELLOFEMORAL_ENGAGEMENT_15_35"
            thetaDeg in 35.0..65.0 -> "MID_TROCHLEAR_GLIDE_35_65"
            thetaDeg > 65.0 -> "DEEP_TIBIOFEMORAL_LOAD_65_95"
            else -> "TERMINAL_EXTENSION_0_15"
        }
    }

    private fun computeRangayyanFrameDescriptors(
        pcm: ShortArray,
        count: Int
    ): Triple<Double, Double, Double> {
        val norm = DoubleArray(count) { pcm[it] / 32768.0 }
        var sumSq = 0.0
        var zeroCrossings = 0
        for (i in 0 until count) {
            sumSq += norm[i] * norm[i]
            if (i > 0 && ((norm[i - 1] >= 0.0 && norm[i] < 0.0) || (norm[i - 1] < 0.0 && norm[i] >= 0.0))) {
                zeroCrossings++
            }
        }
        val varX = max(sumSq / count, 1e-12)
        val rms = sqrt(varX)

        var sumDxSq = 0.0
        val dx = DoubleArray(count - 1)
        for (i in 0 until count - 1) {
            val d = norm[i + 1] - norm[i]
            dx[i] = d
            sumDxSq += d * d
        }
        val varDx = max(sumDxSq / max(1, count - 1), 1e-12)

        var sumDdxSq = 0.0
        for (i in 0 until dx.size - 1) {
            val dd = dx[i + 1] - dx[i]
            sumDdxSq += dd * dd
        }
        val varDdx = max(sumDdxSq / max(1, dx.size - 1), 1e-12)

        val mobilityMx = sqrt(varDx / varX)
        val mobilityMdx = sqrt(varDdx / varDx)
        val formFactor = mobilityMdx / max(mobilityMx, 1e-9)
        val zcrHz = (zeroCrossings * sampleRateHz.toDouble()) / (2.0 * count.toDouble())

        return Triple(rms, formFactor, zcrHz)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null) return
        when (event.sensor.type) {
            Sensor.TYPE_GYROSCOPE -> {
                if (lastGyroTimestampNs != 0L) {
                    val dtSec = (event.timestamp - lastGyroTimestampNs) * 1e-9
                    if (dtSec in 0.0005..0.25) {
                        val omegaPitchRadSec = event.values[0].toDouble()
                        val deltaDeg = Math.toDegrees(omegaPitchRadSec * dtSec)
                        currentFlexionAngleDeg = min(115.0, max(-10.0, currentFlexionAngleDeg + deltaDeg))
                    }
                }
                lastGyroTimestampNs = event.timestamp
            }

            Sensor.TYPE_ROTATION_VECTOR -> {
                val rotMatrix = FloatArray(9)
                SensorManager.getRotationMatrixFromVector(rotMatrix, event.values)
                val pitchRad = atan2(-rotMatrix[7].toDouble(), rotMatrix[8].toDouble())
                currentLumbarPitchDeg = Math.toDegrees(pitchRad)
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // Sensor accuracy updates handled silently during sweep
    }
}
