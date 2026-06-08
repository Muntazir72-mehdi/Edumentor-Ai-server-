const mongoose = require("mongoose");

/**
 * FEATURE 16: GOAL TRACKING SCHEMA
 * This model stores the specific targets set by the user.
 */
const goalSchema = new mongoose.Schema(
  {
    // The name of the goal (e.g., "Master JavaScript")
    title: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["daily", "weekly"],
      required: true,
      default: "daily",
    },

    // How many minutes the user wants to spend on this goal
    targetDuration: {
      type: Number,
      required: true,
    },
    // How many minutes have actually been completed
    progressDuration: {
      type: Number,
      default: 0,
    },
    // Status is calculated AUTOMATICALLY (see pre-save hook below)
    status: {
      type: String,
      enum: ["Not Started", "In Progress", "Completed"],
      default: "Not Started",
    },
  },
  {
    timestamps: true,
  }
);
//delete goal 
goalSchema.methods.removeGoal = async function () {
  return this.remove();
};
/**
 * PRE-SAVE HOOK: AUTOMATIC STATUS CALCULATOR
 * This function runs exactly before the Goal is saved to the DB.
 * It compares progressDuration against targetDuration to set the perfect status.
 */
goalSchema.pre("save", function (next) {
  // If progress is 0, it's not started
  if (this.progressDuration === 0) {
    this.status = "Not Started";
  }
  // If progress reachers or exceeds target, mark as completed
  else if (this.progressDuration >= this.targetDuration) {
    this.status = "Completed";
  }
  // Otherwise, it must be in progress
  else {
    this.status = "In Progress";
  }
  next();
});

const Goal = mongoose.model("Goal", goalSchema);

module.exports = Goal;
