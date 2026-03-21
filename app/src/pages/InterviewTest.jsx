import React, { useRef, useState, useEffect, useCallback } from 'react'
import * as faceapi from 'face-api.js'
import { jobProfiles } from '../data/jobProfiles'
import { analyzeInterviewResponse, generateFinalReport } from '../utils/geminiAnalysis'
import { apiFetch } from '../api/http'
import { useAuth } from '../auth/AuthContext'

export default function InterviewTest({ allowProfileSelection = true }) {
  const { token } = useAuth()

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const recognitionRef = useRef(null)
  const detectionInterval = useRef(null)
  const streamRef = useRef(null)
  const transcriptRef = useRef(null)

  // Estados para el flujo principal
  const [screen, setScreen] = useState('welcome') // welcome | instructions | interview | results
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [questions, setQuestions] = useState([])

  // Persistencia en backend
  const [sessionId, setSessionId] = useState(null)
  const [persistError, setPersistError] = useState(null)
  const [persisting, setPersisting] = useState(false)

  // Speech recognition support / fallback
  const [speechSupported, setSpeechSupported] = useState(true)
  const [manualResponse, setManualResponse] = useState('')

  // Estados para captura y análisis
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)
  const [transcript, setTranscript] = useState('')
  const [emotionsLog, setEmotionsLog] = useState([])
  const [analyzing, setAnalyzing] = useState(false)
  const [allResponses, setAllResponses] = useState([])
  const [finalReport, setFinalReport] = useState(null)
  const [sessionStartTime, setSessionStartTime] = useState(null)
  const [questionStartTime, setQuestionStartTime] = useState(null)

  const attachStreamToVideo = useCallback(async () => {
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return

    if (video.srcObject !== stream) {
      video.srcObject = stream
    }

    try {
      await video.play()
    } catch (e) {
      // Autoplay puede fallar dependiendo del navegador; el video igualmente queda enlazado.
    }
  }, [])

  // Cargar modelos de face-api.js
  useEffect(() => {
    let mounted = true
    async function loadModels() {
      try {
        const base = '/models'
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(base),
          faceapi.nets.faceExpressionNet.loadFromUri(base),
        ])
        if (mounted) console.log('Modelos cargados')
      } catch (err) {
        console.error('Error cargando modelos:', err)
      }
    }
    loadModels()
    return () => {
      mounted = false
    }
  }, [])

  // Al seleccionar un perfil, cargar sus preguntas
  const handleSelectProfile = (profileId) => {
    const profile = jobProfiles.find((p) => p.id === profileId)
    if (profile) {
      setSelectedProfile(profile)
      setQuestions(profile.questions)
      setCurrentQuestionIndex(0)
      setScreen('instructions')
    }
  }

  const ensureBackendSession = async () => {
    if (!token) return null
    if (!selectedProfile) return null
    if (sessionId) return sessionId

    setPersistError(null)
    try {
      const data = await apiFetch('/sessions', {
        method: 'POST',
        token,
        body: {
          simulator: selectedProfile.id,
          metadata: {
            profileId: selectedProfile.id,
            profileName: selectedProfile.name,
          },
        },
      })
      setSessionId(data.id)
      return data.id
    } catch (err) {
      const issues = err?.payload?.issues
      if (Array.isArray(issues) && issues.length > 0) {
        setPersistError(`${err.message}: ${issues.map((i) => `${i.path} ${i.message}`).join(' | ')}`)
      } else {
        setPersistError(err.message)
      }
      return null
    }
  }

  // Iniciar la entrevista
  const startInterview = async () => {
    setError(null)
    setTranscript('')
    setManualResponse('')
    setEmotionsLog([])
    const now = Date.now()
    setQuestionStartTime(now)
    setSessionStartTime((prev) => prev || now)

    // Importante: montamos primero la UI de entrevista para que exista el <video />
    // antes de intentar asignar srcObject.
    setScreen('interview')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      await attachStreamToVideo()

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (SpeechRecognition) {
        setSpeechSupported(true)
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
          console.error('Error micrófono:', e)
          // Some browsers expose specific error types (e.g. not-allowed)
          if (e?.error) {
            setError(`Error de transcripción: ${e.error}`)
          }
        }

        recog.start()
        recognitionRef.current = recog
      } else {
        setSpeechSupported(false)
      }

      detectionInterval.current = startEmotionLoop(100)
      setRunning(true)
    } catch (err) {
      console.error('Error iniciando:', err)
      setError('Permiso de cámara/micrófono denegado.')
      cleanupMedia()
    }
  }

  // Si el stream se obtuvo antes de que el <video> exista (primera pregunta),
  // al renderizar la pantalla de entrevista lo conectamos.
  useEffect(() => {
    if (screen === 'interview') {
      attachStreamToVideo()
    }
  }, [screen, attachStreamToVideo])

  // Loop de detección de emociones
  const startEmotionLoop = (msInterval = 100) => {
    const id = setInterval(async () => {
      try {
        const video = videoRef.current
        const canvas = canvasRef.current
        if (!video || video.paused || video.ended) return

        if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }

        const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 160, scoreThreshold: 0.5 })
        const detection = await faceapi.detectSingleFace(video, options).withFaceExpressions()

        const ctx = canvas ? canvas.getContext('2d') : null
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)

        if (detection && detection.expressions) {
          const expressions = detection.expressions
          let dominant = 'neutral'
          let max = 0
          Object.entries(expressions).forEach(([k, v]) => {
            if (v > max) {
              max = v
              dominant = k
            }
          })

          setEmotionsLog((prev) => [...prev, { t: Date.now(), emotion: dominant, score: max }])

          if (ctx) {
            ctx.font = '18px sans-serif'
            ctx.fillStyle = 'rgba(0,0,0,0.6)'
            const text = dominant + ' (' + (max * 100).toFixed(0) + '%)'
            const padding = 8
            const metrics = ctx.measureText(text)
            const w = metrics.width + padding * 2
            const h = 28
            ctx.fillRect(10, 10, w, h)
            ctx.fillStyle = '#fff'
            ctx.fillText(text, 10 + padding, 10 + 20)
          }
        }
      } catch (err) {
        console.error('Error detección:', err)
      }
    }, msInterval)
    return id
  }

  // Limpiar media
  const cleanupMedia = () => {
    setRunning(false)

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch (e) {}
      recognitionRef.current = null
    }

    if (detectionInterval.current) {
      clearInterval(detectionInterval.current)
      detectionInterval.current = null
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  // Procesar respuesta y avanzar
  const nextQuestion = async () => {
    setAnalyzing(true)

    try {
      const currentQuestion = questions[currentQuestionIndex]
      const responseText = (transcript || manualResponse || '').trim()
      const now = Date.now()
      const startedAt = questionStartTime || sessionStartTime || now
      const durationMin = Math.max(1, now - startedAt) / 60000
      const palabras = responseText.split(/\s+/).filter(Boolean)
      const muletillasMatch =
        responseText
          .toLowerCase()
          .match(/\b(eh+|emm+|mmm+|este|pues|como que|no sé|no se)\b/g) || []

      const speechMetrics = {
        palabrasPorMinuto: Math.round(palabras.length / durationMin),
        totalPalabras: palabras.length,
        muletillas: muletillasMatch.length,
      }

      let geminiAnalysis = null
      if (import.meta.env.VITE_GEMINI_API_KEY) {
        geminiAnalysis = await analyzeInterviewResponse(
          currentQuestion.text,
          responseText,
          selectedProfile.name,
          emotionsLog,
          speechMetrics
        )
      }

      const newResponse = {
        questionId: currentQuestion.id,
        questionText: currentQuestion.text,
        response: responseText,
        emotions: emotionsLog,
        metrics: speechMetrics,
        geminiAnalysis,
      }

      const updatedResponses = [...allResponses, newResponse]
      setAllResponses(updatedResponses)

      setTranscript('')
      setManualResponse('')
      setEmotionsLog([])
      cleanupMedia()

      if (currentQuestionIndex + 1 < questions.length) {
        setCurrentQuestionIndex(currentQuestionIndex + 1)
        setTimeout(() => {
          setAnalyzing(false)
          startInterview()
        }, 1500)
      } else {
        await finishInterview(updatedResponses)
      }
    } catch (err) {
      console.error('Error analizando:', err)
      setError(`Error: ${err.message}`)
      setAnalyzing(false)
    }
  }

  // Terminar entrevista
  const finishInterview = async (responsesOverride) => {
    try {
      let report = null
      const responsesForReport = responsesOverride || allResponses

      if (import.meta.env.VITE_GEMINI_API_KEY && responsesForReport.length > 0) {
        const totalDuration = Math.max(
          1,
          Math.round((Date.now() - (sessionStartTime || Date.now())) / 60000)
        )
        report = await generateFinalReport(responsesForReport, selectedProfile.name, totalDuration)
      }

      setFinalReport(report)
      setScreen('results')
      setAnalyzing(false)

      if (token && sessionId) {
        setPersistError(null)
        setPersisting(true)
        try {
          const resultsPayload = (responsesForReport || []).map((r, idx) => ({
            step: idx + 1,
            questionId: r.questionId != null ? String(r.questionId).slice(0, 80) : null,
            score: typeof r?.geminiAnalysis?.puntuacion === 'number' ? r.geminiAnalysis.puntuacion : null,
            response: r,
          }))

          await apiFetch(`/sessions/${sessionId}/complete`, {
            method: 'POST',
            token,
            body: {
              finishedAt: new Date().toISOString(),
              metadata: {
                profileId: selectedProfile?.id,
                profileName: selectedProfile?.name,
                finalReport: report,
              },
              results: resultsPayload,
            },
          })
        } catch (err) {
          const issues = err?.payload?.issues
          if (Array.isArray(issues) && issues.length > 0) {
            setPersistError(`${err.message}: ${issues.map((i) => `${i.path} ${i.message}`).join(' | ')}`)
          } else {
            setPersistError(err.message)
          }
        } finally {
          setPersisting(false)
        }
      }
    } catch (err) {
      console.error('Error generando reporte:', err)
      setError(`Error en reporte: ${err.message}`)
      setAnalyzing(false)
    }
  }

  // Descargar JSON
  const downloadReport = () => {
    const data = {
      profile: selectedProfile,
      totalResponses: allResponses.length,
      finalReport,
      allResponses,
      timestamp: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `entrevista-${selectedProfile.id}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Limpiar al desmontar
  useEffect(() => {
    return () => cleanupMedia()
  }, [])

  // Auto-scroll de transcripción
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [transcript])

  // VISTAS
  const renderWelcome = () => (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 badge-soft px-3 py-1 text-xs uppercase tracking-wide">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
          Sistema inteligente de evaluación
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold leading-tight">
          Entrena para tu entrevista laboral con análisis de IA.
        </h1>
        <p className="muted max-w-2xl text-base md:text-lg">
          TrueWay Careers utiliza visión por computador y tecnología de Gemini para analizar tu desempeño.
          Elige un perfil y comienza.
        </p>
      </div>

      {allowProfileSelection ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
          {jobProfiles.map((profile) => (
            <button
              key={profile.id}
              onClick={() => handleSelectProfile(profile.id)}
              className="panel-bg p-4 sm:p-5 text-left rounded-lg border border-soft hover:bg-slate-800/40 transition-colors"
            >
              <p className="muted text-xs uppercase tracking-wide mb-1">Simulador</p>
              <h3 className="text-lg font-semibold mb-1">{profile.name}</h3>
              <p className="muted text-sm mb-3">{profile.description}</p>
              <p className="text-xs badge-soft px-2 py-1 rounded-full inline-block">
                {profile.questions.length} preguntas
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="panel-bg p-4">
          <p className="text-sm muted">Selecciona un perfil para comenzar.</p>
        </div>
      )}
    </div>
  )

  const renderInstructions = () => (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold mb-2">Instrucciones</h1>
        <p className="muted">
          Perfil: <span className="text-white font-medium">{selectedProfile.name}</span>
        </p>
      </div>

      <div className="panel-bg p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold mb-3">Antes de comenzar:</h2>
          <ul className="space-y-2 text-sm muted list-disc list-inside">
            <li>Busca un lugar bien iluminado y tranquilo.</li>
            <li>Usa auriculares o un micrófono externo para mejor calidad.</li>
            <li>Asegúrate de que tu cámara web funciona.</li>
            <li>Responde como si fuera una entrevista real.</li>
            <li>No hay respuestas "correctas", el análisis mide tu comunicación.</li>
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-3">Durante la entrevista:</h2>
          <ul className="space-y-2 text-sm muted list-disc list-inside">
            <li>Se te harán {questions.length} preguntas, una por una.</li>
            <li>Tu cámara capturará expresiones; tu micrófono, tu voz.</li>
            <li>Presiona "Respuesta lista" cuando termines cada respuesta.</li>
            <li>Evita muletillas para mejorar la claridad percibida.</li>
            <li>Mantén un tono conversacional y profesional.</li>
          </ul>
        </div>

        {!speechSupported && (
          <div className="bg-black/20 rounded-lg p-4 border border-soft">
            <p className="text-xs uppercase tracking-wide muted mb-1">Transcripción</p>
            <p className="text-xs muted">
              Tu navegador no soporta Web Speech API. Podrás escribir la respuesta manualmente durante el test.
            </p>
          </div>
        )}

        {persistError && (
          <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
            No se pudo crear sesión en el backend: {persistError}
          </div>
        )}

        <div className="bg-black/20 rounded-lg p-4 border border-soft">
          <p className="text-xs muted mb-2">API Integration:</p>
          <p className="text-xs">
            {import.meta.env.VITE_GEMINI_API_KEY
              ? `✓ Gemini API configurada (${import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'})`
              : '⚠ Gemini API no configurada'}
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <button onClick={() => setScreen('welcome')} className="btn-ghost px-4 py-2 flex-1 md:flex-none">
          ← Atrás
        </button>
        <button
          onClick={async () => {
            await ensureBackendSession()
            startInterview()
          }}
          className="btn-primary px-4 py-2 flex-1"
        >
          Comenzar entrevista →
        </button>
      </div>
    </div>
  )

  const currentQuestion = questions[currentQuestionIndex]
  const progress = questions.length ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0

  const renderInterview = () => (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm muted">
            Pregunta {currentQuestionIndex + 1} de {questions.length}
          </p>
          <p className="text-sm font-medium">{Math.round(progress)}%</p>
        </div>
        <div className="h-1.5 bg-black/30 rounded-full overflow-hidden border border-soft">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-emerald-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          <div className="panel-bg p-4">
            <p className="muted text-xs uppercase tracking-wide mb-2">Pregunta</p>
            <p className="text-base sm:text-lg font-medium leading-relaxed">{currentQuestion.text}</p>
            {currentQuestion.timeLimit && (
              <p className="text-xs muted mt-2">Tiempo sugerido: ~{currentQuestion.timeLimit} segundos</p>
            )}
          </div>

          <div className="panel-bg p-3">
            <div className="relative rounded-lg overflow-hidden border border-soft bg-black/20 aspect-video max-h-[45vh]">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
                autoPlay
                onLoadedMetadata={() => {
                  attachStreamToVideo()
                }}
              />
              <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
            </div>
          </div>

          {error && (
            <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
              {error}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="panel-bg p-3 rounded-lg space-y-2">
            <p className="text-xs uppercase tracking-wide muted mb-1">Estado</p>
            {running ? (
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-sm">Grabando respuesta...</p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Listo para grabación</p>
            )}
          </div>

          <div className="panel-bg p-3 rounded-lg flex flex-col min-h-0">
            <p className="text-xs uppercase tracking-wide muted mb-2">Transcripción</p>
            <div
              ref={transcriptRef}
              className="max-h-[300px] overflow-auto bg-black/20 rounded p-2 border border-soft text-xs leading-relaxed"
            >
              <pre className="whitespace-pre-wrap text-slate-300">
                {transcript || <span className="muted italic">(transcripción aparecerá aquí)</span>}
              </pre>
            </div>
          </div>

          {!speechSupported && (
            <div className="panel-bg p-3 rounded-lg">
              <p className="text-xs uppercase tracking-wide muted mb-2">Respuesta (manual)</p>
              <textarea
                value={manualResponse}
                onChange={(e) => setManualResponse(e.target.value)}
                className="w-full min-h-[120px] bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
                placeholder="Escribe tu respuesta aquí…"
              />
            </div>
          )}

          <div className="lg:static sticky bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <button
              onClick={nextQuestion}
              disabled={!running || analyzing || (!speechSupported && !manualResponse.trim())}
              className="btn-primary w-full py-3 disabled:opacity-50 disabled:cursor-not-allowed text-sm shadow-lg shadow-black/30"
            >
              {analyzing
                ? 'Analizando con IA…'
                : currentQuestionIndex + 1 === questions.length
                  ? 'Finalizar entrevista y analizar'
                  : 'Terminar respuesta y analizar'}
            </button>
            {analyzing && <p className="text-[11px] muted text-center mt-2">Esto puede tardar unos segundos (Gemini).</p>}
          </div>
        </div>
      </div>
    </div>
  )

  const renderResults = () => (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold mb-1">Reporte de entrevista</h1>
        <p className="muted text-sm">Perfil: {selectedProfile.name}</p>
      </div>

      {persistError && (
        <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
          No se pudo guardar en el backend: {persistError}
        </div>
      )}

      {persisting && (
        <div className="panel-bg p-3 text-sm">
          <p className="muted">Guardando resultados…</p>
        </div>
      )}

      {!import.meta.env.VITE_GEMINI_API_KEY && (
        <div className="panel-bg p-4 text-sm">
          <p className="font-medium">Gemini no está configurado.</p>
          <p className="muted text-xs mt-1">
            Agrega tu API key en <strong>.env.local</strong> como <strong>VITE_GEMINI_API_KEY</strong> y reinicia el dev server
            para ver el análisis de IA.
          </p>
        </div>
      )}

      {finalReport && (
        <div className="space-y-4">
          <div className="panel-bg p-6 border-l-4 border-emerald-400 space-y-3">
            <p className="text-xs uppercase tracking-wide muted">Resumen ejecutivo</p>
            <p className="text-base leading-relaxed">{finalReport.resumen_ejecutivo}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-sm">
              <div>
                <p className="muted text-xs mb-1">Compatibilidad con perfil</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-black/30 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400" style={{ width: `${finalReport.compatibilidad_perfil}%` }} />
                  </div>
                  <span className="font-semibold">{finalReport.compatibilidad_perfil}%</span>
                </div>
              </div>
              <div>
                <p className="muted text-xs mb-1">Recomendación final</p>
                <p className="font-medium text-emerald-300 text-sm">{finalReport.recomendacion_final}</p>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="panel-bg p-4 space-y-2">
              <p className="text-xs uppercase tracking-wide muted">Fortalezas clave</p>
              <ul className="space-y-1 text-sm">
                {finalReport.fortalezas_clave.map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="panel-bg p-4 space-y-2">
              <p className="text-xs uppercase tracking-wide muted">Oportunidades de desarrollo</p>
              <ul className="space-y-1 text-sm">
                {finalReport.oportunidades_desarrollo.map((o, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-yellow-500 mt-0.5">→</span>
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <p className="text-sm font-semibold">Análisis detallado por pregunta</p>
        {allResponses.map((resp, idx) => (
          <div key={idx} className="panel-bg p-4 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div className="flex-1">
                <p className="text-xs muted uppercase mb-1">Pregunta {idx + 1}</p>
                <p className="font-medium text-sm">{resp.questionText}</p>
              </div>
              {resp.geminiAnalysis && (
                <div className="sm:text-right">
                  <p className="text-xl sm:text-2xl font-bold text-emerald-400">{resp.geminiAnalysis.puntuacion}/100</p>
                  <p className="text-xs muted">{resp.geminiAnalysis.recomendacion}</p>
                </div>
              )}
            </div>
            {resp.geminiAnalysis && (
              <div className="text-sm space-y-2">
                <p className="muted italic">{resp.geminiAnalysis.feedback_conciso}</p>
                <div className="flex flex-wrap gap-2">
                  <p className="text-xs muted">Relevancia:</p>
                  <p className="text-xs font-medium">{resp.geminiAnalysis.relevancia}</p>
                </div>
                {Array.isArray(resp.geminiAnalysis.puntos_fuertes) && resp.geminiAnalysis.puntos_fuertes.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs muted uppercase tracking-wide mb-1">Puntos fuertes</p>
                    <ul className="text-xs space-y-1">
                      {resp.geminiAnalysis.puntos_fuertes.slice(0, 3).map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-emerald-400 mt-0.5">✓</span>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {Array.isArray(resp.geminiAnalysis.areas_mejora) && resp.geminiAnalysis.areas_mejora.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs muted uppercase tracking-wide mb-1">Áreas de mejora</p>
                    <ul className="text-xs space-y-1">
                      {resp.geminiAnalysis.areas_mejora.slice(0, 2).map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-yellow-500 mt-0.5">→</span>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <button
          onClick={() => {
            setScreen('welcome')
            setSelectedProfile(null)
            setCurrentQuestionIndex(0)
            setAllResponses([])
            setFinalReport(null)
            setSessionId(null)
            setPersistError(null)
            setPersisting(false)
            setSessionStartTime(null)
            setQuestionStartTime(null)
          }}
          className="btn-ghost px-4 py-2 flex-1 md:flex-none"
        >
          ← Volver a inicio
        </button>
        <button onClick={downloadReport} className="btn-primary px-4 py-2 flex-1">
          ↓ Descargar reporte JSON
        </button>
      </div>
    </div>
  )

  let screenContent
  if (screen === 'welcome') screenContent = renderWelcome()
  else if (screen === 'instructions') screenContent = renderInstructions()
  else if (screen === 'interview') screenContent = renderInterview()
  else if (screen === 'results') screenContent = renderResults()

  return <div>{screenContent}</div>
}
