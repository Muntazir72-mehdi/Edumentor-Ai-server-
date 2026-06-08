const sendResponse = require("../../utils/sendResponse");
const aiService = require("./ai.service");
const Concept = require("../Concept/concept.model");

/**
 * AI CONTROLLER: The brain that connects our Features to the Gemini AI.
 */

/**
 * ASK QUESTION (USED BY FEATURE 4 & FEATURE 8):
 * 1. Takes user input (text or voice-to-text)
 * 2. Calls Gemini AI to get a structured explanation
 * 3. Saves the explanation into MongoDB for history tracking
 */
const askQuestion = async (req, res, next) => {
  try {
    // Extract data from the HTTP Request Body
    // conversationHistory allows the AI to "remember" previous chat turns
    const { question, difficulty, conversationHistory } = req.body;
    
    if (!question) {
      return res.status(400).json({
        success: false,
        message: "Question is required",
      });
    }

    // conversationHistory is an optional array of {role, content} objects
    const history = Array.isArray(conversationHistory) ? conversationHistory : [];

    /**
     * STEP 1: CALL AI SERVICE
     * We send the user's question to the Gemini API logic.
     */
    const result = await aiService.generateExplanation(question, difficulty, history);
    console.log("DEBUG BACKEND: AI Result generated for topic:", question);

    /**
     * STEP 2: AUTO-SAVE TO DATABASE
     * Every time a user asks a question, we save the result.
     * This is how the "Recent Concepts" list is built.
     */
    let savedConcept;
    try {
      savedConcept = await Concept.create({
        topic: result.question || question,
        subject: result.subject || "General",
        difficultyLevel: result.difficulty || difficulty || "beginner",
        explanation: result.explanation,
        steps: Array.isArray(result.steps) ? result.steps : [],
        realLifeExample: result.realLifeExample || "",
        analogy: result.analogy || "",
        keyPoints: Array.isArray(result.keyPoints) ? result.keyPoints : [],
        funFact: result.funFact || "",
        commonMisconception: result.commonMisconception || "",
        followUpQuestions: Array.isArray(result.followUpQuestions) ? result.followUpQuestions : [],
      });
      console.log("DEBUG BACKEND: Concept saved to DB with ID:", savedConcept._id);
    } catch (dbError) {
      console.error("Warning: Failed to save concept to DB:", dbError.message);
      // We don't fail the whole request just because the DB save failed
    }

    /**
     * STEP 3: RETURN RESPONSE
     * We send the structured AI data + the New MongoDB ID back to the frontend.
     */
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Explanation generated successfully!",
      data: {
        ...result,
        _id: savedConcept?._id,
        topic: result.question || question,
        difficultyLevel: result.difficulty || difficulty || "beginner",
        createdAt: savedConcept?.createdAt || new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ANALYZE CODE: Separate endpoint for technical code reviews.
 */
const analyzeCode = async (req, res, next) => {
  try {
    const { code, language, difficulty } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Code is required",
      });
    }

    const result = await aiService.analyzeCode(code, language, difficulty);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Code analyzed successfully!",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  askQuestion,
  analyzeCode,
};
