// src/server/digestApi.ts
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

// src/utils/mapCurrentsNews.ts
var DAY_MS = 24 * 60 * 60 * 1e3;

// src/server/requestLimits.ts
var NEWS_CACHE_TTL_MS = 5 * 60 * 1e3;

// src/server/digestApi.ts
var digestResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    executiveSummary: {
      type: SchemaType.STRING,
      description: "A 2-3 sentence executive briefing of the most important developments across the provided articles."
    },
    items: {
      type: SchemaType.ARRAY,
      description: "Ranked list of articles scored by importance.",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          articleId: {
            type: SchemaType.STRING,
            description: "The exact ID of the article being evaluated."
          },
          relevanceScore: {
            type: SchemaType.NUMBER,
            description: "Importance score from 0 to 100 where 100 is most critical."
          },
          aiReason: {
            type: SchemaType.STRING,
            description: "One concise sentence explaining why this story matters to a general reader."
          }
        },
        required: ["articleId", "relevanceScore", "aiReason"]
      }
    }
  },
  required: ["executiveSummary", "items"]
};
function readServerApiKeys(sources) {
  const pick = (name) => {
    for (const source of sources) {
      const value = source[name];
      if (value) {
        return value;
      }
    }
    return "";
  };
  return {
    currentsApiKey: pick("CURRENTS_API_KEY"),
    geminiApiKey: pick("GEMINI_API_KEY")
  };
}
function missingServerKeyNames(keys) {
  const missing = [];
  if (!keys.currentsApiKey) {
    missing.push("CURRENTS_API_KEY");
  }
  if (!keys.geminiApiKey) {
    missing.push("GEMINI_API_KEY");
  }
  return missing;
}
function handleHealth(keys) {
  if (missingServerKeyNames(keys).length > 0) {
    return { status: 503, body: { status: "not_configured" } };
  }
  return { status: 200, body: { status: "ok" } };
}
function jsonResponse(result) {
  return Response.json(result.body, { status: result.status });
}

// src/server/functionHttp.ts
function sendResult(result, response) {
  if (response && typeof response.end === "function") {
    response.statusCode = result.status;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(result.body));
    return void 0;
  }
  return jsonResponse(result);
}

// server/routes/health.ts
async function handler(request, response) {
  if (request.method !== "GET") {
    return sendResult({ status: 405, body: { message: "Method not allowed" } }, response);
  }
  return sendResult(handleHealth(readServerApiKeys([process.env])), response);
}
export {
  handler as default
};
