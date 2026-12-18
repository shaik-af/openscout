import * as profileService from "../services/profileService.js";

const ALLOWED_LANGUAGES = [
  "JavaScript",
  "Java",
  "HTML",
  "CSS",
  "Python",
  "C++"
];

const ALLOWED_EXPERIENCE = [
  "Beginner",
  "Intermediate",
  "Advanced"
];

const ALLOWED_INTERESTS = [
  "Frontend",
  "Backend",
  "Full Stack",
  "Open Source"
];

const ALLOWED_DIFFICULTIES = [
  "Beginner",
  "Beginner → Intermediate",
  "Intermediate"
];

function validateProfileData(profileData) {
  const {
    languages,
    experience,
    interests,
    preferred_difficulty,
    weekly_hours,
    already_contributed
  } = profileData;

  if (
    !Array.isArray(languages) ||
    languages.length === 0 ||
    languages.some((language) => !ALLOWED_LANGUAGES.includes(language))
  ) {
    return "Invalid programming language selection";
  }

  if (!ALLOWED_EXPERIENCE.includes(experience)) {
    return "Invalid experience level";
  }

  if (
    !Array.isArray(interests) ||
    interests.length === 0 ||
    interests.some((interest) => !ALLOWED_INTERESTS.includes(interest))
  ) {
    return "Invalid interest selection";
  }

  if (!ALLOWED_DIFFICULTIES.includes(preferred_difficulty)) {
    return "Invalid preferred difficulty";
  }

  if (
    typeof weekly_hours !== "number" ||
    !Number.isFinite(weekly_hours) ||
    weekly_hours < 1 ||
    weekly_hours > 168
  ) {
    return "weekly_hours must be a number between 1 and 168";
  }

  if (typeof already_contributed !== "boolean") {
    return "already_contributed must be true or false";
  }

  return null;
}




async function getProfile(req, res) {
  try {
    const { userId } = req.query;

    if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return res.status(400).json({
        error: "userId is required"
      });
    }

    const profile = await profileService.getProfile(userId);

    if (!profile) {
      return res.status(404).json({
        error: "Profile not found",
        onboardingRequired: true
      });
    }

    res.status(200).json({
      profile
    });
  } catch (error) {
    console.error("Get profile error:", error);

    res.status(500).json({
      error: "Failed to retrieve profile"
    });
  }
}

async function createProfile(req, res) {
  try {
    const { userId } = req.body;

    if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return res.status(400).json({
        error: "userId is required"
      });
    }

    const {
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    } = req.body;

    if (
      !languages ||
      !experience ||
      !interests ||
      !preferred_difficulty ||
      weekly_hours === undefined ||
      already_contributed === undefined
    ) {
      return res.status(400).json({
        error: "All profile fields are required"
      });
    }

    const validationError = validateProfileData({
  languages,
  experience,
  interests,
  preferred_difficulty,
  weekly_hours,
  already_contributed
});

if (validationError) {
  return res.status(400).json({
    error: validationError
  });
}

    const profile = await profileService.createProfile(userId, {
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    });

    res.status(201).json({
      profile
    });
  } catch (error) {
    console.error("Create profile error:", error);

    res.status(500).json({
      error: "Failed to create profile"
    });
  }
}

async function updateProfile(req, res) {
  try {
    const { userId } = req.query;

    if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return res.status(400).json({
        error: "userId is required"
      });
    }

    const {
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    } = req.body;

    if (
      !languages ||
      !experience ||
      !interests ||
      !preferred_difficulty ||
      weekly_hours === undefined ||
      already_contributed === undefined
    ) {
      return res.status(400).json({
        error: "All profile fields are required"
      });
    }

    const validationError = validateProfileData({
  languages,
  experience,
  interests,
  preferred_difficulty,
  weekly_hours,
  already_contributed
});

if (validationError) {
  return res.status(400).json({
    error: validationError
  });
}

    const profile = await profileService.saveProfile(userId, {
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    });

    if (!profile) {
      return res.status(404).json({
        error: "Profile not found",
        onboardingRequired: true
      });
    }

    res.status(200).json({
      profile
    });
  } catch (error) {
    console.error("Update profile error:", error);

    res.status(500).json({
      error: "Failed to update profile"
    });
  }
}

export {
  getProfile,
  createProfile,
  updateProfile
};