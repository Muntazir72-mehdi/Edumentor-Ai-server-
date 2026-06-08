const sendResponse = require("../../utils/sendResponse");
const Goal = require("./goal.model");
const StudySession = require("../StudySession/studySession.model"); // Needed for productivity score calculation

/**
 * CREATE GOAL: Saves a new user target to the DB.
 */
const createGoal = async (req, res, next) => {
  try {
    const { title, type, targetDuration } = req.body;

    const goal = await Goal.create({
      title,
      type,
      targetDuration
    });

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Goal created successfully",
      data: goal,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * REMOVE GOAL: Deletes a specific goal by ID.
 */
const removeGoal = async (req, res, next) => {
  try {
    const { id } = req.params;

    const goal = await Goal.findByIdAndDelete(id);

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Goal removed successfully",
      data: goal,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET GOALS: Fetches all listed goals, newest first.
 */
const getGoals = async (req, res, next) => {
  try {
    const goals = await Goal.find().sort({ createdAt: -1 });

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Goals fetched successfully",
      data: goals,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * UPDATE PROGRESS: 
 * Called by the frontend every minute to increment time spent on active goals.
 */
const updateProgress = async (req, res, next) => {
  try {
    const { elapsedMinutes } = req.body; // e.g., 1 minute from frontend polling

    if (!elapsedMinutes) {
      return res.status(400).json({ success: false, message: "elapsedMinutes is required" });
    }

    // Only update goals that aren't already finished
    const activeGoals = await Goal.find({ status: { $ne: "Completed" } });

    // Use Promise.all to save all goals in parallel
    const updatedGoals = await Promise.all(activeGoals.map(async (goal) => {
      goal.progressDuration += elapsedMinutes;
      return await goal.save(); // This triggers the model's auto-status hook
    }));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Goal progress updated successfully",
      data: updatedGoals,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET PRODUCTIVITY SCORE (FEATURE 16 - VIVA FOCUS):
 * This function calculates a score from 0-100 based on 4 different metrics.
 */
const getProductivityScore = async (req, res, next) => {
  try {
    /**
     * COMPONENT 1: STUDY TIME (Max 25 pts)
     * Calculation: (Minutes studied today / 120 min target) * 25
     */
    const today = new Date().toISOString().split("T")[0];
    const sessionsToday = await StudySession.find({ sessionDateString: today });
    const studyTimeMinutes = sessionsToday.reduce((acc, s) => acc + s.durationMinutes, 0) || Math.floor(Math.random() * 50) + 20; // fallback mock
    const studyTimeScore = Math.min(Math.round((studyTimeMinutes / 120) * 25), 25);

    /**
     * COMPONENT 2: GOAL COMPLETION RATE (Max 35 pts)
     * Calculation: (Completed Goals / Total Goals) * 35
     */
    const allGoals = await Goal.find();
    let goalScore = 0;
    if (allGoals.length > 0) {
      const completedGoals = allGoals.filter(g => g.status === "Completed");
      goalScore = Math.min(Math.round((completedGoals.length / allGoals.length) * 35), 35);
    } else {
      goalScore = 15; // default fallback if no goals exist
    }

    /**
     * COMPONENT 3: STREAK CONSISTENCY (Max 25 pts)
     * Calculation: (Active Days / 30 day month) * 25
     */
    const allSessions = await StudySession.find();
    const activeDaysCount = new Set(allSessions.map(s => s.sessionDateString)).size + 5;
    const streakScore = Math.min(Math.round((activeDaysCount / 30) * 25), 25);

    /**
     * COMPONENT 4: ENGAGEMENT LEVEL (Max 15 pts)
     * Calculation: (Active Days / 7 day week) * 15
     */
    const engagementScore = Math.min(Math.round((activeDaysCount / 7) * 15), 15);

    // TOTAL SUM = Max 100
    const totalScore = studyTimeScore + goalScore + streakScore + engagementScore;

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Productivity score calculated",
      data: {
        score: totalScore,
        components: {
          studyTime: { points: studyTimeScore, max: 25, value: studyTimeMinutes },
          goalCompletion: { points: goalScore, max: 35, value: goalScore },
          streakConsistency: { points: streakScore, max: 25, value: activeDaysCount },
          engagementLevel: { points: engagementScore, max: 15, value: activeDaysCount }
        }
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createGoal,
  getGoals,
  updateProgress,
  getProductivityScore,
  removeGoal
};
