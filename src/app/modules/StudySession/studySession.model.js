const mongoose = require("mongoose");

/**
 * FEATURE 15: LEARNING ANALYTICS SCHEMA
 * This tracks "Study Blocks" where the user is actively using the platform.
 */
const studySessionSchema = new mongoose.Schema(
  {
    // How many minutes the user has been on the site today
    durationMinutes: {
      type: Number,
      default: 0,
    },
    // The exact date/time the session started
    date: {
      type: Date,
      default: Date.now,
    },
    /**
     * sessionDateString: A special "Helper" field.
     * It stores "2024-03-25" instead of a full ISO date.
     * This makes it easy to "Group" data by day for charts.
     */
    sessionDateString: {
      type: String, // e.g., 'YYYY-MM-DD'
    },
    // Is the user still active or did they close the tab?
    status: {
      type: String,
      enum: ["Active", "Completed"],
      default: "Active",
    },
    // The topic the user was studying during this time
    topics: {
      type: [String],
      default: ["General"],
    },
  },
  {
    timestamps: true,
  }
);

/**
 * PRE-SAVE HOOK:
 * A "Middleman" function that runs automatically before the record is saved to DB.
 * It clips the time off the date to create the sessionDateString.
 */
studySessionSchema.pre("save", function (next) {
  if (this.date && !this.sessionDateString) {
    this.sessionDateString = this.date.toISOString().split("T")[0];
  }
  next();
});

const StudySession = mongoose.model("StudySession", studySessionSchema);

module.exports = StudySession;
