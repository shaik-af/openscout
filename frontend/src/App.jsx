
import { useState, useEffect } from 'react'
import { getClientId } from './clientId'
import './App.css'

const LANGUAGES = ['JavaScript', 'Java', 'HTML', 'CSS', 'Python', 'C++']
const EXPERIENCES = ['Beginner', 'Intermediate', 'Advanced']
const INTERESTS = ['Frontend', 'Backend', 'Full Stack', 'Open Source']
const DIFFICULTIES = [
  'Beginner',
  'Beginner → Intermediate',
  'Intermediate',
]

function App() {
  const [languages, setLanguages] = useState([])
  const [experience, setExperience] = useState('')
  const [interests, setInterests] = useState([])
  const [preferredDifficulty, setPreferredDifficulty] = useState('')
  const [weeklyHours, setWeeklyHours] = useState('')
  const [alreadyContributed, setAlreadyContributed] = useState(null)
  const [errors, setErrors] = useState({})
  
  const [isSaving, setIsSaving] = useState(false)
  const [apiError, setApiError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  // PART 11: First visit vs returning visit
const [profileStatus, setProfileStatus] = useState('checking')
const [isEditingProfile, setIsEditingProfile] = useState(false)
const [checkAttempt, setCheckAttempt] = useState(0)
// PART 11: Check profile automatically when OpenScout loads
useEffect(() => {
  let cancelled = false

  async function checkExistingProfile() {
    try {
      setProfileStatus('checking')
      setApiError('')

      const userId = getClientId()

      const response = await fetch(
        `http://localhost:5000/api/v1/profile?userId=${encodeURIComponent(userId)}`
      )

      // First-time visitor
      if (response.status === 404) {
        if (!cancelled) {
          setProfileStatus('onboarding')
        }
        return
      }

      if (!response.ok) {
        throw new Error('Unable to retrieve your profile.')
      }

      const result = await response.json()
      const profile = result.profile

      if (!profile) {
        throw new Error('Profile data was not returned.')
      }

      if (cancelled) return

      // Restore previously saved profile information
      setLanguages(profile.languages || [])
      setExperience(profile.experience || '')
      setInterests(profile.interests || [])
      setPreferredDifficulty(profile.preferred_difficulty || '')
      setWeeklyHours(String(profile.weekly_hours ?? ''))

      setAlreadyContributed(
        typeof profile.already_contributed === 'boolean'
          ? profile.already_contributed
          : null
      )

      setProfileStatus('returning')

      console.log('Returning user profile loaded:', profile)

    } catch (error) {
      if (!cancelled) {
        console.error('Profile loading error:', error)
        setApiError(error.message)
        setProfileStatus('error')
      }
    }
  }

  checkExistingProfile()

  return () => {
    cancelled = true
  }

}, [checkAttempt])
  function toggleSelection(value, current, setter) {
    setter(
      current.includes(value)
        ? current.filter(item => item !== value)
        : [...current, value]
    )
  }

async function handleSubmit(event) {
  event.preventDefault()

  // STEP 1: Frontend validation
  const newErrors = {}

  if (languages.length === 0) {
    newErrors.languages = 'Please select at least one programming skill.'
  }

  if (!EXPERIENCES.includes(experience)) {
    newErrors.experience = 'Please select your experience level.'
  }

  if (interests.length === 0) {
    newErrors.interests = 'Please select at least one interest.'
  }

  if (!DIFFICULTIES.includes(preferredDifficulty)) {
    newErrors.preferredDifficulty = 'Please select a valid difficulty.'
  }

  const hours = Number(weeklyHours)

  if (
    weeklyHours.trim() === '' ||
    !Number.isInteger(hours) ||
    hours < 1 ||
    hours > 168
  ) {
    newErrors.weeklyHours =
      'Enter a whole number between 1 and 168 hours.'
  }

  if (typeof alreadyContributed !== 'boolean') {
    newErrors.alreadyContributed = 'Please select Yes or No.'
  }

  setErrors(newErrors)
  setApiError('')
  setSuccessMessage('')

  // Stop if frontend validation fails
  if (Object.keys(newErrors).length > 0) {
    return
  }

  // STEP 2: Prepare profile data
  const profileData = {
    userId: getClientId(),
    languages,
    experience,
    interests,
    preferred_difficulty: preferredDifficulty,
    weekly_hours: hours,
    already_contributed: alreadyContributed,
  }

  // STEP 3: Send request to backend
  try {
    setIsSaving(true)

    const userId = profileData.userId

    // Check whether this user already has a profile
    const checkResponse = await fetch(
      `http://localhost:5000/api/v1/profile?userId=${encodeURIComponent(userId)}`
    )

    let method

    if (checkResponse.ok) {
      method = 'PUT'
    } else if (checkResponse.status === 404) {
      method = 'POST'
    } else {
      throw new Error('Unable to check existing profile.')
    }

    // STEP 4: Create or update profile
    const saveResponse = await fetch(
      method === 'POST'
        ? 'http://localhost:5000/api/v1/profile'
        : `http://localhost:5000/api/v1/profile?userId=${encodeURIComponent(userId)}`,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          method === 'POST'
            ? profileData
            : {
                languages,
                experience,
                interests,
                preferred_difficulty: preferredDifficulty,
                weekly_hours: hours,
                already_contributed: alreadyContributed,
              }
        ),
      }
    )

    // STEP 5: Handle backend response
    const result = await saveResponse.json()

    if (!saveResponse.ok) {
      throw new Error(result.error || 'Failed to save profile.')
    }

// STEP 6: Successful saving
console.log('Profile saved successfully:', result.profile)

setSuccessMessage('Profile saved successfully!')

// PART 11: Move to returning-user screen
setProfileStatus('returning')
setIsEditingProfile(false)

  } catch (error) {
    console.error('Profile saving error:', error)
    setApiError(error.message || 'Something went wrong.')
  } finally {
    setIsSaving(false)
  }
}

// PART 11: Show loading screen
if (profileStatus === 'checking') {
  return (
    <main className="onboarding-page">
      <section className="onboarding-card">
        <h1>OPENSCOUT</h1>
        <p>Checking your developer profile...</p>
      </section>
    </main>
  )
}

// PART 11: Show backend error
if (profileStatus === 'error') {
  return (
    <main className="onboarding-page">
      <section className="onboarding-card">
        <h1>Unable to load OpenScout</h1>

        <p className="field-error">{apiError}</p>

        <button
          className="save-profile-button"
          onClick={() => setCheckAttempt(prev => prev + 1)}
        >
          Retry →
        </button>
      </section>
    </main>
  )
}

// PART 11: Returning user screen
if (profileStatus === 'returning' && !isEditingProfile) {
  return (
    <main className="onboarding-page">
      <section className="onboarding-card">

        <header className="intro">
          <p className="eyebrow">OPENSCOUT</p>

          <h1>Your Profile Is Ready</h1>

          <p className="subtitle">
            Welcome back! Your developer profile has been loaded.
            You are ready to explore open-source contributions
            matched to your skills and interests.
          </p>
        </header>

        <section className="form-section">
          <h2>Your Developer Profile</h2>

          <p>Experience: {experience}</p>

          <p>Programming Skills: {languages.join(', ')}</p>

          <p>Interests: {interests.join(', ')}</p>

          <p>Preferred Difficulty: {preferredDifficulty}</p>

          <p>Weekly Availability: {weeklyHours} hours</p>
        </section>

        <button
          className="save-profile-button"
          type="button"
          onClick={() => setIsEditingProfile(true)}
        >
          Edit Profile →
        </button>

      </section>
    </main>
  )
}

  return (
    <main className="onboarding-page">
      <section className="onboarding-card">

        <header className="intro">
          <p className="eyebrow">OPENSCOUT</p>
          <h1>Build your Open Source Profile</h1>
          <p className="subtitle">
            Tell us about your skills and interests so OpenScout can find
            contributions that fit you.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate>

          {/* FULL WIDTH: PROGRAMMING SKILLS */}
          <section className="form-section skills-section">
            <h2>Programming Skills</h2>
            <p className="section-description">
              Select the technologies you are comfortable working with.
            </p>

            <div className="option-grid skills-grid">
              {LANGUAGES.map(language => (
                <label className="checkbox-option" key={language}>
                  <input
                    type="checkbox"
                    checked={languages.includes(language)}
                    onChange={() =>
                      toggleSelection(language, languages, setLanguages)
                    }
                  />
                  <span>{language}</span>
                </label>
              ))}
            </div>
            {errors.languages && (
            <p className="field-error">{errors.languages}</p>
            )}
          </section>

          {/* TWO-COLUMN SECTION */}
          <div className="details-grid">

            <section className="form-section">
              <h2>Experience Level</h2>
              <p className="section-description">
                How would you describe your experience?
              </p>

              <div className="option-list">
                {EXPERIENCES.map(level => (
                  <label className="radio-option" key={level}>
                    <input
                      type="radio"
                      name="experience"
                      value={level}
                      checked={experience === level}
                      onChange={() => setExperience(level)}
                    />
                    <span>{level}</span>
                  </label>
                ))}
              </div>
              {errors.experience && (
              <p className="field-error">{errors.experience}</p>
              )}
            </section>

            <section className="form-section">
              <h2>Interests</h2>
              <p className="section-description">
                What areas of open source interest you?
              </p>

              <div className="option-grid interests-grid">
                {INTERESTS.map(interest => (
                  <label className="checkbox-option" key={interest}>
                    <input
                      type="checkbox"
                      checked={interests.includes(interest)}
                      onChange={() =>
                        toggleSelection(interest, interests, setInterests)
                      }
                    />
                    <span>{interest}</span>
                  </label>
                ))}
              </div>
              {errors.interests && (
              <p className="field-error">{errors.interests}</p>
              )}
            </section>

            <section className="form-section">
              <h2>Preferred Difficulty</h2>

              <select
                value={preferredDifficulty}
                onChange={event =>
                  setPreferredDifficulty(event.target.value)
                }
                required
              >
                <option value="">Select a difficulty</option>
                {DIFFICULTIES.map(difficulty => (
                  <option key={difficulty} value={difficulty}>
                    {difficulty}
                  </option>
                ))}
              </select>
              {errors.preferredDifficulty && (
              <p className="field-error">{errors.preferredDifficulty}</p>
              )}
            </section>

            <section className="form-section">
              <h2>Weekly Availability</h2>

              <div className="hours-input">
                <input
                  type="number"
                  min="1"
                  max="168"
                  required
                  value={weeklyHours}
                  onChange={event => setWeeklyHours(event.target.value)}
                  placeholder="5"
                />
                <span>hours / week</span>
              </div>
              {errors.weeklyHours && (
              <p className="field-error">{errors.weeklyHours}</p>
              )}
            </section>

          </div>

          {/* FULL WIDTH: PREVIOUS CONTRIBUTIONS */}
          <section className="form-section contribution-section">
            <h2>Previous Contributions</h2>

            <div className="option-list">
              <label className="radio-option">
                <input
                  type="radio"
                  name="alreadyContributed"
                  checked={alreadyContributed === true}
                  onChange={() => setAlreadyContributed(true)}
                  required
                />
                <span>Yes</span>
              </label>

              <label className="radio-option">
                <input
                  type="radio"
                  name="alreadyContributed"
                  checked={alreadyContributed === false}
                  onChange={() => setAlreadyContributed(false)}
                />
                <span>No</span>
              </label>
            </div>
            {errors.alreadyContributed && (
            <p className="field-error">{errors.alreadyContributed}</p>
            )}
          </section>

          {apiError && (
          <p className="field-error" role="alert">
          {apiError}
          </p>
           )}

          {successMessage && (
          <p className="success-message" role="status">
          {successMessage}
          </p>
          )}

          <button
          className="save-profile-button"
          type="submit"
          disabled={isSaving}
          >
         {isSaving ? 'Saving Profile...' : 'Save Profile →'}
         </button>

        </form>
      </section>
    </main>
  )
}

export default App
