export const jobProfiles = [
  {
    id: 'software-engineer',
    name: 'Software Engineer',
    description: 'Ingeniero de software full-stack',
    questions: [
      {
        id: 1,
        text: 'Cuéntame de ti y por qué te interesa esta posición.',
        category: 'Motivación',
        timeLimit: 60,
      },
      {
        id: 2,
        text: 'Describe un proyecto técnico reciente donde enfrentaste un reto importante. ¿Cómo lo resolviste?',
        category: 'Experiencia técnica',
        timeLimit: 90,
      },
      {
        id: 3,
        text: '¿Cómo trabajas en equipo? Cuéntame sobre una ocasión donde colaboraste con otros para alcanzar una meta.',
        category: 'Habilidades blandas',
        timeLimit: 75,
      },
      {
        id: 4,
        text: '¿Cuáles son tus principales fortalezas y cómo las usarías en este rol?',
        category: 'Autoevaluación',
        timeLimit: 60,
      },
      {
        id: 5,
        text: '¿Qué tecnologías te gustaría aprender en los próximos 2 años y por qué?',
        category: 'Desarrollo profesional',
        timeLimit: 60,
      },
    ],
  },
  {
    id: 'product-manager',
    name: 'Product Manager',
    description: 'Gestor de producto',
    questions: [
      {
        id: 1,
        text: 'Cuéntame sobre ti y qué te atrae del rol de Product Manager.',
        category: 'Motivación',
        timeLimit: 60,
      },
      {
        id: 2,
        text: '¿Cómo abordarías el lanzamiento de un nuevo producto? Camina me a través de tu proceso.',
        category: 'Pensamiento estratégico',
        timeLimit: 90,
      },
      {
        id: 3,
        text: 'Describe cómo gestionarías una situación donde ingeniería y marketing tienen prioridades conflictivas.',
        category: 'Manejo de conflictos',
        timeLimit: 75,
      },
      {
        id: 4,
        text: '¿Cuál es tu métrica favorita para medir éxito de un producto y por qué?',
        category: 'Análisis de datos',
        timeLimit: 60,
      },
      {
        id: 5,
        text: '¿Cómo te mantienes actualizado sobre tendencias tecnológicas y de negocio?',
        category: 'Aprendizaje continuo',
        timeLimit: 60,
      },
    ],
  },
  {
    id: 'sales-executive',
    name: 'Sales Executive',
    description: 'Ejecutivo de ventas',
    questions: [
      {
        id: 1,
        text: 'Cuéntame tu experiencia en ventas y qué te motiva a trabajar en este campo.',
        category: 'Motivación',
        timeLimit: 60,
      },
      {
        id: 2,
        text: 'Describe tu mayor logro en ventas. ¿Qué hiciste diferente para conseguirlo?',
        category: 'Logros y resultados',
        timeLimit: 90,
      },
      {
        id: 3,
        text: '¿Cómo manejarías un cliente muy exigente o insatisfecho?',
        category: 'Servicio al cliente',
        timeLimit: 75,
      },
      {
        id: 4,
        text: '¿Cuál es tu proceso para prospección y cierre de clientes?',
        category: 'Metodología de ventas',
        timeLimit: 60,
      },
      {
        id: 5,
        text: '¿Cómo te adaptas a un mercado o industria nueva?',
        category: 'Adaptabilidad',
        timeLimit: 60,
      },
    ],
  },
]

export const interviewSettings = {
  recordVideo: true,
  recordAudio: true,
  analyzeEmotions: true,
  analyzeVoice: true,
  useGeminiAnalysis: true,
}
