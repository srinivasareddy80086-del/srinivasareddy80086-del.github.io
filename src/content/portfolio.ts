// The single source of truth for every fact, link, number and media path on the site.
// Components must read from here and never hard-code any of these values.
// Facts come only from CONTENT_UPDATE.md. Anything not yet supplied is `null` and shows nothing
// (a project video shows its architecture diagram until supplied).
//
// Media paths are relative to /public, e.g. 'media/stock-assistant/demo.mp4' or 'audio/ambient.m4a'.
// Run `npm run content:check` after editing.

export interface Metric {
  /** What was measured, e.g. "Model training time" */
  label: string
  /** The real, verifiable value, e.g. "-40%" */
  value: string
}

export interface VideoSlot {
  /** Path under /public, e.g. 'media/face-detection/run.mp4' */
  src: string
  /** Poster image path under /public */
  poster: string
  /** Text description for people who cannot watch it */
  description: string
  /** Optional WebVTT captions path under /public */
  captions: string | null
}

export type ExperienceId = 'liberty-mutual' | 'kireeti' | 'bajaj'

/** One heading-and-text line of a job's or project's full details. */
export interface Detail {
  heading: string
  text: string
}

export interface Experience {
  id: ExperienceId
  title: string
  company: string
  location: string
  period: string
  /** Shorter company name for in-scene labels and the opening proof line */
  short: string
  summary: string
  /** Exactly three, shown first */
  highlights: string[]
  /** Shown under "See full details" (always shown in Quick View) */
  details: Detail[]
  /** Real results for this job. null until supplied. */
  metrics: Metric[] | null
}

export type RoleId = 'ai-ml' | 'data-scientist' | 'data-engineer' | 'forward-deployed'

/** Places in the 3D system. Roles reorder these; they never change the facts. */
export type DestinationId =
  | 'experience'
  | 'agent-city'
  | 'chip-moon'
  | 'skills'
  | 'education'
  | 'contact'

export interface Role {
  id: RoleId
  label: string
  /** Destination order for this role, most relevant first */
  order: DestinationId[]
  /** Experience (moon) order for this role */
  experienceOrder: ExperienceId[]
  /** Job highlights containing any of these phrases are listed first and marked on this route */
  highlight: string[]
}

/** Something on the site that demonstrates a skill: a job, a project or the certification. */
export type ProofId = ExperienceId | 'stockAssistant' | 'faceDetection' | 'aws'
export type ProjectId = 'stockAssistant' | 'faceDetection'

/** A box-and-arrow diagram of how a project works, drawn only from the facts in this file. */
export interface Architecture {
  caption: string
  lanes: { title: string; steps: { label: string; detail?: string; io?: boolean }[] }[]
  notes: string[]
}

export type BoardPartId = 'chip' | 'antenna' | 'camera' | 'screen' | 'led' | 'usb' | 'pins'

/** A photo the visitor can run through the demo */
export interface DemoSample {
  id: 'one-face' | 'two-faces' | 'no-face' | 'low-light' | 'side-view' | 'faces-far'
  /** Button label */
  label: string
  /** What the photo shows, so a miss is visible as a miss */
  shows: string
  src: string
  /** Small version for the image buttons */
  thumb: string
  alt: string
  /** One sentence shown with the result, for a photo chosen as a hard case */
  note?: string
  credit: { author: string; license: string; source: string }
}

export interface AgentStep {
  id: 'query' | 'search' | 'analysis' | 'response'
  label: string
  text: string
}

// Every fact below is copied from CONTENT_UPDATE.md (the only source of facts about the owner).
export const portfolio = {
  person: {
    /** Always written in full. Never shorten. */
    name: 'Srinivasa Reddy Gurram',
    /** Owner's wording (message of 2026-12-22), which overrides line 15 of CONTENT_UPDATE.md */
    headline: 'AI/ML Engineer and Data Scientist building machine learning models, multi-agent LLM systems and edge AI',
    about:
      'I design and build machine learning and AI systems, from preparing messy data to putting models inside working applications. My experience covers insurance, business automation and financial data. In my projects I build multi-agent LLM systems and run deep learning on low-power devices. I turn data into insight that helps people make decisions.',
    location: 'Novi, Michigan',
  },

  site: {
    pageTitle: 'Srinivasa Reddy Gurram · AI/ML Engineer and Data Scientist',
    description:
      'Srinivasa Reddy Gurram, AI/ML Engineer and Data Scientist building machine learning models, multi-agent LLM systems and edge AI. Explore the work in 3D or read the Quick View.',
    /**
     * The site's final web address, ending in "/" (for example https://example.com/ or
     * https://name.github.io/my-portfolio/). The one place to set it. While it is null the build
     * leaves out the canonical links, absolute preview-image tags and sitemap.xml, because those
     * need a full address. VITE_SITE_URL overrides it for a test build.
     */
    url: 'https://srinivasareddy80086-del.github.io/' as string | null,
    /** Link-preview image (1200x630) for the home page, under /public */
    socialImage: 'og/home.jpg' as string | null,
  },

  links: {
    email: 'srinivasareddygurram0202@gmail.com',
    linkedin: 'https://www.linkedin.com/in/srinivasa-reddy-gurram',
    /** Supplied by the owner (message of 2026-12-22) */
    github: 'https://github.com/srinivasareddy80086-del' as string | null,
    /** Public résumé PDF without a phone number */
    resumePdf: 'resume/Srinivasa-Reddy-Gurram-Resume.pdf' as string | null,
    /** AWS certification verification link */
    awsCredential: null as string | null,
  },

  roles: [
    {
      id: 'ai-ml',
      label: 'AI/ML Engineer',
      order: ['agent-city', 'chip-moon', 'skills', 'experience', 'education', 'contact'],
      experienceOrder: ['liberty-mutual', 'kireeti', 'bajaj'],
      highlight: [],
    },
    {
      id: 'data-scientist',
      label: 'Data Scientist',
      order: ['experience', 'skills', 'agent-city', 'chip-moon', 'education', 'contact'],
      experienceOrder: ['liberty-mutual', 'bajaj', 'kireeti'],
      highlight: ['supervised and unsupervised', 'classification and regression', 'Evaluated'],
    },
    {
      id: 'data-engineer',
      label: 'Data Engineer',
      order: ['experience', 'skills', 'agent-city', 'chip-moon', 'education', 'contact'],
      experienceOrder: ['liberty-mutual', 'kireeti', 'bajaj'],
      highlight: ['data processing', 'standardized data'],
    },
    {
      id: 'forward-deployed',
      label: 'Forward Deployed Engineer',
      order: ['agent-city', 'experience', 'chip-moon', 'skills', 'education', 'contact'],
      experienceOrder: ['liberty-mutual', 'kireeti', 'bajaj'],
      highlight: ['Flask and REST APIs', 'business teams'],
    },
  ] satisfies Role[],

  defaultRole: 'ai-ml' as RoleId,

  experience: [
    {
      id: 'liberty-mutual',
      title: 'Data Scientist',
      company: 'Liberty Mutual Insurance',
      short: 'Liberty Mutual',
      location: 'Hartford, CT',
      period: 'Mar 2025 to Apr 2026',
      summary: 'Built and improved machine learning models on insurance data to reveal trends, analyze risk and support business decisions.',
      highlights: [
        'Built supervised and unsupervised models to solve insurance business problems',
        'Automated data processing, analysis and modeling in Python and SQL',
        'Turned model results into recommendations for business teams',
      ],
      details: [
        { heading: 'Data preparation', text: 'Explored, cleaned and transformed insurance data, and engineered features for modeling' },
        { heading: 'Modeling', text: 'Designed and enhanced supervised and unsupervised models for business analysis' },
        { heading: 'Trends and risk', text: 'Applied statistical and predictive analysis to recognize trends and analyze risk' },
        { heading: 'Model quality', text: 'Evaluated performance with statistical techniques and improved models through hyperparameter tuning' },
        { heading: 'Automation', text: 'Automated data processing, analysis and modeling workflows in Python and SQL to increase efficiency' },
        { heading: 'Collaboration', text: 'Worked with business and technology teams to turn business needs into data science solutions' },
        { heading: 'Communication', text: 'Presented findings through charts and reports, with recommendations based on the results' },
      ],
      metrics: null as Metric[] | null,
    },
    {
      id: 'kireeti',
      title: 'AI/ML Engineer',
      company: 'Kireeti Soft Technologies',
      short: 'Kireeti Soft',
      location: 'Hyderabad, India',
      period: 'Sep 2023 to Jul 2024',
      summary: 'Took models from raw data to deployment, and connected them to applications through APIs.',
      highlights: [
        'Designed, built and deployed models that analyze and automate business processes',
        'Put models inside applications with Flask and REST APIs',
        'Created standard data processing and training procedures for consistent results',
      ],
      details: [
        { heading: 'Data preparation', text: 'Processed, cleaned and explored structured and unstructured data to find useful signals for models' },
        { heading: 'Modeling', text: 'Designed and tuned Linear Regression, Logistic Regression, Decision Tree, Random Forest and clustering models' },
        { heading: 'Model quality', text: 'Used cross-validation, feature optimization and hyperparameter tuning to improve precision, reliability and performance on new data' },
        { heading: 'Deployment', text: 'Embedded models into application systems with Flask and REST APIs' },
        { heading: 'Repeatable workflows', text: 'Standardized data processing and model training to improve productivity and consistency' },
        { heading: 'Tools', text: 'Python, Pandas, NumPy, Matplotlib, Seaborn and Scikit-learn' },
        { heading: 'Collaboration', text: 'Worked with several departments to understand needs, solve problems, document model design and deliver scalable AI/ML systems on schedule' },
      ],
      metrics: null as Metric[] | null,
    },
    {
      id: 'bajaj',
      title: 'AI/ML Engineer',
      company: 'Bajaj Finserv',
      short: 'Bajaj Finserv',
      location: 'Pune, India',
      period: 'Mar 2023 to Aug 2023',
      summary: 'Prepared financial data from several sources, then built, deployed and evaluated models for predictive analysis.',
      highlights: [
        'Combined, cleaned and standardized data from several sources with Python and SQL',
        'Designed and deployed classification and regression models',
        'Evaluated models with precision, recall, F1 score and confusion matrices',
      ],
      details: [
        { heading: 'Data quality', text: 'Processed and standardized data from several sources for analytics and machine learning' },
        { heading: 'Financial analysis', text: 'Used exploratory and statistical analysis to find trends, relationships and outliers in financial data' },
        { heading: 'Feature work', text: 'Applied feature engineering, feature selection, normalization and preprocessing to improve model performance' },
        { heading: 'Modeling', text: 'Designed and deployed classification and regression models that informed predictive analysis' },
        { heading: 'Model quality', text: 'Measured accuracy, precision, recall, F1 score and confusion matrices, then found weak areas, improved the models and tested again' },
        { heading: 'Tools', text: 'Python, SQL, Pandas, NumPy and Scikit-learn' },
        { heading: 'Collaboration', text: 'Worked with senior data scientists, software engineers and business staff to turn needs into analytics solutions, and supported project documentation and delivery' },
      ],
      metrics: null as Metric[] | null,
    },
  ] satisfies Experience[],

  projects: {
    stockAssistant: {
      /** URL name of the project's own page: /projects/<slug>/ */
      slug: 'stock-market-ai-assistant',
      /** Link-preview image (1200x630) for the project's page, under /public */
      preview: 'og/stock-market-ai-assistant.jpg',
      name: 'Stock Market AI Assistant',
      tagline: 'RAG and multi-agent system',
      summary:
        'Ask a financial question in plain English. AI agents find relevant content, analyze it and write a structured, context-aware answer.',
      points: [
        {
          heading: 'Retrieval',
          text: 'Built a RAG pipeline with LangChain, FAISS and OpenAI GPT-4. It searches knowledge sources for content with similar meaning, then uses it to answer in context.',
        },
        {
          heading: 'Agents',
          text: 'LangGraph coordinates agents that understand the question, search for financial information, analyze what was found and write a structured answer.',
        },
      ] satisfies Detail[],
      stack: ['Python', 'LangChain', 'LangGraph', 'OpenAI GPT-4', 'FAISS', 'Django', 'Spring Boot'],
      repo: null as string | null,
      demo: null as string | null,
      video: null as VideoSlot | null,
      /** Real test results, as label/value pairs */
      evaluation: null as Metric[] | null,
      /** A real recorded agent trace. Until supplied, the agent city is labeled "Illustrated example". */
      recordedRun: null as string | null,
      /** Shown where the video goes until a video is supplied */
      architecture: {
        caption: 'How a question moves through the system',
        lanes: [
          {
            title: 'LangGraph coordinates the agents',
            steps: [
              { label: 'Question', detail: 'Asked in plain English', io: true },
              { label: 'Understand', detail: 'An agent understands the question' },
              { label: 'Search', detail: 'RAG with LangChain and FAISS finds content with similar meaning' },
              { label: 'Analyze', detail: 'An agent analyzes what was found' },
              { label: 'Respond', detail: 'A structured, context-aware answer', io: true },
            ],
          },
        ],
        notes: ['Language model: OpenAI GPT-4', 'Built with Python, Django and Spring Boot'],
      } satisfies Architecture,
      /** The four steps shown as towers in the agent city (never a number of agents) */
      steps: [
        { id: 'query', label: 'Understand', text: 'A financial question arrives in plain English, and an agent understands what is being asked.' },
        { id: 'search', label: 'Search', text: 'An agent searches for financial information. LangChain and FAISS find content with similar meaning.' },
        { id: 'analysis', label: 'Analyze', text: 'An agent analyzes what was found.' },
        { id: 'response', label: 'Respond', text: 'An agent writes a structured, context-aware answer. LangGraph coordinates the agents.' },
      ] satisfies AgentStep[],
      /**
       * The project page's single "How it works" section: the summary points, the diagram and the
       * four steps merged into one walk-through, with every fact from CONTENT_UPDATE.md kept.
       */
      howItWorks: {
        lead: 'A RAG pipeline built with LangChain, FAISS and OpenAI GPT-4 answers in four steps.',
        caption: 'How a question moves through the system',
        coordinator: 'LangGraph coordinates the agents',
        steps: [
          { label: 'Understand', text: 'A financial question arrives in plain English, and an agent understands what is being asked.' },
          { label: 'Search', text: 'An agent searches knowledge sources for financial information. LangChain and FAISS find content with similar meaning.' },
          { label: 'Analyze', text: 'An agent analyzes what was found.' },
          { label: 'Respond', text: 'An agent uses what was found to write a structured, context-aware answer.' },
        ],
      },
    },
    faceDetection: {
      slug: 'edge-ai-face-detection',
      preview: 'og/edge-ai-face-detection.jpg',
      name: 'Edge AI: Real-Time Face Detection on ESP32-S3',
      /** Shorter name for labels and menus */
      short: 'Face detection on ESP32-S3',
      tagline: 'Computer vision on a low-power device',
      summary: 'Face detection that runs on a small microcontroller instead of in the cloud.',
      points: [
        { heading: 'System', text: 'Designed an edge AI system that runs a low-complexity deep learning model on the ESP32-S3.' },
        { heading: 'Model', text: 'Built face detection on MobileNetV2 and optimized it with TensorFlow Lite and INT8 quantization.' },
        { heading: 'Result', text: 'Images are analyzed in real time on the device, without sending them to the cloud.' },
      ] satisfies Detail[],
      stack: ['TensorFlow Lite', 'MobileNetV2', 'INT8 quantization', 'OpenCV', 'PlatformIO'],
      repo: null as string | null,
      demo: null as string | null,
      video: null as VideoSlot | null,
      /** Shown where the video goes until a video is supplied */
      architecture: {
        caption: 'From model to microcontroller',
        lanes: [
          {
            title: 'Build the model',
            steps: [
              { label: 'MobileNetV2', detail: 'Face detection model' },
              { label: 'TensorFlow Lite and INT8 quantization', detail: 'Optimize it' },
            ],
          },
          {
            title: 'Run on the ESP32-S3',
            steps: [
              { label: 'Image', io: true },
              { label: 'Real-time analysis', detail: 'On the device, not sent to the cloud' },
              { label: 'Face detection', io: true },
            ],
          },
        ],
        notes: ['Tools: OpenCV, PlatformIO'],
      } satisfies Architecture,
    },
  },

  education: [
    { degree: 'Master of Science in Data Science', short: 'MS Data Science', school: 'University of Michigan' },
    { degree: 'Bachelor of Technology in Computer Science', short: 'BTech Computer Science', school: 'Mahindra University' },
  ],

  certification: {
    name: 'AWS Certified Machine Learning Engineer, Associate',
    code: 'MLA-C01',
    short: 'AWS Certified ML Engineer, Associate',
    covers: 'Covers data preparation, model development, deployment and monitoring of machine learning solutions on AWS',
  },

  /** All 72 skills, grouped and spelled as in CONTENT_UPDATE.md. Shown equally. */
  skills: [
    { group: 'Programming', items: ['Python', 'SQL', 'R', 'Git', 'GitHub'] },
    {
      group: 'Data science',
      items: ['Pandas', 'NumPy', 'PySpark', 'Matplotlib', 'Seaborn', 'EDA', 'Statistical Modeling', 'Feature Engineering', 'Predictive Analytics', 'Time-Series Forecasting', 'Optimization'],
    },
    {
      group: 'Machine learning',
      items: ['Scikit-learn', 'XGBoost', 'TensorFlow', 'PyTorch', 'Classification', 'Regression', 'Clustering', 'Ensemble Methods', 'Model Evaluation', 'Hyperparameter Tuning', 'Cross-Validation'],
    },
    { group: 'Deep learning and NLP', items: ['Neural Networks', 'LSTM', 'CNN', 'Transformers', 'NLP', 'BERT', 'Hugging Face'] },
    {
      group: 'Generative AI',
      items: ['LLMs', 'Generative AI', 'RAG', 'Prompt Engineering', 'Embeddings', 'Vector Databases', 'FAISS', 'LangChain', 'LangGraph', 'AI Agents', 'LLM Evaluation'],
    },
    { group: 'Edge AI and vision', items: ['TensorFlow Lite', 'MobileNetV2', 'INT8 Quantization', 'OpenCV', 'ESP32-S3', 'PlatformIO'] },
    {
      group: 'Cloud and MLOps',
      items: ['AWS', 'SageMaker', 'Bedrock', 'S3', 'Lambda', 'Step Functions', 'Docker', 'MLflow', 'CI/CD', 'Model Deployment', 'Model Monitoring'],
    },
    { group: 'Backend', items: ['Flask', 'REST APIs', 'Django', 'Spring Boot'] },
    { group: 'Databases and visualization', items: ['MySQL', 'PostgreSQL', 'Snowflake', 'Databricks', 'Power BI', 'Tableau'] },
  ],

  /** "Connections in the skills galaxy", exactly as listed in CONTENT_UPDATE.md. No other links are drawn. */
  connections: {
    'liberty-mutual': ['Python', 'SQL', 'EDA', 'Feature Engineering', 'Statistical Modeling', 'Predictive Analytics', 'Model Evaluation', 'Hyperparameter Tuning'],
    kireeti: [
      'Python', 'Pandas', 'NumPy', 'Matplotlib', 'Seaborn', 'Scikit-learn', 'EDA', 'Classification', 'Regression', 'Clustering', 'Ensemble Methods',
      'Cross-Validation', 'Hyperparameter Tuning', 'Model Evaluation', 'Model Deployment', 'Flask', 'REST APIs',
    ],
    bajaj: [
      'Python', 'SQL', 'Pandas', 'NumPy', 'Scikit-learn', 'EDA', 'Statistical Modeling', 'Feature Engineering', 'Predictive Analytics', 'Classification',
      'Regression', 'Model Evaluation', 'Model Deployment',
    ],
    stockAssistant: ['Python', 'LLMs', 'Generative AI', 'RAG', 'Embeddings', 'Vector Databases', 'FAISS', 'LangChain', 'LangGraph', 'AI Agents', 'Django', 'Spring Boot'],
    faceDetection: ['TensorFlow Lite', 'MobileNetV2', 'INT8 Quantization', 'OpenCV', 'ESP32-S3', 'PlatformIO', 'Neural Networks', 'CNN'],
    aws: ['AWS', 'Model Deployment', 'Model Monitoring'],
  } as Record<ProofId, string[]>,

  /** Short facts revealed by flying into meteors, each a shortened line of CONTENT_UPDATE.md */
  meteorFacts: [
    'AWS Certified Machine Learning Engineer, Associate (MLA-C01)',
    'Runs face detection on an ESP32-S3, without sending images to the cloud',
    'Built a multi-agent assistant coordinated by LangGraph',
    'Experience covers insurance, business automation and financial data',
    'Put models inside applications with Flask and REST APIs',
    'Master of Science in Data Science, University of Michigan',
  ],

  /** Credits shown in the site for audio that requires one */
  audioCredits: {
    blackHole:
      'Perseus galaxy cluster sonification: NASA/CXC/SAO. Led by the Chandra X-ray Center with NASA’s Universe of Learning; Kimberly Arcand (CXC), Matt Russo and Andrew Santaguida (SYSTEM Sounds).',
  },

  /**
   * The browser face detection demo beside the chip moon (/demos/face-detection/). Facts about my
   * project come only from CONTENT_UPDATE.md (ESP32-S3, MobileNetV2, TensorFlow Lite, INT8
   * quantization, OpenCV, PlatformIO, real-time analysis on the device). The file does not name a
   * board, camera, screen, input size, output format, speed or accuracy, so the demo states none.
   * "How it works" notes are general explanations checked against the official documentation named
   * in each note's source; they are not results of my project.
   */
  faceDemo: {
    title: 'Face detection demo',
    disclaimer: 'Browser demo inspired by my ESP32-S3 project. The board is illustrative, and this is not my device’s model.',
    /** The model that runs in the visitor's browser, hosted with the site */
    model: {
      name: 'MediaPipe BlazeFace (short range)',
      by: 'Google',
      license: 'Apache License 2.0',
      licenseFile: 'models/LICENSE-Apache-2.0.txt',
      file: 'models/face-detection/blaze_face_short_range.tflite',
      runtime: 'models/mediapipe-wasm',
      runtimeName: 'MediaPipe Tasks for Web 0.10.21',
      source: 'https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range',
      docs: 'https://developers.google.com/edge/mediapipe/solutions/vision/face_detector',
      /** Lowest score the browser model reports as a face */
      minConfidence: 0.5,
      about:
        'This demo runs Google’s MediaPipe BlazeFace (short range) in your browser. It is a different model from the MobileNetV2 model in my project. Google describes it as made for faces close to the camera, within about 2 meters, so it can miss small, distant or turned faces.',
    },
    /** What the visitor's own project facts are, shown beside the board (from CONTENT_UPDATE.md) */
    projectFacts: [
      'My project runs a low-complexity deep learning model on the ESP32-S3.',
      'Face detection built on MobileNetV2, optimized with TensorFlow Lite and INT8 quantization.',
      'Images are analyzed in real time on the device, without sending them to the cloud.',
      'Tools: OpenCV and PlatformIO.',
    ],
    /** Parts of the illustrative board that can be selected */
    parts: [
      {
        id: 'chip',
        name: 'ESP32-S3 module',
        text: 'My project runs a face detection model on the ESP32-S3.',
        how: 'The ESP32-S3 is a dual-core microcontroller from Espressif with Wi-Fi and Bluetooth LE. It adds vector instructions that speed up neural network math.',
        source: 'Espressif, ESP32-S3 product page',
      },
      {
        id: 'antenna',
        name: 'Antenna',
        text: 'In my project, images are analyzed on the device, without sending them to the cloud.',
        how: 'The module’s built-in antenna carries Wi-Fi and Bluetooth signals.',
        source: 'Espressif, ESP32-S3 product page',
      },
      {
        id: 'camera',
        name: 'Camera module',
        text: 'Illustrative part. In this demo, the image you choose takes the place of a camera picture.',
        how: 'A camera module turns light into a digital image that a program can analyze.',
        source: null,
      },
      {
        id: 'screen',
        name: 'Small screen',
        text: 'Illustrative part. It shows the browser model’s answer: “Face detected” or “No face detected”.',
        how: null,
        source: null,
      },
      {
        id: 'led',
        name: 'Status light',
        text: 'Illustrative part. It lights up when the browser model finds a face.',
        how: null,
        source: null,
      },
      {
        id: 'usb',
        name: 'USB port',
        text: 'My project used PlatformIO.',
        how: 'A USB port powers a board and carries new programs to it. PlatformIO is a tool that builds a program and uploads it to the board.',
        source: 'PlatformIO documentation',
      },
      {
        id: 'pins',
        name: 'Pin headers',
        text: 'Illustrative part.',
        how: 'Pins connect a board to sensors, buttons and other parts. The ESP32-S3 has many programmable input and output pins.',
        source: 'Espressif, ESP32-S3 product page',
      },
    ] as { id: BoardPartId; name: string; text: string; how: string | null; source: string | null }[],
    /** What powering on downloads: the model, its runtime and the code that runs them (checked by content:check) */
    download: { mb: 10 },
    /** Detection settings. The model reports candidates from floor up; the slider starts at threshold. */
    settings: {
      floor: 0.2,
      threshold: 0.5,
      /** Highest camera checks per second; lowered further if the device is slow */
      cameraRate: { phone: 4, other: 10 },
    },
    /** Read from the model file itself (tensor shapes, number types and layer counts) */
    modelFile: {
      input: '1 × 128 × 128 × 3',
      inputType: '32-bit floating point',
      weights: '16-bit floating point',
      candidates: 896,
      conv: 21,
      depthwise: 16,
    },
    /** Official sources for the general "How it works" text in the steps */
    sources: {
      mediapipe: { name: 'Google, MediaPipe Face Detector guide', url: 'https://developers.google.com/edge/mediapipe/solutions/vision/face_detector' },
      int8: { name: 'Google, LiteRT 8-bit quantization specification', url: 'https://developers.google.com/edge/litert/models/quantization_spec' },
      ptq: { name: 'Google, LiteRT post-training quantization', url: 'https://developers.google.com/edge/litert/models/post_training_quantization' },
    },
    /** Sample photos (public domain or free licenses, recorded in CREDITS.md) */
    samples: [
      {
        id: 'one-face',
        label: 'One face',
        shows: 'one person, facing the camera.',
        src: 'media/face-demo/one-face.jpg',
        thumb: 'media/face-demo/one-face-thumb.jpg',
        alt: 'Black and white close-up portrait of a person with dark hair and a short beard, looking at the camera.',
        credit: { author: 'Ishan (seefromthesky)', license: 'CC0 1.0 (public domain)', source: 'https://commons.wikimedia.org/wiki/File:A_friend._(Unsplash).jpg' },
      },
      {
        id: 'two-faces',
        label: 'Two faces',
        shows: 'two people close to the camera, looking at it through a window.',
        src: 'media/face-demo/two-faces.jpg',
        thumb: 'media/face-demo/two-faces-thumb.jpg',
        alt: 'Two young women in overalls side by side behind a shop window, looking at the camera, with street reflections on the glass.',
        credit: { author: 'Gonzalo Arnaiz', license: 'CC0 1.0 (public domain)', source: "https://commons.wikimedia.org/wiki/File:Don't_Smile_(Unsplash).jpg" },
      },
      {
        id: 'no-face',
        label: 'No face',
        shows: 'a mountain and the Moon, with no people.',
        src: 'media/face-demo/no-face.jpg',
        thumb: 'media/face-demo/no-face-thumb.jpg',
        alt: 'A snowy mountain peak lit by the sun, with the Moon in a dark blue sky.',
        credit: { author: 'Aaron Benson', license: 'CC0 1.0 (public domain)', source: 'https://commons.wikimedia.org/wiki/File:Aaron_Benson_2017-01-25_(Unsplash_hgV_wOqNp3Y).jpg' },
      },
      {
        id: 'low-light',
        label: 'Low light',
        shows: 'one person in a very dark room, lit from the side.',
        src: 'media/face-demo/low-light.jpg',
        thumb: 'media/face-demo/low-light-thumb.jpg',
        alt: 'A person in a dark room, face half lit by warm light, looking down.',
        credit: { author: 'Eric Nopanen', license: 'CC0 1.0 (public domain)', source: 'https://commons.wikimedia.org/wiki/File:A_broken_heart._(Unsplash).jpg' },
      },
      {
        id: 'side-view',
        label: 'Side view',
        shows: 'one person, seen from the side.',
        src: 'media/face-demo/side-view.jpg',
        thumb: 'media/face-demo/side-view-thumb.jpg',
        alt: 'A person with red hair seen from the side, looking to the left, in front of a gray wall.',
        credit: { author: 'Les Anderson', license: 'CC0 1.0 (public domain)', source: 'https://commons.wikimedia.org/wiki/File:90s_Chic_(Unsplash).jpg' },
      },
      {
        id: 'faces-far',
        label: 'Hard case: faces farther away',
        shows: 'three people sitting on a bench, laughing, with their faces partly turned.',
        src: 'media/face-demo/faces-far.jpg',
        thumb: 'media/face-demo/faces-far-thumb.jpg',
        note: 'This browser model is designed for faces close to the camera, so smaller faces farther away are harder for it.',
        alt: 'Three people in summer dresses and sun hats sitting close together on a bench, laughing.',
        credit: { author: 'Ben White', license: 'CC0 1.0 (public domain)', source: 'https://commons.wikimedia.org/wiki/File:Ben_White_2016-09-01_(Unsplash).jpg' },
      },
    ] as DemoSample[],
  },

  /** Sound files under /public/audio. null = a simple sound generated in code, or silence. */
  audio: {
    ambient: null as string | null,
    ambientAlt: null as string | null,
    engine: 'audio/engine.m4a' as string | null,
    impact: 'audio/impact.m4a' as string | null,
    scan: 'audio/scan.m4a' as string | null,
    door: 'audio/door.m4a' as string | null,
    ui: 'audio/ui.m4a' as string | null,
    blackHole: 'audio/black-hole.m4a' as string | null,
  },
}

export type Portfolio = typeof portfolio
