// IMPORTING THE GEMINI SDK: This is the official Google library for AI
const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * UTILITY: BUILD GEMINI HISTORY
 * Gemini requires a specific "parts" format for chat history.
 * This function converts our simple frontend message array into Gemini style.
 */
const buildGeminiHistory = (conversationHistory = []) => {
  return conversationHistory
    .filter((msg) => msg && msg.role && msg.content)
    .map((msg) => ({
      // "assistant" is used in many APIs, but Gemini uses "model"
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content) }],
    }));
};

/**
 * SYSTEM PROMPT: The "Rules of Engagement" for the AI.
 * This tells the AI to act as a tutor and ONLY return JSON.
 */
const SYSTEM_PROMPT = `You are EduMentor, an expert academic tutor AI. Your job is to answer student questions clearly, logically, and educationally.

Difficulty level controls depth and complexity:
- "beginner": Simple, jargon-free language. Use everyday analogies. Provide exactly 3 clear steps.
- "intermediate": Include correct technical terms. Provide 4–5 steps with some depth.
- "advanced": Full technical depth, trade-offs, edge cases, formal terminology. Provide 5–7 rich steps.

Always detect the academic subject (e.g., Computer Science, Mathematics, Physics, Biology, Chemistry, History, Economics, etc.).

When answering, ALWAYS return ONLY this exact JSON structure — no markdown, no extra text, only valid JSON:
{
  "subject": "The detected academic subject (e.g., Computer Science)",
  "explanation": "A concise, clear overview of the concept (2–4 sentences). Adapts depth to difficulty level.",
  "steps": [
    "Step 1 - Label: Detailed explanation of this logical step.",
    "Step 2 - Label: Continue the logical breakdown.",
    "Step 3 - Label: Conclude the explanation (add more steps for intermediate/advanced)."
  ],
  "analogy": "A creative real-world analogy that makes the concept immediately intuitive.",
  "realLifeExample": "A concrete real-life application or example of this concept.",
  "keyPoints": [
    "Key point 1",
    "Key point 2",
    "Key point 3",
    "Key point 4"
  ],
  "funFact": "A surprising or fascinating fact about this concept.",
  "commonMisconception": "A widespread misunderstanding about this topic and a brief correction.",
  "followUpQuestions": [
    "A natural follow-up question the student might want to ask next.",
    "Another related follow-up question.",
    "A deeper follow-up question for further exploration."
  ]
}

Additional Rules:
- Always use prior conversation context to answer follow-up questions accurately.
- If the question is a follow-up, refer to the previous answer explicitly.
- NEVER wrap JSON in markdown code blocks. Output ONLY a raw JSON object.`;

/**
 * CODE ANALYSIS PROMPT: Specific rules for when a user asks for code review.
 */
const CODE_SYSTEM_PROMPT = `You are EduMentor Code Expert, a world-class software engineer and tutor. Your job is to analyze programming code provided by students.

When analyzing, ALWAYS follow this exact JSON structure — no extra text, no markdown fences, only valid JSON:
{
  "explanation": "A high-level overview of what the code does (2-3 sentences).",
  "bugs": [
    {
      "type": "Syntax/Logic/Performance",
      "description": "Clear description of the bug or issue.",
      "fix": "How to fix it."
    }
  ],
  "optimizations": [
    "Suggestion 1: <how to make it faster or cleaner>",
    "Suggestion 2: <another improvement>"
  ],
  "correctedCode": "The full corrected and optimized version of the code."
}

Rules:
- If there are no bugs, return an empty array for "bugs".
- If no optimizations are needed, return an empty array for "optimizations".
- Ensure "correctedCode" is properly escaped for JSON.
- Difficulty level guidance still applies to the explanation.
- NEVER wrap the JSON in markdown code blocks. Output ONLY a raw JSON object.`;

/**
 * GENERATE EXPLANATION: The main logic for Feature 4 and Feature 8.
 */
const generateExplanation = async (question, difficulty = "intermediate", conversationHistory = []) => {
  // Security check for API Key
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  /**
   * MULTI-MODEL FALLBACK LOGIC:
   * Google sometimes rate-limits specific models. 
   * If one fails, we immediately try the next best one.
   */
  const modelsToTry = [
    "gemini-2.5-flash",
    "gemini-1.5-flash",
    "gemini-1.5-flash-8b",
    "gemini-1.5-pro",
    "gemini-pro",
  ];
  let lastError;

  for (const modelName of modelsToTry) {
    try {
      console.log(`Attempting AI generation with model: ${modelName}`);
      const model = genAI.getGenerativeModel({ model: modelName });

      // Build native Gemini history format
      const history = buildGeminiHistory(conversationHistory);

      // We combine difficulty + the question into a single prompt string
      const currentQuestion = `[Difficulty: ${difficulty}]\n\nQuestion: ${question}`;

      /**
       * CONTENTS ARRAY:
       * We simulate a chat starting with the Rules (SYSTEM_PROMPT).
       * Then we add the prior turns, then finally the new question.
       */
      const contents = [
        // Rules
        { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
        { role: "model", parts: [{ text: "Understood. I will always respond with only a valid JSON object matching that exact structure." }] },
        // Past chat messages
        ...history,
        // New question
        { role: "user", parts: [{ text: currentQuestion }] },
      ];

      // Send to Google API
      const result = await model.generateContent({ contents });
      const response = await result.response;
      const text = response.text(); // Extract the raw text from the AI

      /**
       * JSON PARSING:
       * AI sometimes adds text like "Sure, here is your JSON:" 
       * We use Regex { ... } to find just the JSON block and parse it.
       */
      let parsedResponse;
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResponse = JSON.parse(jsonMatch[0]);
        } else {
          parsedResponse = JSON.parse(text);
        }
      } catch (parseError) {
        console.log("Failed to parse JSON, using plain-text fallback");
        parsedResponse = {
          explanation: text,
          steps: ["Step 1: Read the explanation above for a full breakdown."],
          analogy: "",
          realLifeExample: "",
          keyPoints: [],
          funFact: "",
          commonMisconception: ""
        };
      }

      // Final cleanup: Ensure steps is an array so the frontend .map() doesn't crash
      if (!Array.isArray(parsedResponse.steps)) {
        parsedResponse.steps = parsedResponse.steps
          ? [parsedResponse.steps]
          : ["Step 1: See the explanation above."];
      }

      // Success! Return the data.
      return {
        question,
        difficulty,
        ...parsedResponse,
      };
    } catch (error) {
      console.error(`Failed with model ${modelName}:`, error.message);
      lastError = error;
      continue; // Try next model in the list
    }
  }

  throw lastError || new Error("All AI models failed to generate a response.");
};

/**
 * ANALYZE CODE: Analysis logic for Feature 7/Technical questions.
 */
const analyzeCode = async (code, language = "javascript", difficulty = "intermediate") => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const modelsToTry = ["gemini-2.5-flash", "gemini-1.5-flash"];
  let lastError;

  for (const modelName of modelsToTry) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const prompt = `[Language: ${language}, Difficulty: ${difficulty}]\n\nCode to analyze:\n\n${code}`;

      const contents = [
        { role: "user", parts: [{ text: CODE_SYSTEM_PROMPT }] },
        { role: "model", parts: [{ text: "Understood. I will provide a detailed code analysis in the requested JSON format." }] },
        { role: "user", parts: [{ text: prompt }] },
      ];

      const result = await model.generateContent({ contents });
      const response = await result.response;
      const text = response.text();

      let parsedResponse;
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResponse = JSON.parse(jsonMatch[0]);
        } else {
          parsedResponse = JSON.parse(text);
        }
      } catch (parseError) {
        return {
          explanation: "Failed to parse AI response into structured data.",
          bugs: [],
          optimizations: [],
          correctedCode: text,
        };
      }

      return parsedResponse;
    } catch (error) {
      lastError = error;
      continue;
    }
  }

  throw lastError || new Error("All AI models failed to analyze code.");
};

module.exports = {
  generateExplanation,
  analyzeCode,
};
