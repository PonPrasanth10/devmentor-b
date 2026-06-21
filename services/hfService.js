const Groq = require("groq-sdk");

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Models with fallback chain — all free on Groq
const MODELS = {
  codeReview: [
    "qwen-qwq-32b",
    "llama-3.3-70b-versatile",
    "mixtral-8x7b-32768"
  ],
  planner: [
    "llama-3.3-70b-versatile",
    "qwen-qwq-32b",
    "mixtral-8x7b-32768"
  ]
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function callGroq(modelId, messages, maxTokens = 1000) {
  const response = await client.chat.completions.create({
    model: modelId,
    messages,
    max_tokens: maxTokens,
    temperature: 0.3
  });

  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from Groq");
  return content;
}

async function callWithFallback(modelList, messages, maxTokens = 1000) {
  for (const model of modelList) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`[Groq] Trying ${model} (attempt ${attempt})`);
        const result = await callGroq(model, messages, maxTokens);
        console.log(`[Groq] Success with ${model}`);
        return result;
      } catch (err) {
        console.error(`[Groq] ${model} attempt ${attempt} failed: ${err.message}`);

        const status = err.status || err.statusCode;

        if (status === 401) throw new Error("Invalid Groq API key. Check GROQ_API_KEY in .env");
        if (status === 403) throw new Error("Groq API key lacks permissions.");
        if (status === 404) { console.warn(`[Groq] Model ${model} not found, trying next...`); break; }
        if (status === 429 && attempt < 3) {
          console.log("[Groq] Rate limited. Waiting 30 seconds...");
          await sleep(30000);
          continue;
        }
        if (status === 503 && attempt < 3) {
          console.log("[Groq] Service unavailable. Waiting 10 seconds...");
          await sleep(10000);
          continue;
        }

        break;
      }
    }
  }
  throw new Error("All Groq models failed. Try again in a few minutes.");
}

function parseJSON(rawText) {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object found");
  try {
    return JSON.parse(match[0]);
  } catch {
    const cleaned = match[0]
      .replace(/,\s*}/g, "}")
      .replace(/,\s*]/g, "]");
    return JSON.parse(cleaned);
  }
}

function buildReviewMessages(code, language) {
  return [
    {
      role: "system",
      content: `You are a senior software engineer performing a thorough code review. Your feedback must be specific, actionable, and reference actual code patterns you see — not generic advice.

Respond ONLY with a single valid JSON object. No markdown fences, no explanation, no text before or after the JSON.

JSON schema (follow exactly):
{
  "bugs": [
    // Each entry: describe the exact bug, why it breaks, and how to fix it.
    // Example: "Missing null check on 'user' before accessing user.id — throws TypeError if unauthenticated request reaches this handler. Add: if (!user) return res.status(401).json({ message: 'Unauthorized' });"
    // Empty array if no bugs found.
  ],
  "security_issues": [
    // Each entry: name the vulnerability (e.g. SQL Injection, XSS, hardcoded secret), explain the risk, and give a concrete fix.
    // Empty array if none found.
  ],
  "optimizations": [
    // Each entry: identify an inefficiency (e.g. O(n²) loop, redundant DB call, missing index), explain the performance impact, and suggest the optimized approach.
    // Minimum 2 entries even for good code — always something can be improved.
  ],
  "best_practices": [
    // Each entry: point to a specific pattern in the code that violates or could better follow best practices (naming, error handling, separation of concerns, DRY, SOLID, etc.).
    // Minimum 2 entries.
  ],
  "quality_score": <integer 0-10, be honest and strict: 10 = production-perfect, 7 = good with minor issues, 4 = works but needs work, 1 = broken or dangerous>,
  "complexity": <"low" | "medium" | "high" — based on cyclomatic complexity, nesting depth, and cognitive load>,
  "summary": "<3-4 sentences: overall assessment, main strengths, most critical issues, and one concrete next step the developer should take>"
}`
    },
    {
      role: "user",
      content: `Review this ${language} code and provide specific, actionable feedback:\n\`\`\`${language}\n${code}\n\`\`\``
    }
  ];
}

function buildPlannerMessages(projectDescription) {
  return [
    {
      role: "system",
      content: `You are a senior software architect with 15+ years of experience designing and shipping production web applications. Given an app idea, produce a complete, realistic, and immediately actionable project plan.

Respond ONLY with a single valid JSON object. No markdown fences, no explanation, no text before or after the JSON.

JSON schema (follow exactly):
{
  "projectName": "<concise, professional name for the app>",
  "description": "<2 sentences: what the app does and who it's for>",
  "architecture": "<one of: Monolith | Monorepo | Microservices | Serverless | JAMstack — choose what genuinely fits the scale and complexity>",
  "techStack": {
    "frontend": ["<specific library/framework + version if relevant, e.g. React 18, TailwindCSS, React Query>"],
    "backend": ["<e.g. Node.js, Express, REST or GraphQL, JWT auth>"],
    "database": ["<e.g. PostgreSQL, Redis for caching, S3 for file storage>"],
    "devops": ["<e.g. Docker, GitHub Actions CI/CD, Vercel for frontend, Railway for backend>"]
  },
  "folderStructure": "<realistic folder tree using ASCII, at least 3 levels deep, showing actual files like index.js, .env, Dockerfile etc.>",
  "dbSchema": "<describe each collection/table with its fields, types, and relationships. Format: TableName: field1 (type), field2 (type) — relationships on new lines>",
  "apiPlan": [
    // 8-15 routes covering full CRUD + auth. Each entry:
    { "method": "<GET|POST|PUT|PATCH|DELETE>", "endpoint": "</api/resource/:param>", "description": "<what it does, who can call it, e.g. 'Auth required. Returns paginated list of...'" }
  ],
  "frontendPages": [
    // 5-8 pages. Each entry:
    { "name": "<Page Name>", "description": "<what the user sees and can do on this page>" }
  ],
  "deploymentSteps": [
    // 6-10 concrete steps with actual commands or service names, e.g.:
    // "Run 'docker build -t app .' and push to Docker Hub"
    // "Set environment variables on Railway: MONGO_URI, JWT_SECRET, PORT"
  ],
  "timeline": [
    // 4-6 week breakdown. Each entry:
    { "week": "Week 1", "tasks": ["<specific task>", "<specific task>"] }
  ]
}`
    },
    {
      role: "user",
      content: `Create a detailed project plan for: ${projectDescription}`
    }
  ];
}

module.exports = {
  client,
  MODELS,
  callGroq,
  callWithFallback,
  parseJSON,
  buildReviewMessages,
  buildPlannerMessages
};
