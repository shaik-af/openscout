import { useOutletContext } from "react-router-dom"
import { API_BASE_URL } from "./services/api.js";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getClientId } from './clientId'
import useContributions from './hooks/useContributions.js'
import './App.css'

const LANGUAGES = [
  'JavaScript', 'Java', 'HTML', 'CSS', 'Python', 'C++'
]

const EXPERIENCES = [
  'Beginner', 'Intermediate', 'Advanced'
]

const INTERESTS = [
  'Frontend', 'Backend', 'Full Stack', 'Open Source'
]

const DIFFICULTIES = [
  'Beginner',
  'Beginner → Intermediate',
  'Intermediate',
]

const CONTRIBUTION_METRICS = [
  { key: 'total', label: 'Tracked' },
  { key: 'interested', label: 'Interested' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'merged', label: 'Merged' },
]

const SKILL_SYMBOLS = {
  JavaScript: 'JS',
  Java: 'JV',
  HTML: 'H5',
  CSS: 'CSS',
  Python: 'PY',
  'C++': 'C++',
}

// =============================================
// PROFILE ICONS
// =============================================

function ProfileIcon({ name, size = 20 }) {
  const paths = {
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    code: (
      <>
        <path d="m8 6-6 6 6 6" />
        <path d="m16 6 6 6-6 6" />
        <path d="m14 4-4 16" />
      </>
    ),
    edit: (
      <>
        <path d="m15 5 4 4" />
        <path d="m4 20 4-1 12-12-4-4L4 15z" />
      </>
    ),
    target: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
      </>
    ),
    activity: (
      <path d="M2 12h5l3-8 4 16 3-8h5" />
    ),
    check: (
      <path d="m5 12 4 4L19 6" />
    ),
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

// =============================================
// CONTRIBUTION SUMMARY
// =============================================

function ProfileContributionSummary() {
  const {
    counts,
    isLoaded,
    isLoading,
    error,
    refreshContributions,
  } = useContributions()

  return (
    <section className="os-profile-panel">
      <header className="os-profile-panel-heading">
        <div className="os-profile-panel-icon">
          <ProfileIcon name="activity" />
        </div>

        <div>
          <h2>Contribution Summary</h2>
          <p>A snapshot of your tracked open-source work.</p>
        </div>
      </header>

      {error ? (
        <div className="os-profile-summary-state" role="alert">
          <p>Unable to load contribution statistics.</p>

          <button
            type="button"
            className="os-profile-secondary-button"
            disabled={isLoading}
            onClick={() => {
              refreshContributions().catch(() => {})
            }}
          >
            Try Again
          </button>
        </div>
      ) : !isLoaded ? (
        <div className="os-profile-summary-state" role="status">
          Loading contribution statistics...
        </div>
      ) : (
        <div
          className="os-profile-metrics"
          aria-busy={isLoading}
        >
          {CONTRIBUTION_METRICS.map(metric => (
            <div
              key={metric.key}
              className={
                `os-profile-metric os-profile-metric--${metric.key}`
              }
            >
              <strong>{counts[metric.key]}</strong>
              <span>{metric.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="os-profile-summary-footer">
        <p>Contribution statuses are managed by you.</p>

        <Link
          to="/contributions"
          className="os-profile-dashboard-link"
        >
          View Full Contribution Dashboard →
        </Link>
      </div>
    </section>
  )
}

// =============================================
// RETURNING USER PROFILE DASHBOARD
// =============================================


// =============================================
// DAILY INSPIRATION
// =============================================

const INSPIRATION_QUOTES = [
  "Every small commit builds a massive open-source legacy. Your code helps developers worldwide!",
  "You don't need to know everything to contribute. Start small, learn, and keep building.",
  "Great developers are not born knowing everything. They become great by staying curious.",
  "Behind every great open-source project are people who decided to make a difference.",
  "Progress is built one issue, one pull request, and one commit at a time.",
  "Your first contribution doesn't have to be perfect. It just has to be a beginning.",
  "Every bug you solve makes the path easier for someone else.",
  "The code you share today could inspire the developer of tomorrow.",
  "Don't wait until you feel ready. Contributing is how you become ready.",
  "Small improvements, made consistently, create extraordinary software.",
  "Every challenge you debug is another opportunity to grow.",
  "Open source is proof that collaboration can turn individual ideas into collective impact.",
  "Write code with curiosity, contribute with kindness, and build with purpose.",
  "Your learning journey is just as valuable as the software you create.",
  "Even a single line of documentation can make someone's day easier.",
  "Keep showing up. Every contribution is a step toward becoming a better developer.",
  "The best way to understand a project is to become part of its story.",
  "You are not just fixing issues. You are helping build something bigger than yourself.",
  "Celebrate the small wins. They are the foundations of meaningful progress.",
  "Stay curious, embrace challenges, and never underestimate the power of your first commit.",
]

const INSPIRATION_DURATION = 8

function DailyInspiration() {
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(
    INSPIRATION_DURATION
  )

  const [manuallyPaused] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
  )

  const paused = manuallyPaused

  useEffect(() => {
    if (paused) return undefined

    const timer = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        setQuoteIndex(
          current =>
            (current + 1) % INSPIRATION_QUOTES.length
        )

        setSecondsLeft(INSPIRATION_DURATION)
      } else {
        setSecondsLeft(current => current - 1)
      }
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [paused, secondsLeft])

  function selectQuote(index) {
    const total = INSPIRATION_QUOTES.length

    setQuoteIndex((index + total) % total)
    setSecondsLeft(INSPIRATION_DURATION)
  }

  const visibleDots = 5

  const dotStart = Math.min(
    Math.max(quoteIndex - 2, 0),
    INSPIRATION_QUOTES.length - visibleDots
  )

  return (
    <section
      className="os-inspiration-card"
      aria-label="Daily inspiration"
      
    >
      <div
        className="os-inspiration-ambient"
        aria-hidden="true"
      />

      <div
        className="os-inspiration-particles"
        aria-hidden="true"
      >
        {Array.from({ length: 8 }, (_, index) => (
          <span key={index} />
        ))}
      </div>

      <div className="os-inspiration-content">

        <div className="os-inspiration-header">

          <span className="os-inspiration-label">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z" />
            </svg>

            Daily Inspiration
          </span>

          

        </div>

        <div
          className="os-inspiration-quote-area"
          aria-live={manuallyPaused ? 'polite' : 'off'}
        >
          <blockquote
            key={quoteIndex}
            className="os-inspiration-quote"
          >
            &ldquo;{INSPIRATION_QUOTES[quoteIndex]}&rdquo;
          </blockquote>
        </div>

        <div className="os-inspiration-footer">

          <div className="os-inspiration-status">
            <span className="os-inspiration-status-dot" />
            <span>Keep building!</span>
          </div>

          <div className="os-inspiration-controls">

            <button
              type="button"
              className="os-inspiration-arrow"
              aria-label="Previous quote"
              onClick={() => selectQuote(quoteIndex - 1)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <div className="os-inspiration-dots">
              {Array.from(
                { length: visibleDots },
                (_, offset) => {
                  const index = dotStart + offset

                  return (
                    <button
                      key={index}
                      type="button"
                      className={
                        `os-inspiration-dot ${
                          quoteIndex === index
                            ? 'is-active'
                            : ''
                        }`
                      }
                      aria-label={`Show quote ${index + 1}`}
                      aria-current={
                        quoteIndex === index
                          ? 'true'
                          : undefined
                      }
                      onClick={() => selectQuote(index)}
                    />
                  )
                }
              )}
            </div>

            <button
              type="button"
              className="os-inspiration-arrow"
              aria-label="Next quote"
              onClick={() => selectQuote(quoteIndex + 1)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

          </div>

        </div>

      </div>

      

    </section>
  )
}

function ProfileDashboard({
  languages,
  experience,
  interests,
  preferredDifficulty,
  weeklyHours,
  alreadyContributed,
  successMessage,
  onEdit,
}) {
  return (
    <main className="os-profile-dashboard">

      <header className="os-profile-heading">
        <div className="os-profile-heading-row">
          <h1>Your Developer Profile</h1>

          <span className="os-profile-ready-badge">
            <ProfileIcon name="check" size={14} />
            Profile Ready
          </span>
        </div>

        <p className="os-profile-subtitle">
          Manage your skills, interests and preferences for
          discovering open-source contributions.
        </p>
      </header>

      {successMessage && (
        <p className="success-message" role="status">
          {successMessage}
        </p>
      )}

      <div className="os-profile-layout">

        {/* LEFT: DEVELOPER OVERVIEW */}

        <div className="os-profile-sidebar">
          <aside className="os-profile-panel os-profile-identity">

          <div className="os-profile-identity-header">
            <div className="os-profile-avatar">
              <ProfileIcon name="user" size={32} />
            </div>

            <div>
              <h2>Developer Profile</h2>
              <p>OpenScout Contributor</p>
            </div>
          </div>

          <span className="os-profile-ready-badge">
            <span className="os-profile-status-dot" />
            Ready for Contributions
          </span>

          <p className="os-profile-bio">
            Your personalized developer profile helps OpenScout
            find issues matched to your skills and interests.
          </p>

          <div className="os-profile-divider" />

          <dl className="os-profile-facts">

            <div>
              <dt>Availability</dt>
              <dd className="os-profile-availability">
                <ProfileIcon name="clock" size={16} />
                {weeklyHours} hours / week
              </dd>
            </div>

            <div>
              <dt>Experience Level</dt>
              <dd>{experience}</dd>
            </div>

            <div>
              <dt>Preferred Difficulty</dt>
              <dd>{preferredDifficulty}</dd>
            </div>

            <div>
              <dt>Previous Contributions</dt>
              <dd>
                {alreadyContributed === true
                  ? 'Yes'
                  : alreadyContributed === false
                    ? 'No'
                    : 'Not specified'}
              </dd>
            </div>

          </dl>

          <div className="os-profile-identity-actions">

            <button
              type="button"
              className="os-profile-edit-button"
              onClick={onEdit}
            >
              <ProfileIcon name="edit" size={17} />
              Edit Profile →
            </button>

            

          </div>

        </aside>

          <DailyInspiration />

        </div>


        {/* RIGHT: PROFILE DETAILS */}

        <div className="os-profile-content">

          {/* TECHNICAL SKILL STACK */}

          <section className="os-profile-panel">

            <header className="os-profile-panel-heading">
              <div className="os-profile-panel-icon">
                <ProfileIcon name="code" />
              </div>

              <div>
                <h2>Technical Skill Stack</h2>
                <p>
                  Your selected programming languages
                  and areas of interest.
                </p>
              </div>
            </header>

            <div className="os-profile-skill-group">
              <h3>Programming Skills</h3>

              <div className="os-profile-chips">
                {languages.length > 0 ? (
                  languages.map(language => (
                    <span
                      className="os-profile-skill-chip"
                      key={language}
                    >
                      <span
                        className="os-profile-skill-symbol"
                        data-language={language}
                        aria-hidden="true"
                      >
                        {SKILL_SYMBOLS[language] || '•'}
                      </span>

                      {language}
                    </span>
                  ))
                ) : (
                  <p>No programming skills selected.</p>
                )}
              </div>
            </div>

            <div className="os-profile-skill-group">
              <h3>Development Interests</h3>

              <div className="os-profile-chips">
                {interests.length > 0 ? (
                  interests.map(interest => (
                    <span
                      className="os-profile-interest-chip"
                      key={interest}
                    >
                      {interest}
                    </span>
                  ))
                ) : (
                  <p>No interests selected.</p>
                )}
              </div>
            </div>

          </section>

          {/* MATCHING PREFERENCES */}

          <section className="os-profile-panel">

            <header className="os-profile-panel-heading">
              <div className="os-profile-panel-icon">
                <ProfileIcon name="target" />
              </div>

              <div>
                <h2>Matching Preferences</h2>
                <p>
                  Preferences used to personalize issue discovery.
                </p>
              </div>
            </header>

            <dl className="os-profile-preferences">

              <div>
                <dt>Preferred Difficulty</dt>
                <dd>{preferredDifficulty}</dd>
                <p>Your selected issue difficulty.</p>
              </div>

              <div>
                <dt>Experience Level</dt>
                <dd>{experience}</dd>
                <p>Your current development experience.</p>
              </div>

              <div>
                <dt>Weekly Commitment</dt>
                <dd>{weeklyHours} hours / week</dd>
                <p>Time available for contributions.</p>
              </div>

              <div>
                <dt>Target Domains</dt>
                <dd>
                  {interests.join(', ') || 'Not specified'}
                </dd>
                <p>Your preferred development areas.</p>
              </div>

            </dl>

          </section>

          <ProfileContributionSummary />

        </div>

      </div>

    </main>
  )
}

// =============================================
// PROFILE APPLICATION
// =============================================

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const fromStartup = location.state?.fromStartup === true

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

  const [profileStatus, setProfileStatus] = useState('checking')
  const setProfileReady = useOutletContext()

  useEffect(() => {
    setProfileReady?.(profileStatus === 'returning')
  }, [profileStatus, setProfileReady])
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [checkAttempt, setCheckAttempt] = useState(0)

  // Check existing profile

  useEffect(() => {
    let cancelled = false

    async function checkExistingProfile() {
      try {
        setProfileStatus('checking')
        setApiError('')

        const userId = getClientId()

        const response = await fetch(
          `${API_BASE_URL}/profile?userId=${encodeURIComponent(userId)}`
        )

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

        setLanguages(profile.languages || [])
        setExperience(profile.experience || '')
        setInterests(profile.interests || [])

        setPreferredDifficulty(
          profile.preferred_difficulty || ''
        )

        setWeeklyHours(
          String(profile.weekly_hours ?? '')
        )

        setAlreadyContributed(
          typeof profile.already_contributed === 'boolean'
            ? profile.already_contributed
            : null
        )

        setProfileStatus('returning')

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

  useEffect(() => {
    if (fromStartup && profileStatus === 'returning') {
      navigate('/discover', { replace: true })
    }
  }, [fromStartup, profileStatus, navigate])


  function toggleSelection(value, current, setter) {
    setter(
      current.includes(value)
        ? current.filter(item => item !== value)
        : [...current, value]
    )
  }

  // =============================================
  // PROFILE VALIDATION AND SAVING
  // =============================================

  async function handleSubmit(event) {
    event.preventDefault()

    const newErrors = {}

    if (languages.length === 0) {
      newErrors.languages =
        'Please select at least one programming skill.'
    }

    if (!EXPERIENCES.includes(experience)) {
      newErrors.experience =
        'Please select your experience level.'
    }

    if (interests.length === 0) {
      newErrors.interests =
        'Please select at least one interest.'
    }

    if (!DIFFICULTIES.includes(preferredDifficulty)) {
      newErrors.preferredDifficulty =
        'Please select a valid difficulty.'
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
      newErrors.alreadyContributed =
        'Please select Yes or No.'
    }

    setErrors(newErrors)
    setApiError('')
    setSuccessMessage('')

    if (Object.keys(newErrors).length > 0) {
      return
    }

    const profileData = {
      userId: getClientId(),
      languages,
      experience,
      interests,
      preferred_difficulty: preferredDifficulty,
      weekly_hours: hours,
      already_contributed: alreadyContributed,
    }

    try {
      setIsSaving(true)

      const userId = profileData.userId

      const checkResponse = await fetch(
        `${API_BASE_URL}/profile?userId=${encodeURIComponent(userId)}`
      )

      let method

      if (checkResponse.ok) {
        method = 'PUT'
      } else if (checkResponse.status === 404) {
        method = 'POST'
      } else {
        throw new Error('Unable to check existing profile.')
      }

      const saveResponse = await fetch(
        method === 'POST'
          ? `${API_BASE_URL}/profile`
          : `${API_BASE_URL}/profile?userId=${encodeURIComponent(userId)}`,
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

      const result = await saveResponse.json()

      if (!saveResponse.ok) {
        throw new Error(
          result.error || 'Failed to save profile.'
        )
      }


      if (method === 'POST' || profileStatus === 'onboarding') {
        setProfileReady?.(true)
        navigate('/discover', { replace: true })
        return
      }

      setSuccessMessage('Profile saved successfully!')
      setProfileStatus('returning')
      setIsEditingProfile(false)

    } catch (error) {
      console.error('Profile saving error:', error)

      setApiError(
        error.message || 'Something went wrong.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  // =============================================
  // LOADING STATE
  // =============================================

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

  // =============================================
  // ERROR STATE
  // =============================================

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

  // =============================================
  // RETURNING USER DASHBOARD
  // =============================================

  if (
    profileStatus === 'returning' &&
    !isEditingProfile
  ) {
    return (
      <ProfileDashboard
        languages={languages}
        experience={experience}
        interests={interests}
        preferredDifficulty={preferredDifficulty}
        weeklyHours={weeklyHours}
        alreadyContributed={alreadyContributed}
        successMessage={successMessage}
        onEdit={() => {
          setSuccessMessage('')
          setIsEditingProfile(true)
        }}
      />
    )
  }

  // =============================================
  // EXISTING ONBOARDING / EDIT PROFILE FORM
  // =============================================

  return (
    <main className="onboarding-page">
      <section className="onboarding-card">

                {isEditingProfile && (
          <button
            type="button"
            className="os-page-back-link"
            disabled={isSaving}
            onClick={() => {
              setErrors({})
              setApiError('')
              setSuccessMessage('')
              setProfileStatus('checking')
              setIsEditingProfile(false)
              setCheckAttempt(previous => previous + 1)
            }}
          >
            {'\u2190'} Back to Profile
          </button>
        )}

        <header className="intro">
          <p className="eyebrow">OPENSCOUT</p>
          <h1>
            {isEditingProfile
              ? 'Edit Your Developer Profile'
              : 'Build your Open Source Profile'}
          </h1>

          <p className="subtitle">
            Tell us about your skills and interests so OpenScout
            can find contributions that fit you.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate>

          {/* PROGRAMMING SKILLS */}

          <section className="form-section skills-section">

            <h2>Programming Skills</h2>

            <p className="section-description">
              Select the technologies you are comfortable working with.
            </p>

            <div className="option-grid skills-grid">

              {LANGUAGES.map(language => (
                <label
                  className="checkbox-option"
                  key={language}
                >
                  <input
                    type="checkbox"
                    checked={languages.includes(language)}
                    onChange={() =>
                      toggleSelection(
                        language,
                        languages,
                        setLanguages
                      )
                    }
                  />

                  <span>{language}</span>
                </label>
              ))}

            </div>

            {errors.languages && (
              <p className="field-error">
                {errors.languages}
              </p>
            )}

          </section>

          <div className="details-grid">

            {/* EXPERIENCE LEVEL */}

            <section className="form-section">

              <h2>Experience Level</h2>

              <p className="section-description">
                How would you describe your experience?
              </p>

              <div className="option-list">

                {EXPERIENCES.map(level => (
                  <label
                    className="radio-option"
                    key={level}
                  >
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
                <p className="field-error">
                  {errors.experience}
                </p>
              )}

            </section>

            {/* INTERESTS */}

            <section className="form-section">

              <h2>Interests</h2>

              <p className="section-description">
                What areas of open source interest you?
              </p>

              <div className="option-grid interests-grid">

                {INTERESTS.map(interest => (
                  <label
                    className="checkbox-option"
                    key={interest}
                  >
                    <input
                      type="checkbox"
                      checked={interests.includes(interest)}
                      onChange={() =>
                        toggleSelection(
                          interest,
                          interests,
                          setInterests
                        )
                      }
                    />

                    <span>{interest}</span>
                  </label>
                ))}

              </div>

              {errors.interests && (
                <p className="field-error">
                  {errors.interests}
                </p>
              )}

            </section>

            {/* PREFERRED DIFFICULTY */}

            <section className="form-section">

              <h2>Preferred Difficulty</h2>

              <select
                value={preferredDifficulty}
                onChange={event =>
                  setPreferredDifficulty(event.target.value)
                }
                required
              >
                <option value="">
                  Select a difficulty
                </option>

                {DIFFICULTIES.map(difficulty => (
                  <option
                    key={difficulty}
                    value={difficulty}
                  >
                    {difficulty}
                  </option>
                ))}
              </select>

              {errors.preferredDifficulty && (
                <p className="field-error">
                  {errors.preferredDifficulty}
                </p>
              )}

            </section>

            {/* WEEKLY AVAILABILITY */}

            <section className="form-section">

              <h2>Weekly Availability</h2>

              <div className="hours-input">

                <input
                  type="number"
                  min="1"
                  max="168"
                  required
                  value={weeklyHours}
                  onChange={event =>
                    setWeeklyHours(event.target.value)
                  }
                  placeholder="5"
                />

                <span>hours / week</span>

              </div>

              {errors.weeklyHours && (
                <p className="field-error">
                  {errors.weeklyHours}
                </p>
              )}

            </section>

          </div>

          {/* PREVIOUS CONTRIBUTIONS */}

          <section className="form-section contribution-section">

            <h2>Previous Contributions</h2>

            <div className="option-list">

              <label className="radio-option">
                <input
                  type="radio"
                  name="alreadyContributed"
                  checked={alreadyContributed === true}
                  onChange={() =>
                    setAlreadyContributed(true)
                  }
                  required
                />

                <span>Yes</span>
              </label>

              <label className="radio-option">
                <input
                  type="radio"
                  name="alreadyContributed"
                  checked={alreadyContributed === false}
                  onChange={() =>
                    setAlreadyContributed(false)
                  }
                />

                <span>No</span>
              </label>

            </div>

            {errors.alreadyContributed && (
              <p className="field-error">
                {errors.alreadyContributed}
              </p>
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
            {isSaving
              ? 'Saving Profile...'
              : 'Save Profile →'}
          </button>

        </form>

      </section>
    </main>
  )
}

export default App