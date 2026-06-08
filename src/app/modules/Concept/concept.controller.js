// sendResponse is a utility function to send a consistent JSON response
const sendResponse = require("../../utils/sendResponse");
// The Mongoose model we defined for Concepts
const Concept = require("./concept.model");

/**
 * GET HISTORY: Fetches the most recent concepts saved by the AI.
 * Used for the "Recent Concepts" sidebar.
 */
const getHistory = async (req, res, next) => {
  try {
    const concepts = await Concept.find()
      .sort({ createdAt: -1 }) // Sort by date: -1 means newest first (descending)
      .limit(20)               // Only take the last 20 records
      .select("-__v");          // Exclude the version key (__v) from the result

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Concept history fetched successfully",
      data: concepts,
    });
  } catch (error) {
    // Passes any error to the Global Error Handler module
    next(error);
  }
};

/**
 * GET CONCEPT BY ID: Fetches a single specific concept document.
 */
const getConceptById = async (req, res, next) => {
  try {
    const { id } = req.params; // Get the ID from the URL (e.g., /api/v1/concepts/65f...)
    const concept = await Concept.findById(id).select("-__v");

    if (!concept) {
      return res.status(404).json({
        success: false,
        message: "Concept not found",
      });
    }

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Concept fetched successfully",
      data: concept,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * UPDATE CONCEPT: Allows updating specific fields (like userNote).
 */
const updateConcept = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userNote } = req.body; // Extract userNote from the request body

    const updates = {};
    if (typeof userNote === "string") updates.userNote = userNote.trim();

    // Check if there is anything to actually update
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update (userNote allowed)",
      });
    }

    // findByIdAndUpdate: finds the record and applies changes in one step
    // { new: true } tells Mongoose to return the record AFTER it was updated
    const concept = await Concept.findByIdAndUpdate(id, { $set: updates }, { new: true }).select("-__v");

    if (!concept) {
      return res.status(404).json({ success: false, message: "Concept not found" });
    }

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Concept updated successfully",
      data: concept,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE CONCEPT: Permanently removes a concept from the history.
 */
const deleteConcept = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Concept.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Concept not found",
      });
    }

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Concept deleted successfully",
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

// Exporting functions so routes can call them
module.exports = {
  getHistory,
  getConceptById,
  updateConcept,
  deleteConcept,
};
