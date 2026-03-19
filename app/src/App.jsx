import React, { useRef, useState, useEffect } from 'react'
import * as faceapi from 'face-api.js'

// SPA que usa la cámara y el micrófono simultáneamente.
// - Módulo de emociones: face-api.js para detección y expresiones.
// - Módulo de voz: Web Speech API para transcripción en tiempo real.
// Comentarios en español explican cada sección.

export default function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const recognitionRef = useRef(null)
  const detectionInterval = useRef(null)
  const streamRef = useRef(null)

  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)
  const [transcript, setTranscript] = useState('')
  const [emotionsLog, setEmotionsLog] = useState([])

  // Cargar modelos de face-api.js desde /models (coloca los archivos en public/models)
  useEffect(() => {
    let mounted = true
    async function loadModels() {
      try {
        const base = '/models'
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(base),
          faceapi.nets.faceExpressionNet.loadFromUri(base),
        ])
        if (mounted) console.log('Modelos de face-api cargados')
      } catch (err) {
        console.error('Error cargando modelos:', err)
        setError('No se pudieron cargar los modelos de face-api.js. Colócalos en /public/models')
      }
    }
    loadModels()
    return () => { mounted = false }
  }, [])

  // Iniciar permisos y flujos (video + audio + reconocimiento de voz)
  const start = async () => {
    setError(null)
    setTranscript('')
    setEmotionsLog([])

    try {
      // Pedir permisos de cámara y micrófono
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      // Iniciar reconocimiento de voz (Web Speech API)
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!SpeechRecognition) {
        setError('Web Speech API no está disponible en este navegador.')
      } else {
        const recog = new SpeechRecognition()
        recog.continuous = true
        recog.interimResults = true
        recog.lang = 'es-ES'

        recog.onresult = (ev) => {
          let interim = ''
          let final = ''
          for (let i = ev.resultIndex; i < ev.results.length; ++i) {
            const r = ev.results[i]
            if (r.isFinal) final += r[0].transcript + ' '
            else interim += r[0].transcript
          }
          setTranscript((prev) => (prev ? prev + final : final) + (interim ? '\n' + interim : ''))
        }

        recog.onerror = (e) => {
          console.error('Speech recognition error', e)
          setError('Error en reconocimiento de voz: ' + e.error)
        }

        recog.start()
        recognitionRef.current = recog
      }

      // Iniciar detección de emociones a ~10 FPS
      detectionInterval.current = startEmotionLoop(100)

      setRunning(true)
    } catch (err) {
      console.error('Error al iniciar medios:', err)
      setError('Permiso de cámara/micrófono denegado o error al acceder al hardware.')
      stop() // asegurar limpieza parcial
    }
  }

  // Loop de detección: usa setInterval a intervalo cercano a 100ms (~10 FPS)
  const startEmotionLoop = (msInterval = 100) => {
    const id = setInterval(async () => {
      try {
        const video = videoRef.current
        const canvas = canvasRef.current
        if (!video || video.paused || video.ended) return

        // Ajustar canvas al tamaño del video
        if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }

        // Opciones ligeras para rendimiento
        const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 160, scoreThreshold: 0.5 })
        const detection = await faceapi.detectSingleFace(video, options).withFaceExpressions()

        const ctx = canvas ? canvas.getContext('2d') : null
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
        }

        if (detection && detection.expressions) {
          // Determinar la emoción dominante
          const expressions = detection.expressions
          let dominant = 'neutral'
          let max = 0
          Object.entries(expressions).forEach(([k, v]) => {
            if (v > max) { max = v; dominant = k }
          })

          // Registrar la emoción con timestamp
          setEmotionsLog((prev) => [...prev, { t: Date.now(), emotion: dominant, score: max }])

          // Dibujar etiqueta sobre el video
          if (ctx) {
            ctx.font = '18px sans-serif'
            ctx.fillStyle = 'rgba(0,0,0,0.6)'
            const text = dominant + ' (' + (max * 100).toFixed(0) + '%)'
            const padding = 8
            const metrics = ctx.measureText(text)
            const w = metrics.width + padding * 2
            const h = 28
            // dibujar caja en esquina superior izquierda
            ctx.fillRect(10, 10, w, h)
            ctx.fillStyle = '#fff'
            ctx.fillText(text, 10 + padding, 10 + 20)
          }
        }
      } catch (err) {
        console.error('Error en loop de detección:', err)
      }
    }, msInterval)
    return id
  }

  // Detener flujos y descargar log JSON
  const stop = () => {
    setRunning(false)

    // Parar reconocimiento
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch (e) { /* ignore */ }
      recognitionRef.current = null
    }

    // Parar detección
    if (detectionInterval.current) {
      clearInterval(detectionInterval.current)
      detectionInterval.current = null
    }

    // Parar tracks de media
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    // Generar JSON con resumen
    const summary = {
      startedAt: Date.now(),
      stoppedAt: Date.now(),
      emotions: emotionsLog,
      transcript: transcript,
    }

    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'session-summary.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  // Limpiar al desmontar
  useEffect(() => {
    return () => {
      if (detectionInterval.current) clearInterval(detectionInterval.current)
      if (recognitionRef.current) try { recognitionRef.current.stop() } catch (e) {}
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="app">
      <div className="max-w-6xl w-full grid grid-cols-12 gap-4">
        <div className="col-span-8 panel-bg p-4 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Video (Emociones)</h2>
            <div className="flex gap-2">
              <button onClick={start} disabled={running} className="px-3 py-1 bg-green-600 rounded text-sm">Iniciar Sesión</button>
              <button onClick={stop} disabled={!running} className="px-3 py-1 bg-red-600 rounded text-sm">Detener</button>
            </div>
          </div>

          <div className="relative">
            <video ref={videoRef} className="w-full rounded" playsInline muted />
            <canvas ref={canvasRef} className="absolute left-0 top-0 w-full h-full pointer-events-none" />
          </div>

          <p className="mt-3 muted text-sm">La detección se ejecuta a ~10 FPS para mejorar el rendimiento.</p>
          {error && <p className="mt-2 text-red-400">{error}</p>}
        </div>

        <div className="col-span-4 panel-bg p-4 rounded-lg flex flex-col">
          <h2 className="text-lg font-semibold">Transcripción (voz)</h2>
          <div className="mt-2 flex-1 overflow-auto bg-black/20 p-2 rounded">
            <pre className="whitespace-pre-wrap text-sm">{transcript || <span className="muted">(Aquí aparecerá la transcripción en tiempo real)</span>}</pre>
          </div>

          <div className="mt-3 text-sm muted">
            <p>Cuando presiones "Detener" se descargará un log JSON con el resumen.</p>
            <p className="mt-2">Nota: Coloca los modelos de face-api.js en <strong>/public/models</strong> (tiny_face_detector & face_expression_model).</p>
          </div>
        </div>
      </div>
    </div>
  )
}
