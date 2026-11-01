import pool from "../db/connection.js";

async function getProfile(userId) {
  const result = await pool.query(
    `
    SELECT
      id,
      user_id,
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed,
      created_at,
      updated_at
    FROM profiles
    WHERE user_id = $1
    LIMIT 1
    `,
    [userId]
  );

  return result.rows[0] || null;
}

async function createProfile(userId, profileData) {
  const {
    languages,
    experience,
    interests,
    preferred_difficulty,
    weekly_hours,
    already_contributed
  } = profileData;

  const result = await pool.query(
    `
    INSERT INTO profiles (
      user_id,
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING
      id,
      user_id,
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed,
      created_at,
      updated_at
    `,
    [
      userId,
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed
    ]
  );

  return result.rows[0];
}

async function saveProfile(userId, profileData) {
  const {
    languages,
    experience,
    interests,
    preferred_difficulty,
    weekly_hours,
    already_contributed
  } = profileData;

  const result = await pool.query(
    `
    UPDATE profiles
    SET
      languages = $1,
      experience = $2,
      interests = $3,
      preferred_difficulty = $4,
      weekly_hours = $5,
      already_contributed = $6,
      updated_at = NOW()
    WHERE user_id = $7
    RETURNING
      id,
      user_id,
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed,
      created_at,
      updated_at
    `,
    [
      languages,
      experience,
      interests,
      preferred_difficulty,
      weekly_hours,
      already_contributed,
      userId
    ]
  );

  return result.rows[0] || null;
}

export {
  getProfile,
  createProfile,
  saveProfile
};