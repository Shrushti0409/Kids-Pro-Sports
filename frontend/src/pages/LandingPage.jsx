import {
  ArrowDownRight,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Dumbbell,
  Menu,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import './LandingPage.css'

const navigation = [
  { href: '#about', label: 'About' },
  { href: '#programs', label: 'Sports programs' },
  { href: '#why-us', label: 'Why Kids Pro' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#contact', label: 'Contact' },
]

const features = [
  {
    icon: Dumbbell,
    title: 'Organised sports programs',
    description: 'Explore the active sports and courses managed by the academy.',
  },
  {
    icon: UsersRound,
    title: 'Structured batches',
    description: 'Courses and training groups are organised in batches.',
  },
  {
    icon: CalendarCheck2,
    title: 'Attendance tracking',
    description: 'Attendance records help the academy keep each session organised.',
  },
  {
    icon: Building2,
    title: 'Branch-based management',
    description: 'Programs and student records can be managed across active branches.',
  },
  {
    icon: CircleDollarSign,
    title: 'Clear fee records',
    description: 'The academy can maintain student fee records and payment history.',
  },
  {
    icon: ClipboardList,
    title: 'Enquiry to admission',
    description: 'Enquiries can be followed through to a student admission record.',
  },
]

const workflow = [
  {
    icon: ClipboardList,
    number: '01',
    title: 'Make an enquiry',
    description: 'Share your child’s details and the sport they are interested in.',
  },
  {
    icon: UsersRound,
    number: '02',
    title: 'Admission record',
    description: 'The academy follows up and records a student admission.',
  },
  {
    icon: Dumbbell,
    number: '03',
    title: 'Choose a course & batch',
    description: 'A sport, course, branch and training batch are organised.',
  },
  {
    icon: CalendarCheck2,
    number: '04',
    title: 'Training & attendance',
    description: 'Student attendance is recorded as part of academy management.',
  },
  {
    icon: CircleDollarSign,
    number: '05',
    title: 'Fee records',
    description: 'Fees and payments are maintained in the student record.',
  },
]

const sportPhotos = [
  'photo-1517466787929-bc90951d0974',
  'photo-1531415074968-036ba1b575da',
  'photo-1546519638-68e109498ffc',
  'photo-1595435934249-5df7ed86e1c0',
  'photo-1626224583764-f87db24ac4ea',
  'photo-1530549387789-4c1017266635',
]

const initialForm = {
  parent_name: '',
  contact_number: '',
  email: '',
  student_name: '',
  sport_id: '',
  branch_id: '',
  notes: '',
}

const currentYear = new Date().getFullYear()

function photoForSport(sport, index) {
  const name = sport.name.toLowerCase()
  if (/football|soccer/.test(name)) return sportPhotos[0]
  if (/cricket/.test(name)) return sportPhotos[1]
  if (/basketball/.test(name)) return sportPhotos[2]
  if (/tennis/.test(name)) return sportPhotos[3]
  if (/badminton/.test(name)) return sportPhotos[4]
  if (/swim/.test(name)) return sportPhotos[5]
  return sportPhotos[index % sportPhotos.length]
}

function localDate() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function scrollToContact() {
  document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
}

export default function LandingPage() {
  const [sports, setSports] = useState([])
  const [branches, setBranches] = useState([])
  const [catalogErrors, setCatalogErrors] = useState({})
  const [menuOpen, setMenuOpen] = useState(false)
  const [form, setForm] = useState(initialForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true

    async function loadCatalog(path) {
      const response = await api.get(path)
      const items = response.data?.data
      if (!Array.isArray(items)) {
        throw new Error('The server returned an invalid catalog response.')
      }
      return items
    }

    Promise.allSettled([
      loadCatalog('/public/sports'),
      loadCatalog('/public/branches'),
    ]).then(([sportsResult, branchesResult]) => {
      if (!active) return

      if (sportsResult.status === 'fulfilled') {
        setSports(sportsResult.value)
      } else {
        setCatalogErrors((current) => ({
          ...current,
          sports: getApiErrorMessage(sportsResult.reason, 'Sports could not be loaded.'),
        }))
      }

      if (branchesResult.status === 'fulfilled') {
        setBranches(branchesResult.value)
      } else {
        setCatalogErrors((current) => ({
          ...current,
          branches: getApiErrorMessage(branchesResult.reason, 'Branches could not be loaded.'),
        }))
      }
    })

    return () => {
      active = false
    }
  }, [])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
    setSubmitError('')
  }

  function askAboutSport(sportId) {
    setForm((current) => ({ ...current, sport_id: String(sportId) }))
    scrollToContact()
  }

  function askAboutBranch(branchId) {
    setForm((current) => ({ ...current, branch_id: String(branchId) }))
    scrollToContact()
  }

  async function submitEnquiry(event) {
    event.preventDefault()
    setFieldErrors({})
    setSubmitError('')
    setSubmitSuccess('')
    setIsSubmitting(true)

    try {
      const response = await api.post('/public/enquiries', {
        ...form,
        email: form.email.trim() || null,
        sport_id: form.sport_id || null,
        branch_id: form.branch_id || null,
        enquiry_date: localDate(),
        notes: form.notes.trim() || null,
      })

      if (response.status !== 201 || response.data?.success !== true) {
        throw new Error('The server did not confirm that your enquiry was saved.')
      }

      setForm(initialForm)
      setSubmitSuccess('Thank you — your enquiry has been received. The academy team can follow up with you.')
    } catch (error) {
      setFieldErrors(error.response?.data?.errors || {})
      setSubmitError(
        getApiErrorMessage(error, 'We could not confirm that your enquiry was saved. Please try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-nav">
          <a aria-label="Kids Pro Sports Academy home" className="brand" href="#home">
            <span className="brand-mark"><Dumbbell aria-hidden="true" size={22} /></span>
            <span className="brand-name">KIDS PRO <span>SPORTS ACADEMY</span></span>
          </a>

          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <nav aria-label="Main navigation" className={`landing-links${menuOpen ? ' is-open' : ''}`}>
            {navigation.map((item) => (
              <a href={item.href} key={item.href} onClick={() => setMenuOpen(false)}>
                {item.label}
              </a>
            ))}
            <Link className="nav-login" onClick={() => setMenuOpen(false)} to="/login">
              Login <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section aria-labelledby="hero-title" className="hero-section" id="home">
          <div className="landing-container hero-layout">
            <div className="hero-copy">
              <p className="eyebrow"><span /> GROW THROUGH SPORT</p>
              <h1 id="hero-title">BUILDING STRONGER, HEALTHIER <em>&amp; CONFIDENT KIDS</em></h1>
              <p className="hero-description">
                Welcome to Kids Pro Sports Academy — a place where young talent develops
                through sports, discipline, teamwork, and confidence.
              </p>
              <div className="hero-actions">
                <a className="button button-lime" href="#programs">
                  Explore sports <ArrowDownRight aria-hidden="true" size={18} />
                </a>
                <a className="button button-outline" href="#contact">
                  Enquire now <ArrowRight aria-hidden="true" size={17} />
                </a>
              </div>
              <div className="hero-note">
                <span className="hero-note-icon"><CheckCircle2 aria-hidden="true" size={18} /></span>
                <span>A welcoming start to your child’s sports journey</span>
              </div>
            </div>
            <div className="hero-visual">
              <img
                alt="Young athletes enjoying a team sports practice"
                className="hero-image"
                fetchPriority="high"
                src="https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=1200&q=85"
              />
              <div className="hero-image-shade" />
              <div className="hero-caption">
                <span className="caption-icon"><Dumbbell aria-hidden="true" size={20} /></span>
                <span><strong>Move with purpose.</strong><small>Grow with confidence.</small></span>
              </div>
              <div className="hero-stamp">PLAY<br /><span>GROW</span><br />BELONG</div>
            </div>
          </div>
          <div className="hero-bottom">
            <div className="landing-container hero-bottom-inner">
              <span>SPORTS FOR GROWING MINDS &amp; BODIES</span>
              <a href="#about">DISCOVER KIDS PRO <ArrowRight aria-hidden="true" size={15} /></a>
            </div>
          </div>
        </section>

        <section className="about-section section-pad" id="about">
          <div className="landing-container about-layout">
            <div className="about-image-wrap">
              <img
                alt="Children learning team sports during a supervised practice"
                loading="lazy"
                src="https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=1000&q=80"
              />
              <span className="about-image-label">SPORT • DISCIPLINE • TEAMWORK</span>
              <span className="about-number">01<span>/ ABOUT</span></span>
            </div>
            <div className="about-copy">
              <p className="eyebrow eyebrow-dark">OUR PURPOSE</p>
              <h2>More than a game.<br /><em>A place to grow.</em></h2>
              <p>
                Kids Pro Sports Academy encourages children to take part in sport and
                discover what they can do. We bring organised sports training and
                thoughtful academy management together to support fitness, discipline,
                confidence, and teamwork.
              </p>
              <a className="text-link" href="#how-it-works">
                See how it works <ArrowRight aria-hidden="true" size={17} />
              </a>
              <div className="purpose-tags" aria-label="Academy values">
                <span>Physical fitness</span><span>Discipline</span><span>Teamwork</span>
              </div>
            </div>
          </div>
        </section>

        <section className="programs-section section-pad" id="programs">
          <div className="landing-container">
            <div className="section-heading">
              <div>
                <p className="eyebrow eyebrow-dark">FIND THEIR GAME</p>
                <h2>Sports <em>programs</em></h2>
              </div>
              <p>Every child’s journey starts somewhere. Explore the sports currently offered by the academy.</p>
            </div>
            {catalogErrors.sports && (
              <p className="catalog-alert" role="alert">{catalogErrors.sports}</p>
            )}
            {!catalogErrors.sports && sports.length === 0 && (
              <div className="empty-catalog">
                <Dumbbell aria-hidden="true" size={24} />
                <p>Sports programs will appear here when the academy adds active sports.</p>
              </div>
            )}
            {sports.length > 0 && (
              <div className="sports-grid">
                {sports.map((sport, index) => (
                  <article className="sport-card" key={sport.id}>
                    <div className="sport-photo">
                      <img
                        alt={`Young athletes training for ${sport.name}`}
                        loading="lazy"
                        src={`https://images.unsplash.com/${photoForSport(sport, index)}?auto=format&fit=crop&w=720&q=75`}
                      />
                      <span className="sport-number">{String(index + 1).padStart(2, '0')}</span>
                    </div>
                    <div className="sport-card-content">
                      <div>
                        <p className="sport-kicker">ACADEMY SPORT</p>
                        <h3>{sport.name}</h3>
                        <p className="sport-description">
                          {sport.description || `Discover ${sport.name} training at Kids Pro Sports Academy.`}
                        </p>
                      </div>
                      <button className="sport-link" onClick={() => askAboutSport(sport.id)} type="button">
                        Ask about this sport <ArrowRight aria-hidden="true" size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="why-section section-pad" id="why-us">
          <div className="landing-container">
            <div className="section-heading why-heading">
              <div>
                <p className="eyebrow">THE KIDS PRO APPROACH</p>
                <h2>A good foundation<br />for <em>every next step.</em></h2>
              </div>
              <p>
                A considered approach to training, with the organisation that helps
                children and families get started.
              </p>
            </div>
            <div className="features-grid">
              {features.map(({ icon: Icon, title, description }, index) => (
                <article className="feature-card" key={title}>
                  <span className="feature-icon"><Icon aria-hidden="true" size={21} /></span>
                  <span className="feature-index">0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="workflow-section section-pad" id="how-it-works">
          <div className="landing-container">
            <div className="section-heading workflow-heading">
              <div>
                <p className="eyebrow eyebrow-dark">A CLEAR PATH FORWARD</p>
                <h2>How it <em>works</em></h2>
              </div>
              <p>From the first enquiry to the everyday details of training, each step has a place.</p>
            </div>
            <ol className="workflow-list">
              {workflow.map(({ icon: Icon, number, title, description }) => (
                <li className="workflow-step" key={number}>
                  <span className="workflow-icon"><Icon aria-hidden="true" size={20} /></span>
                  <span className="workflow-number">{number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
            <p className="workflow-note">
              <CheckCircle2 aria-hidden="true" size={16} />
              Our team will help guide you through the next steps after your enquiry.
            </p>
          </div>
        </section>

        {branches.length > 0 && (
          <section className="branches-section section-pad" id="branches">
            <div className="landing-container">
              <div className="section-heading">
                <div>
                  <p className="eyebrow eyebrow-dark">COME SAY HELLO</p>
                  <h2>Our <em>branches</em></h2>
                </div>
                <p>Find an active Kids Pro Sports Academy branch near you.</p>
              </div>
              {catalogErrors.branches && (
                <p className="catalog-alert" role="alert">{catalogErrors.branches}</p>
              )}
              <div className="branches-grid">
                {branches.map((branch) => (
                  <article className="branch-card" key={branch.id}>
                    <span className="branch-icon"><Building2 aria-hidden="true" size={21} /></span>
                    <h3>{branch.name}</h3>
                    {branch.address && <p>{branch.address}</p>}
                    {branch.contact_number && <a href={`tel:${branch.contact_number}`}>{branch.contact_number}</a>}
                    {branch.email && <a href={`mailto:${branch.email}`}>{branch.email}</a>}
                    <button className="text-link" onClick={() => askAboutBranch(branch.id)} type="button">
                      Enquire about this branch <ArrowRight aria-hidden="true" size={16} />
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="cta-section">
          <div className="landing-container cta-inner">
            <div>
              <p className="eyebrow">THE NEXT MOVE IS YOURS</p>
              <h2>GIVE YOUR CHILD THE OPPORTUNITY TO <em>GROW THROUGH SPORTS.</em></h2>
              <p>Start your child’s sports journey with Kids Pro Sports Academy.</p>
            </div>
            <a className="button button-lime" href="#contact">
              Enquire now <ArrowRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>

        <section className="contact-section section-pad" id="contact">
          <div className="landing-container contact-layout">
            <div className="contact-copy">
              <p className="eyebrow eyebrow-dark">LET’S GET STARTED</p>
              <h2>Tell us about<br /><em>your young athlete.</em></h2>
              <p>
                Interested in a program or have a question? Leave us a few details
                and the academy team can follow up.
              </p>
              <div className="contact-promise">
                <CheckCircle2 aria-hidden="true" size={18} />
                Your enquiry goes directly to the academy management system.
              </div>
            </div>
            <form className="enquiry-form" onSubmit={submitEnquiry}>
              <div className="form-heading">
                <span>ENQUIRY FORM</span>
                <p>Fields marked <b>*</b> are required.</p>
              </div>
              {submitError && <p className="form-message form-error" role="alert">{submitError}</p>}
              {submitSuccess && <p className="form-message form-success" role="status">{submitSuccess}</p>}
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="parent_name">Parent / visitor name <b>*</b></label>
                  <input autoComplete="name" id="parent_name" maxLength="255" name="parent_name" onChange={updateField} required value={form.parent_name} />
                  {fieldErrors.parent_name?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field">
                  <label htmlFor="contact_number">Mobile number <b>*</b></label>
                  <input autoComplete="tel" id="contact_number" maxLength="32" name="contact_number" onChange={updateField} required type="tel" value={form.contact_number} />
                  {fieldErrors.contact_number?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field">
                  <label htmlFor="email">Email address</label>
                  <input autoComplete="email" id="email" maxLength="255" name="email" onChange={updateField} type="email" value={form.email} />
                  {fieldErrors.email?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field">
                  <label htmlFor="student_name">Student name <b>*</b></label>
                  <input id="student_name" maxLength="255" name="student_name" onChange={updateField} required value={form.student_name} />
                  {fieldErrors.student_name?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field">
                  <label htmlFor="sport_id">Sport of interest</label>
                  <select id="sport_id" name="sport_id" onChange={updateField} value={form.sport_id}>
                    <option value="">Select a sport (optional)</option>
                    {sports.map((sport) => <option key={sport.id} value={sport.id}>{sport.name}</option>)}
                  </select>
                  {catalogErrors.sports && <span className="field-hint">Sport options are temporarily unavailable.</span>}
                  {fieldErrors.sport_id?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field">
                  <label htmlFor="branch_id">Preferred branch</label>
                  <select id="branch_id" name="branch_id" onChange={updateField} value={form.branch_id}>
                    <option value="">Select a branch (optional)</option>
                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                  {catalogErrors.branches && <span className="field-hint">Branch options are temporarily unavailable.</span>}
                  {fieldErrors.branch_id?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
                <div className="form-field form-field-wide">
                  <label htmlFor="notes">Message</label>
                  <textarea id="notes" maxLength="5000" name="notes" onChange={updateField} placeholder="What would you like to know?" rows="4" value={form.notes} />
                  {fieldErrors.notes?.map((message) => <span className="field-error" key={message}>{message}</span>)}
                </div>
              </div>
              <button className="button button-dark form-submit" disabled={isSubmitting} type="submit">
                {isSubmitting ? 'Sending enquiry…' : 'Send enquiry'}
                <ArrowRight aria-hidden="true" size={18} />
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container footer-main">
          <div className="footer-brand">
            <a className="brand brand-footer" href="#home">
              <span className="brand-mark"><Dumbbell aria-hidden="true" size={21} /></span>
              <span className="brand-name">KIDS PRO <span>SPORTS ACADEMY</span></span>
            </a>
            <p>Helping children discover the joy of sport, movement, and growing together.</p>
          </div>
          <div className="footer-links">
            <h2>EXPLORE</h2>
            <a href="#about">About the academy</a>
            <a href="#programs">Sports programs</a>
            <a href="#how-it-works">How it works</a>
            <a href="#contact">Contact us</a>
          </div>
          <div className="footer-links">
            <h2>ACADEMY</h2>
            <a href="#why-us">Why Kids Pro</a>
            {branches.length > 0 && <a href="#branches">Our branches</a>}
            <Link to="/login">Administrator login</Link>
            <a href="#contact">Enquire now</a>
            {branches.filter((branch) => branch.contact_number || branch.email).map((branch) => (
              <div className="footer-contact" key={branch.id}>
                <strong>{branch.name}</strong>
                {branch.contact_number && <a href={`tel:${branch.contact_number}`}>{branch.contact_number}</a>}
                {branch.email && <a href={`mailto:${branch.email}`}>{branch.email}</a>}
              </div>
            ))}
          </div>
        </div>
        <div className="landing-container footer-bottom">
          <span>© {currentYear} Kids Pro Sports Academy</span>
          <span>GROW THROUGH SPORT</span>
        </div>
      </footer>
    </div>
  )
}
