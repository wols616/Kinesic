import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY || '')

function getModelCandidates() {
  // Model strings change over time; keep a small fallback list.
  // Default is a stable, widely available Flash model.
  const configured = (import.meta.env.VITE_GEMINI_MODEL || '').trim()
  const candidates = [
    configured,
    'gemini-2.5-flash',
    'gemini-flash-latest',
  ].filter(Boolean)

  // De-duplicate while preserving order
  return [...new Set(candidates)]
}

async function generateWithFallback(prompt) {
  const candidates = getModelCandidates()
  let lastError

  for (const modelName of candidates) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName })
      const result = await model.generateContent(prompt)
      return { text: result.response.text(), modelName }
    } catch (err) {
      lastError = err
      const message = String(err?.message || err)

      // Retry on model-not-found / unsupported errors.
      const retryable =
        message.includes(' is not found') ||
        message.includes('not supported for generateContent') ||
        message.includes('404')

      if (!retryable) break
    }
  }

  throw lastError || new Error('No se pudo generar contenido con Gemini')
}

export async function analyzeInterviewResponse(
  question,
  userResponse,
  jobProfile,
  detectedEmotions,
  speechMetrics
) {
  if (!import.meta.env.VITE_GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY no está configurada. Revisa .env.local')
  }

  const emotionSummary =
    detectedEmotions && detectedEmotions.length > 0
      ? `Emociones detectadas: ${detectedEmotions
          .map((e) => `${e.emotion} (${(e.score * 100).toFixed(0)}%)`)
          .join(', ')}`
      : 'Sin emociones detectadas'

  const speechSummary = speechMetrics
    ? `Métricas de voz: ${speechMetrics.palabrasPorMinuto} palabras/min, ${speechMetrics.muletillas} muletillas`
    : 'Sin métricas de voz'

  const prompt = `
Eres un evaluador experto en recursos humanos. Analiza la siguiente respuesta de entrevista y proporciona un feedback estructurado.

**Información del candidato:**
- Perfil buscado: ${jobProfile}
- Pregunta: ${question}
- Respuesta del candidato: "${userResponse}"

**Datos biométricos:**
- ${emotionSummary}
- ${speechSummary}

Por favor, proporciona un análisis JSON con la siguiente estructura exacta (SOLO JSON, sin explicaciones):
{
  "puntuacion": <número entre 0 y 100>,
  "relevancia": "<directamente relevante | parcialmente relevante | poco relevante>",
  "confianza_estimada": <número entre 0 y 100>,
  "puntos_fuertes": ["punto1", "punto2", "punto3"],
  "areas_mejora": ["area1", "area2"],
  "feedback_conciso": "<máximo 2 frases evaluando la respuesta>",
  "recomendacion": "<hire | consider | continue_evaluating>"
}
`

  const { text: responseText } = await generateWithFallback(prompt)

  // Limpiar respuesta JSON si viene envuelta en markdown
  const jsonMatch = responseText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    throw new Error('Gemini no retornó un JSON válido')
  }

  const analysis = JSON.parse(jsonMatch[0])
  return analysis
}

export async function generateFinalReport(allAnalyses, jobProfile, totalDuration) {
  if (!import.meta.env.VITE_GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY no está configurada')
  }

  // Acepta dos formas:
  // 1) [{ analysis: {...} }]
  // 2) [{ geminiAnalysis: {...} }]
  // También tolera que venga el objeto de análisis directo.
  const normalized = (allAnalyses || []).map((item) => {
    const analysis = item?.analysis || item?.geminiAnalysis || item
    return {
      questionText: item?.questionText || item?.question || item?.questionText,
      analysis,
    }
  })

  const withScores = normalized.filter(
    (x) => x?.analysis && typeof x.analysis.puntuacion === 'number'
  )

  if (withScores.length === 0) {
    throw new Error('No hay análisis válidos por pregunta para generar el reporte final.')
  }

  const analysesText = withScores
    .map((x, idx) => {
      const q = x.questionText ? ` (${x.questionText})` : ''
      return `Pregunta ${idx + 1}${q}: Puntuación ${x.analysis.puntuacion}/100, Recomendación: ${x.analysis.recomendacion}`
    })
    .join('\n')

  const avgScore = Math.round(withScores.reduce((sum, x) => sum + x.analysis.puntuacion, 0) / withScores.length)
  const avgConfidence = Math.round(
    withScores.reduce((sum, x) => sum + (Number(x.analysis.confianza_estimada) || 0), 0) / withScores.length
  )

  const prompt = `
Eres un director de recursos humanos. Basado en el siguiente análisis de entrevista simulada, genera un resumen ejecutivo breve pero impactante.

**Perfil buscado:** ${jobProfile}
**Duración de la entrevista:** ${totalDuration} minutos
**Puntuación promedio:** ${avgScore}/100
**Confianza promedio:** ${avgConfidence}/100

**Análisis de cada respuesta:**
${analysesText}

Por favor, proporciona SOLO un JSON con esta estructura:
{
  "resumen_ejecutivo": "<párrafo breve resumiendo el desempeño general del candidato>",
  "fortalezas_clave": ["fortaleza1", "fortaleza2", "fortaleza3"],
  "oportunidades_desarrollo": ["oportunidad1", "oportunidad2"],
  "recomendacion_final": "<strongly_recommend | recommend | further_evaluation_needed | not_recommended>",
  "compatibilidad_perfil": "<número entre 0 y 100 representando qué tan alineado está con el perfil>"
}
`

  const { text: responseText } = await generateWithFallback(prompt)

  const jsonMatch = responseText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    throw new Error('Gemini no retornó un JSON válido para el reporte final')
  }

  const report = JSON.parse(jsonMatch[0])
  return report
}
