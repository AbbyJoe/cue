# CUE - AI Interview Coach

## Product Requirements Document & Engineering Blueprint

**Document status:** Living product specification (aligned with the shipped app)

**Product name:** Working title — CUE

**Product category:** AI-powered interview preparation and coaching

**Platform:** Web application

**Initial audience:** Technology and business professionals preparing for interviews

**Experience levels:** Entry-level, junior, mid-level, senior and leadership

**Core technology:** Nuxt 3, Vue 3, TypeScript, Supabase, ElevenLabs and xAI (Grok)

**Out of scope for now:** Code-assessment interviews that ingest a GitHub repository or live preview URL.

---

# 1. Product Overview

## 1.1 Product vision

Build an AI-powered interview preparation platform that helps people become better at handling professional interviews through structured learning, realistic voice-based mock interviews and personalised feedback.

The platform should provide an environment where candidates can practise interviews across different professional roles, experience levels and interview categories.

Users should be able to start practising immediately by selecting their professional role and experience level. Those preparing for a specific job opportunity can optionally upload their CV and provide the job description to make their preparation more relevant.

The goal is to simulate meaningful interview experiences, evaluate candidate responses and help users continuously improve their ability to demonstrate their knowledge, experience and professional value.

## 1.2 The problem

Many qualified professionals struggle during interviews, not necessarily because they lack the required knowledge or experience, but because they struggle to communicate their abilities effectively.

Common challenges include:

- Difficulty explaining technical concepts.
- Inability to structure interview responses.
- Poor communication of personal contributions and achievements.
- Difficulty answering situational and behavioural questions.
- Lack of understanding of what recruiters and hiring managers evaluate.
- Anxiety and nervousness during interviews.
- Limited access to realistic interview practice.
- Lack of useful feedback after interviews.
- Repeated mistakes across multiple interview experiences.

Most candidates prepare by reading interview questions, watching YouTube videos or memorising suggested answers.

These approaches provide information but don't necessarily develop interview competence.

## 1.3 Our solution

An interactive AI interview coach that allows candidates to learn interview techniques, participate in realistic voice-based mock interviews and receive detailed assessments of their responses.

The platform combines three core experiences:

**Learning:** Candidates learn interview expectations, answer frameworks, technical concepts and communication strategies.

**Practice:** Candidates participate in realistic voice conversations with an AI interviewer that asks relevant questions and adapts its follow-ups to their responses.

**Evaluation and coaching:** Candidates receive structured, evidence-based feedback, identify weaknesses and get personalised recommendations for improvement.

## 1.4 Product philosophy

> Don't teach people what to say. Teach them how to think, structure and communicate their answers.
> 

The product should help candidates develop genuine competence rather than memorise AI-generated responses.

## 1.5 Core product promise

**Practise interviews with AI. Become better at showing what you know, what you can do and the value you can bring to a team.**

---

# 2. Target Audience

## 2.1 Initial market

Professionals across technology and neighbouring business careers.

**Technology**

- Frontend, backend and full-stack engineering.
- Product management.
- Product design.
- Data analytics and data science.
- Quality assurance.
- DevOps and cloud.
- Cybersecurity.
- Technical project management.

**Business**

- Consulting.
- Marketing.
- Sales.
- Operations.
- Finance.
- Human resources.
- Customer success.
- General management.

The interview loop is the same for every role. Role-specific depth comes from the job description, the CV text and the interview category, not from a separate product per industry.

## 2.2 Experience levels

| Level | Preparation focus |
| --- | --- |
| Entry-level | Fundamentals, communication, projects and problem-solving |
| Junior | Practical skills, implementation and learning ability |
| Mid-level | Ownership, technical decisions and independent delivery |
| Senior | Architecture, trade-offs, mentoring and leadership |
| Lead / Principal | Strategy, technical direction, influence and organisational impact |

Question selection, difficulty, evaluation criteria and expected depth must adapt to the selected experience level.

## 2.3 Primary user personas

**Persona A: The beginner**

Has completed a degree, bootcamp or self-learning programme. Understands basic concepts but struggles to explain projects and answer interview questions.

**Persona B: The transitioning professional**

Has professional experience but is changing roles, specialisations or industries. Needs help positioning existing skills and identifying knowledge gaps.

**Persona C: The experienced professional**

Has several years of experience but struggles with senior-level interviews, system design, leadership questions and communicating technical decisions.

**Persona D: The returning candidate**

Has been away from interviewing for a while and needs to rebuild confidence, refresh knowledge and practise realistic interview scenarios.

**Persona E: The active job seeker**

Is currently applying for specific roles and wants to practise using the CV and job description submitted to prospective employers.

---

# 3. Core Product Modules

## 3.1 User onboarding and candidate profile

Candidates create a profile that establishes their preparation context.

Required capabilities:

- Registration and authentication.
- First and last name, collected at sign-up.
- Social sign-in with Google. LinkedIn is planned for a later release.
- Professional specialisation.
- Current experience level.
- Target role.
- Preferred interview categories.
- Preparation goals.
- Optional CV upload.
- Optional job description submission.

A user should not be required to upload a CV or job description to start practising.

The onboarding process should remain simple and avoid asking for information that isn't necessary to begin.

### Sign-up

The sign-up form asks for:

- First name (required).
- Last name (required).
- Email address.
- Password and confirmation.

Candidates can also sign up or log in with **Google**. **LinkedIn** is planned for a later release. Its button is shown disabled with a "Coming soon" label, and the rules below apply to it when it is turned on. No other social providers are planned.

- Both appear above the email form on the login and sign-up pages, with the same buttons on each.
- The first social sign-in creates the account. Later sign-ins log the candidate in.
- First and last name come from the provider (`given_name` and `family_name`) and can be edited in Settings. If the provider doesn't return a name, ask for it before the dashboard.
- If an email address is already registered with a password, link the social identity to that account rather than creating a duplicate.
- If the provider fails or the candidate cancels, return them to the page they came from with a short message, and leave the email form available.
- Use Supabase Auth providers `google` and `linkedin_oidc` (LinkedIn's OpenID Connect sign-in). After the redirect, `/auth/callback` finishes the session and copies the name into the profile.
- Sessions are stored in cookies (`@supabase/ssr`) so server-rendered pages can check access. `/dashboard` and `/interview` require a session. RLS still enforces data access.
- Google is asked to show its account chooser, so people who use more than one account can pick the right one.
- Log out ends the session on the current device only.

Email sign-up:

- Names are sent with the sign-up request and stored in `public.profiles` by a database trigger. The same trigger fills names for Google and LinkedIn accounts.
- With email confirmation on, the candidate sees "Check your inbox", with a resend option limited to once a minute. The link signs them in and opens the dashboard.
- If an email is already registered, sign-up says so and links to log in.
- Login gives separate, plain-language messages for a wrong email or password and for an unconfirmed email. An unconfirmed account can resend the link from the login page.
- Weak passwords rejected by Supabase are reported next to the password field.

Names accept letters from any language, spaces, hyphens and apostrophes, up to 50 characters each. The first name is used to address the candidate in the dashboard and in interview reports. Role, level and a CV are not requested at sign-up.

### Settings

Candidates manage their details from a single Settings page:

1. **Personal details:** first and last name, stored in `public.profiles`. Both are required and can be edited at any time.
2. **Preparation profile:** specialisation, experience level, target role, preparation goals and an optional job description.
3. **CV:** an optional upload area for the candidate's CV.

### Password reset

Candidates can request a reset link from `/auth/forgot-password`. The link signs them in through `/auth/callback` and opens `/auth/update-password` so they can choose a new password.

### CV upload

- Accepted formats: PDF, DOC and DOCX, up to 5 MB. Selectable text is extracted from PDF and DOCX. Old `.doc` files and scans may store without readable words.
- Candidates can drag and drop a file or browse for one.
- One current CV per profile. Uploading a new file replaces the current one.
- Candidates can remove their CV at any time. Practice works without one.
- Clear errors are shown for unsupported types, empty files and files over the limit.
- After upload, the CV is shown with its name, size and upload date, with options to replace or remove it.
- The CV is private to the candidate and is never shared with employers.
- On upload, the server extracts plain text (up to about 8000 characters) and stores it as `cv_text`. That text is what the interviewer and the post-call scorer can use. Structured CV analysis is roadmap, not current behaviour.
- Storage: profile CVs are kept in a private Supabase Storage bucket at `cvs/<user id>/cv.<ext>`. The app only ever shows them through signed links that expire after an hour.

## 3.2 Interview setup and personalisation

Candidates should be able to configure an interview before starting a session.

Initial configuration options:

- Professional role.
- Experience level.
- Interview category.
- Interview difficulty.
- Interview duration.
- Interviewer personality or style.

Interview categories in the product:

| Label | Value | Focus |
| --- | --- | --- |
| General and HR | `general` | Motivation, strengths, recruiter-style questions |
| Behavioural | `behavioural` | Past situations, decisions and outcomes |
| Role-specific | `technical` | Concepts, trade-offs and real situations from the role (not tech-only) |
| Leadership | `leadership` | Mentoring, direction and influence |
| Mixed | `mixed` | A blend of the above |

Difficulty options: Guided, Standard, Challenging, Extreme.

Duration options: 5, 10, 15, 20 and 30 minutes. The product may gate longer durations while validating demand; the default is 5 minutes.

Interviewer styles:

- Friendly recruiter.
- Specialist interviewer.
- Hiring manager.
- Challenging interviewer.
- Extreme interviewer.

These styles influence conversational behaviour, not the evaluation rubric.

## 3.3 Optional CV and job description personalisation

Candidates preparing for an actual job opportunity can provide additional information to make their practice more relevant.

### Current behaviour

Optional inputs:

- Profile CV (file + extracted text).
- Profile job description (plain text on Settings).
- Workspace goals and job description (when a workspace is open).
- Workspace CV text (optional; if empty, the interview uses the profile CV).

How personalisation works today:

- Extracted CV text and the job description are passed into the ElevenLabs session as dynamic variables, and again into the post-call scoring context.
- The live interviewer and the scorer treat empty fields as absent.
- There is no separate structured analysis of skills, gaps or claim lists yet.

Important principles:

- CV and job description uploads must remain optional.
- The AI should not limit questions to the submitted job description.
- General professional interview expectations must still inform question selection.
- The platform must not claim to know the actual questions a company will ask.
- The candidate should be able to review and update their interview context.

### Roadmap

Structured CV analysis, job-description analysis, company name / website / interview stage fields, and an explicit CV-versus-JD gap summary remain future work.

## 3.4 Learning centre

A structured learning experience that teaches candidates how to approach different interview scenarios.

### Shipped lessons

The learning centre currently includes a small foundational set:

- Tell me about yourself.
- Describe a difficult situation.
- Explain a concept from your work.
- Strengths and weaknesses.
- Mentoring and direction.

After an interview, the weakest score can point the candidate to one of these lessons.

### Roadmap content

A broader catalogue remains planned across behavioural, role-specific, recruitment/HR and leadership topics (for example salary expectations, failure, conflict, architecture, system design and strategic decision-making). Lesson completion tracking is also roadmap.

Each lesson should contain:

1. The purpose of the question.
2. What the interviewer is evaluating.
3. Common mistakes candidates make.
4. Recommended answer structures.
5. A good illustrative example.
6. A practice exercise.

The content should teach transferable principles rather than prescribe one perfect answer.

Frameworks such as STAR should be introduced where appropriate, particularly for behavioural questions, without forcing candidates into a rigid response format.

## 3.5 AI voice interviewer

This is the primary product experience and the main integration with ElevenLabs.

Candidates should be able to participate in natural, voice-based interview simulations.

Core capabilities:

- Natural spoken questions.
- Speech recognition.
- Voice synthesis.
- Conversational turn-taking.
- Contextual follow-up questions.
- Interruption handling.
- Interview timer.
- Live transcript.
- Ability to end an interview.
- Optional pause (mute and freeze the timer; the agent may still finish speaking).
- Session completion and transcript processing.

The interviewer should adapt questions based on previous responses.

Example:

**Question:** "How do you approach performance optimisation in a large Vue application?"

**Candidate:** "I usually start with lazy loading and caching."

**Follow-up:** "How would you determine whether lazy loading or caching would provide the greatest benefit in this particular situation?"

The agent should assess the depth of the answer before deciding what to ask next.

### Interviewer behaviour

The AI should:

- Maintain the context of the interview.
- Ask questions appropriate to the selected role and seniority.
- Ask relevant follow-up questions.
- Request clarification when answers are vague.
- Challenge unsupported claims where appropriate.
- Avoid revealing evaluation scores during a formal mock interview.
- Avoid giving coaching advice in the middle of a formal simulation.
- Maintain a natural and professional conversational flow.

## 3.6 Interview room and voice visualisation

The interview room should provide a clean, modern and immersive experience.

The primary visual focus should be an animated voice orb representing the AI interviewer.

The interface should communicate the state of the conversation through visual feedback.

### Voice orb states

| State | Visual behaviour |
| --- | --- |
| Idle | Gentle breathing animation |
| AI speaking | Expanding and contracting sound waves |
| User speaking | Waveform responds to microphone activity |
| AI processing | Subtle rotating or flowing animation |
| Connecting | Connection indicator or loading animation |
| Connection error | Clear warning and recovery option |

The animation should respond to actual audio activity or conversation events rather than run continuously without meaning.

### Interview room controls

Required controls:

- Microphone on/off.
- Camera on/off.
- End interview.
- Transcript visibility.
- Session timer.
- Connection / status indicator.

Pause is supported in the voice session layer and may be exposed in the room UI when it is reliable enough for candidates.

### Optional user video

The candidate should have the option to enable their webcam during the interview.

When enabled:

- The user's camera feed appears in a video tile.
- The video tile can be positioned alongside the AI voice visualisation.
- The user can turn the camera off at any point.
- The interview must remain fully functional without camera access.

The browser's native media APIs should handle camera access and local video display.

The initial MVP does not require a dedicated real-time video conferencing infrastructure.

There is no requirement for a live video feed of an AI avatar.

The voice orb remains the primary representation of the interviewer.

### Interview transcript

Candidates should be able to view the conversation transcript during or after an interview.

The transcript panel should:

- Display the interviewer's questions.
- Display the candidate's recognised responses.
- Clearly distinguish speakers.
- Update as conversation events arrive.
- Be collapsible to preserve interview room space.

Video should not be used to infer personality, intelligence, confidence or employability. Camera access is optional and should not be required for assessment.

## 3.7 Interview assessment engine

The assessment engine evaluates completed interviews independently from the live interviewer. Scoring runs after the call on the full transcript (session-level), not question-by-question during the conversation.

### Evaluation dimensions (shipped)

| Key | Label | What is evaluated |
| --- | --- | --- |
| `communication` | Communication | How clearly and professionally the candidate spoke |
| `roleFit` | Role fit | How well answers matched the stated role and context |
| `problemSolving` | Problem-solving | Reasoning, structure and handling of hard questions |
| `clarity` | Clarity | Whether answers were easy to follow |
| `confidence` | Confidence | Composure and conviction in delivery |

Each dimension is scored from 1 to 10. An overall score is derived from those dimensions. The scorer also returns strengths, weaknesses, coaching feedback and a short tip.

### Short-session rule

If the call lasted three minutes or less, the product skips scoring and does not invent feedback. History still records that the session ended without a score.

### Principles

- Scores must be based on observable performance in the transcript, not assumptions about background.
- They are coaching estimates, not predictions of hiring outcomes.
- Communication quality and role substance should both be reflected in the five-dimension model.

### Roadmap

Question-by-question scoring, richer evidence quotes and expanded rubrics (for example separate technical-depth or leadership axes) may return later without rewriting the interview loop.

## 3.8 Personalised coaching

After each scored interview, the candidate receives:

- Strengths and weaknesses.
- Coaching feedback.
- A short tip.
- A suggested learning lesson based on the weakest dimension when a match exists.

Coaching should feel constructive, specific and respectful.

### Roadmap

Richer recommendations (follow-up scenarios, topic drills, retry-and-compare on the same question) remain future work.

## 3.9 Progress tracking

### Shipped

- Interview history with scores and feedback.
- Aggregate averages across completed interviews.
- Performance broken down by interview category.
- A simple improvement rate versus the previous session when enough history exists.
- Suggested focus areas derived from weaker dimensions.

### Roadmap

Score trends over time, difficulty breakdowns, richer pattern detection and practice-streak indicators remain future work.

## 3.10 Interview preparation workspaces

Workspaces let candidates prepare for a specific role or opportunity without changing their global profile.

### Workspace model

Typical uses:

- Preparing for a specific job application.
- Practising for a particular company or interview stage.
- Keeping General practice separate from targeted preparation.

Each workspace stores:

- Name and optional company.
- Interview stage (for example phone screen, technical, final).
- Goals and job description text.
- Its own CV upload (optional; if empty, the interview uses the profile CV).
- Interview history scoped to that workspace.

### General practice

Every candidate has an implicit General practice space. Interviews started outside a named workspace belong there. General practice is always available and cannot be deleted.

### Workspace CV

- Same formats and limits as the profile CV (PDF, DOC, DOCX, up to 5 MB).
- Stored under `cvs/<user id>/workspaces/<workspace id>/cv.<ext>`.
- Extracted text is kept on the workspace so interviews can personalise without re-reading the file.

### Interview scoping

Starting an interview from a workspace attaches that workspace to the session. Feedback and history for that session stay associated with the workspace. Candidates can switch between workspaces without losing progress on others.

### Privacy

Workspaces and workspace CVs are private to the candidate under the same rules as profile data. They are never shared with employers.

---

# 4. User Journey

## 4.1 First-time user

1. Creates an account with Google, or their first name, last name, email and password (email confirmation when required).
2. Completes onboarding: specialisation, experience level, target role and preparation goals.
3. Optionally uploads a CV and provides a job description in Settings.
4. Opens Practice, Learning or a Workspace from the dashboard.
5. Configures and starts a mock interview, or opens a learning lesson.

## 4.2 Returning user

1. Opens the dashboard.
2. Optionally opens a workspace or stays in General practice.
3. Configures a mock interview (category, difficulty, duration, style).
4. Completes a voice-based interview.
5. Leaves the room; the browser saves the transcript and requests scoring asynchronously.
6. Opens History to see feedback when scoring finishes (or a missed-score state if scoring failed).
7. Optionally follows the suggested learning lesson and practises again.

## 4.3 Core coaching cycle

LEARN → PRACTISE → EVALUATE → IMPROVE → REPEAT

This cycle is central to the product experience.

---

# 5. MVP Definition

The first release should focus on proving that candidates can practise realistic interviews and receive genuinely useful coaching.

## 5.1 MVP features

| Feature | Priority | Status |
| --- | --- | --- |
| User registration and authentication (email + Google) | Must have | Shipped |
| Password reset | Must have | Shipped |
| Candidate profile and Settings | Must have | Shipped |
| Role and experience selection (tech + business) | Must have | Shipped |
| Interview configuration (category, difficulty, duration, style) | Must have | Shipped |
| Profile and workspace CV upload with text extraction | Must have | Shipped |
| Job description as plain text context | Must have | Shipped |
| Structured CV / JD analysis engines | Should have | Roadmap |
| Foundational learning centre | Must have | Shipped (small set) |
| ElevenLabs voice interviewer | Must have | Shipped |
| Contextual follow-up questions | Must have | Shipped |
| Animated voice orb | Must have | Shipped |
| Microphone and camera controls | Must have | Shipped |
| Live transcript | Must have | Shipped |
| Browser-first interview save + post-call scoring | Must have | Shipped |
| Skip scoring for calls ≤ 3 minutes | Must have | Shipped |
| Interview history and basic progress | Must have | Shipped |
| Interview preparation workspaces | Must have | Shipped |
| Question retry and comparison | Should have | Phase 2 |

## 5.2 Later features

- Structured CV and job-description analysis.
- Richer progress analytics and streaks.
- Broader learning catalogue and lesson completion tracking.
- Real-time AI video avatar.
- Advanced video interview experiences.
- Multiple languages.
- Human interview coaching.
- Recruiter and employer portal.
- Community features.
- Subscription and payment infrastructure.

## 5.3 MVP boundaries

We should deliberately avoid:

- Building a full recruitment marketplace.
- Connecting to real employer applicant tracking systems.
- Developing our own speech recognition or voice synthesis engine.
- Building dedicated video conferencing infrastructure.
- Code-assessment interviews that ingest a GitHub repository or live preview URL.
- Implementing AI facial-expression or emotion detection.
- Claiming to predict whether someone will get hired.
- Introducing complex subscription infrastructure before validating demand.

The first version should support technology and business professionals and deliver an excellent voice-interview experience.

---

# 6. Technical Architecture

## 6.1 Proposed technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Nuxt 3 |
| UI framework | Vue 3 Composition API |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Server/backend | Nuxt server routes and server utilities |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| File storage | Supabase Storage |
| Data access security | Supabase Row Level Security |
| LLM provider | xAI — Grok |
| Voice infrastructure | ElevenLabs Agents |
| Browser audio/video | Browser Media APIs |
| Deployment | Nuxt-compatible hosting |
| Monitoring | Structured logging and error tracking |

### AI and voice responsibilities

**ElevenLabs — Live interviewer**

Responsible for:

- AI interviewer voice.
- Speech recognition and synthesis.
- Real-time conversational interaction and follow-ups.
- Turn-taking and interruption handling.
- Voice session management.
- Conversation events and transcripts.
- Using dynamic variables (role, CV text, job description, category, style, and so on) supplied when the session starts.

**xAI (Grok) — Post-call intelligence**

Responsible today for:

- Session-level scoring from the transcript.
- Strengths, weaknesses, coaching feedback and a short tip.
- Mapping weak dimensions to a suggested learning lesson.

Roadmap uses of xAI (not required for the current loop):

- Structured CV and job-description analysis.
- Explicit CV-versus-JD matching summaries.
- Richer coaching plans and question banks.

The live interviewer must not call xAI on every turn. ElevenLabs owns the conversation; xAI scores after the call.

All xAI and ElevenLabs API calls involving private credentials must run on the Nuxt server.

### Server organisation

Business logic lives in `server/utils/` (for example `interviews.ts`, `xai.ts`, `cvText.ts`, `workspaces.ts`, `profile.ts`, `auth.ts`, `supabase.ts`). API routes under `server/api/v1/` stay thin and call those helpers. A deeper `server/services/` tree is optional later if modules grow large enough to need it.

## 6.2 Architecture overview

### Presentation layer — Nuxt 3

Responsibilities:

- Onboarding and candidate dashboard.
- Learning centre.
- Interview setup.
- Live voice interview interface.
- Animated voice orb.
- Optional webcam interface.
- Real-time transcript display.
- Feedback and assessment screens.
- Progress visualisation.

### Application layer — Nuxt server

Responsibilities:

- Authentication checks and profile / workspace APIs.
- CV upload, storage and text extraction.
- Secure ElevenLabs signed-URL session creation.
- Interview persistence (browser-first save, webhook fallback).
- Post-call scoring orchestration via xAI.
- Interview history retrieval.

### Voice layer — ElevenLabs

Responsibilities:

- Conversational voice interaction.
- Speech recognition and synthesis.
- Real-time turn management and follow-ups.
- Dynamic variables for interview context.
- Conversation events and transcripts.

### Intelligence layer — xAI

Responsibilities today:

- Post-call structured scoring and coaching text.

Keep the integration thin (`server/utils/xai.ts`) so the model or provider can change without rewriting the app.

### Data layer — Supabase

Responsibilities:

- User authentication.
- Candidate profiles (including CV metadata and extracted text).
- Preparation workspaces (including workspace CV text).
- Interview sessions, transcripts and scores.
- Row Level Security for candidate-owned data.

## 6.3 Application structure (current shape)

```
cue/
├── app/
│   ├── components/          # UI, interview room, learning, workspaces
│   ├── composables/         # Voice session, profile, workspaces, etc.
│   ├── pages/               # Dashboard, practice, interview, history, settings, auth
│   ├── layouts/
│   ├── middleware/
│   ├── types/
│   └── utils/               # Interview option catalogues, shared helpers
│
├── server/
│   ├── api/v1/
│   │   ├── profiles/        # Profile read/update, CV upload/delete
│   │   ├── workspaces/      # CRUD, active workspace, workspace CV
│   │   ├── interviews/      # Session signed URL, save interview, list history
│   │   └── webhooks/elevenlabs/
│   ├── utils/               # interviews, xai, cvText, workspaces, profile, auth, supabase
│   ├── middleware/
│   └── routes/              # Auth callback, robots, sitemap
│
├── supabase/                # Migrations and local config
├── public/
└── docs/                    # PRD and related product docs
```

## 6.4 Backend design principles

- API routes stay thin; logic lives in `server/utils/`.
- Input validation happens on the server.
- Provider credentials never leave the server.
- Interview save is browser-first after the call; the ElevenLabs webhook is a fallback.
- Scoring is asynchronous relative to leaving the interview room.
- Prefer a modular monolith over premature microservices.

## 6.5 Separate the interviewer from the evaluator

This is a fundamental architectural decision.

### Interviewer agent (ElevenLabs)

- Conducts the interview in real time.
- Uses configured category, difficulty, duration, style and context variables.
- Asks follow-up questions and manages conversational flow.
- Does not coach during a formal simulation; wrap-up should feel like a real interview close.

### Evaluation engine (xAI, post-call)

- Runs after the interview on the full transcript.
- Returns the five-dimension scores plus strengths, weaknesses, coaching and tip.
- Skips scoring when the call lasted three minutes or less.

### Coaching presentation (app)

- History and feedback UI surface the score payload.
- Weakest dimension can point to a learning lesson.

These remain separate logical concerns even though they share the Nuxt server.

## 6.6 ElevenLabs integration and interview save

Secure connection flow:

1. Candidate configures and starts an interview.
2. Nuxt server validates the authenticated user.
3. Nuxt server requests a signed connection URL from ElevenLabs and passes dynamic variables (name, role, level, category, style, CV text, job description, duration, and so on).
4. Browser establishes the voice session with the temporary signed URL.
5. Live transcript updates in the room.
6. When the candidate leaves, the browser navigates to History immediately and POSTs the transcript to save and score asynchronously.
7. The ElevenLabs webhook remains a fallback path for persistence if the browser save does not complete.

Important requirements:

- Never expose the ElevenLabs API key in the browser.
- Use temporary signed URLs for client-side connections.
- Validate authenticated access on session creation and save.
- Validate incoming webhooks and keep processing idempotent where possible.
- Do not block the candidate in the interview room waiting for scoring.

## 6.7 Browser camera and audio handling

The initial interview room should use browser media capabilities.

Responsibilities:

- Request microphone permissions.
- Request webcam permissions only when the user enables video.
- Display the user's local camera feed.
- Allow camera and microphone controls.
- Clean up media streams when the session ends.
- Handle permission denial and device errors gracefully.

No dedicated video conferencing service is required for the initial implementation.

---

# 7. Initial Database Design

Supabase PostgreSQL will serve as the primary application database.

### Shipped entities (conceptual)

| Entity | Purpose |
| --- | --- |
| Profiles | Name, specialisation, experience level, target role, goals, job description text, CV metadata and extracted `cv_text` |
| Workspaces | Named preparation contexts with company, stage, goals, job description, CV metadata and `cv_text` |
| Interviews | Session config, duration, transcript, scores, coaching fields, workspace association, timestamps |

Learning content is currently shipped as app data (lesson catalogue), not a full learning-progress schema.

### Roadmap entities

Finer-grained tables for per-question evaluations, preparation plans, lesson completion, extracted job requirements and practice-attempt comparison may be added later. Schema changes should not silently rewrite historical scores.

## 7.1 Important relationships

- One authenticated user has one candidate profile.
- One profile has at most one current CV; replacing supersedes the previous file.
- One candidate can have many workspaces; General practice interviews have no workspace id.
- One workspace optionally has its own CV; otherwise interviews use the profile CV text.
- One interview belongs to one candidate and optionally one workspace, and stores transcript plus session-level scores.

## 7.2 Security requirements

Use Supabase Row Level Security so candidates can only access their own profiles, CVs, workspaces, interviews and transcripts.

Use server-side access for privileged operations. Never expose the Supabase service-role key in client-side code.

Uploaded CVs stay in private storage buckets with restricted access.

---

# 8. API Design

Shipped Nuxt server endpoints:

```
GET    /api/v1/profiles
PATCH  /api/v1/profiles
POST   /api/v1/profiles/cv
DELETE /api/v1/profiles/cv

GET    /api/v1/workspaces
POST   /api/v1/workspaces
PATCH  /api/v1/workspaces/{id}
DELETE /api/v1/workspaces/{id}
POST   /api/v1/workspaces/active
POST   /api/v1/workspaces/{id}/cv
DELETE /api/v1/workspaces/{id}/cv

POST   /api/v1/interviews/session
POST   /api/v1/interviews
GET    /api/v1/interviews

POST   /api/v1/webhooks/elevenlabs
```

Important backend operations:

**Profile and CV**

`GET` / `PATCH /api/v1/profiles` read and update name and preparation fields. `POST` / `DELETE /api/v1/profiles/cv` upload or remove the profile CV (PDF, DOC, DOCX, up to 5 MB), extract text server-side and store metadata plus `cv_text`.

**Workspaces**

CRUD for workspaces, set active workspace, and upload or remove a workspace CV with the same rules as the profile CV.

**Start voice session**

`POST /api/v1/interviews/session` validates the signed-in user and returns a temporary ElevenLabs signed URL plus the dynamic variables for the agent.

**Save interview (browser-first)**

`POST /api/v1/interviews` accepts transcript and session context from the client after the call ends, persists the interview, and runs scoring when duration is greater than three minutes. `GET /api/v1/interviews` returns history for the signed-in user (optionally scoped by workspace).

**Webhook fallback**

`POST /api/v1/webhooks/elevenlabs` may persist or complete an interview when the browser save path did not run. Validate authenticity and avoid duplicate destructive writes where possible.

---

# 9. Interview Evaluation Framework

Scoring is session-level today: one rubric pass over the full transcript after the call.

### Dimensions

Communication, role fit, problem-solving, clarity and confidence — each scored 1–10, plus an overall score.

### Output fields

- `scores` for the five dimensions and overall.
- `strengths` and `weaknesses`.
- `coaching` feedback text.
- `tip` short next step.
- Optional lesson suggestion derived from the weakest dimension.

### Guardrails

- Skip scoring when duration ≤ 3 minutes.
- Do not invent feedback when there is nothing meaningful to score.
- Prefer STAR-style structure for behavioural answers when it helps, without punishing other clear structures.
- Never penalise accent, or infer intelligence, personality or employability from voice alone.
- Treat scores as coaching estimates, not hiring predictions.

### Roadmap

Per-question rubrics, transcript evidence excerpts and expanded dimension sets may return later. Historical scores should remain readable even if the rubric evolves.

---

# 10. Security, Privacy and Reliability

Important requirements:

- Never expose ElevenLabs API keys in the browser.
- Generate authenticated voice session credentials server-side.
- Validate access to interview sessions.
- Validate incoming webhooks.
- Store uploaded CVs securely.
- Restrict access to candidate documents and transcripts.
- Apply rate limits to expensive AI operations.
- Implement conversation and assessment failure handling.
- Use idempotency for webhook processing.
- Provide a way for candidates to delete uploaded documents and conversation data.
- Establish explicit consent and retention policies for audio recordings.

Audio storage should be optional where possible. The initial MVP should prioritise transcripts and assessment data rather than retaining every recording indefinitely.

The application should communicate that its AI assessments are guidance, not definitive recruitment decisions.

## 10.1 Reliability considerations

- Recover gracefully from interrupted voice sessions.
- Persist conversation events where appropriate.
- Prevent duplicate interview completion processing.
- Retry failed assessment jobs safely.
- Allow candidates to retrieve completed sessions.
- Handle temporary failures from ElevenLabs and AI providers.
- Communicate clearly when a session cannot be recovered.

---

# 11. Non-functional Requirements

**Performance**

- Fast initial application load.
- Responsive interview interface.
- Low-latency voice interaction.
- Background processing for expensive assessments.
- Efficient database queries.

**Reliability**

- Recover gracefully from interrupted voice sessions.
- Persist completed conversation data.
- Prevent duplicate assessments.
- Allow users to retry failed processing jobs.

**Scalability**

- Separate live voice sessions from post-interview processing.
- Use background processing for assessment jobs.
- Avoid unnecessary synchronous calls to language models.
- Keep application modules modular and provider-independent.

**Accessibility**

- Keyboard-accessible interface.
- Text-based interview alternative.
- Captions and transcripts.
- Clear microphone permissions and status indicators.
- Support for users with different accessibility requirements.

**Privacy**

- Explicit microphone and camera permission.
- Camera remains optional.
- Clear data retention policies.
- Secure document access.
- Candidate control over uploaded information and interview history.

---

# 12. Product Success Metrics

We should measure actual improvement, not just usage.

Initial metrics:

| Metric | What it tells us |
| --- | --- |
| Interview completion rate | Whether users complete practice sessions |
| Feedback usefulness rating | Whether coaching is valuable |
| Repeat practice rate | Whether users return to improve |
| Answer improvement | Whether repeated attempts demonstrate progress |
| Learning-to-practice conversion | Whether lessons lead to practice |
| Voice session failure rate | Reliability of the voice experience |
| Assessment processing time | Backend performance |
| Cost per completed interview | Economic sustainability |

A particularly important experiment:

Give candidates an initial assessment, assign targeted learning exercises, then conduct a comparable second assessment.

Compare the results using the same rubric.

This gives us an early indication of whether the platform is actually improving interview performance.

---

# 13. Development Roadmap

## Done — Core product loop

- Nuxt app, Supabase auth (email + Google), password reset.
- Onboarding, Settings, profile CV and job description text.
- Business and technology roles; interview categories, difficulty, duration and styles.
- ElevenLabs voice interviews with orb, mic/camera, transcript and timer.
- Browser-first interview save, ≤3-minute skip, xAI five-dimension scoring.
- Interview history and basic progress.
- Workspaces with scoped CV, goals and history.
- Foundational learning lessons with weak-dimension suggestions.

## Next — Phase 2: Coaching that improves answers (section 14)

- AI voice coaching session after the interview (built first).
- Feedback for each question, with evidence from the transcript.
- Retry a question and compare.
- Quick drills.
- Progress trends, weekly practice goal and warm-up.
- Salary negotiation and case interview categories.

Ongoing alongside Phase 2:

- Reliability monitoring and clearer recovery when a score is missing.
- Prompt and rubric refinement from real-user testing.
- Broader learning catalogue and lesson completion tracking.

## Then — Phase 3: Preparing for a real opportunity (section 15)

- Story bank.
- Interview date, CV-against-job-description analysis and countdown plan.
- Notes after a real interview.
- Delivery stats.

## Later — Platform expansion

- Real-time AI video avatar and richer video experiences.
- Multiple languages.
- Human coaching, recruiter portal, community.
- Subscriptions after demand is validated.

---

# 14. Phase 2: Coaching that improves answers

## 14.1 Goal

Phase 1 delivered the loop of practising, getting a score and reviewing history. Phase 2 makes the **improve** step real: candidates should understand exactly which answers held them back, talk it through with a coach, try those answers again and see that they got better.

Phase 2 features, in build order:

| Order | Feature | Section | Status |
| --- | --- | --- | --- |
| 1 | AI voice coaching session after the interview | 14.2 | Built |
| 2 | Feedback for each question, with evidence | 14.3 | Not started |
| 3 | Retry a question and compare | 14.4 | Not started |
| 4 | Quick drills | 14.5 | Not started |
| 5 | Progress trends, weekly practice goal and warm-up | 14.6 | Built (see notes in 14.6) |
| 6 | New interview categories: salary negotiation and case interviews | 14.7 | Built; case interviews locked until 15-minute sessions open |

The coach ships first, using the session feedback that exists today. It gets more specific once feedback for each question (14.3) lands, without changing its interface.

## 14.2 AI voice coaching session

### Why

A score tells candidates how they did, not what to do differently. Most people learn more from talking it through than from reading a report. The coach lets them ask "why did I get a low Structure score?" and get an answer about their own interview.

### Experience

- The interview report offers **Talk it through with your coach** once scoring has finished.
- The coach room reuses the interview room layout, with a visibly different orb colour and a different voice, so candidates never confuse coaching with a formal interview.
- The coach opens by naming two or three specific moments from the interview (one strength, one or two things to work on) and asks where the candidate wants to start.
- The candidate leads. They can ask about any question, any score or any piece of feedback.
- The coach can ask the candidate to try a weak answer again out loud and respond to it conversationally. These in-session retries are not scored. For a scored retry, the coach points to Retry on the report (14.4).
- The session closes with a short spoken summary and two or three things to practise next. The app saves these as the session's takeaways on the report.
- Text mode: candidates can choose to chat with the coach in text instead. This covers accessibility, quiet environments and lower running cost.

### Coach behaviour

The coach should:

- Ground every point in the transcript and the saved feedback, quoting what the candidate said where useful.
- Explain why an answer was strong or weak in terms of what interviewers look for.
- Teach structure and reasoning (for example STAR for behavioural answers) rather than handing over a script to memorise. If it gives an example answer, it says the example is only an illustration and encourages the candidate to use their own experience.
- Stay constructive and respectful, in line with "Improvement over judgement".

The coach must not:

- Change or re-issue scores. The evaluator owns scores.
- Predict hiring outcomes or claim to know what a specific company will ask.
- Comment on accent, appearance, personality or employability.
- Make up things the candidate didn't say.

### Rules

- Available only for interviews that have a score. Unscored sessions (three minutes or less, or a failed score) don't offer the coach.
- Voice sessions are capped at 10 minutes. The coach starts closing at the 9-minute mark.
- Until pricing exists (see 14.9), a candidate gets one voice coaching session per interview. Text mode has no limit beyond the general rate limits for AI calls.
- Candidates can revisit past coaching sessions (transcript and takeaways) from the interview report.

### Coaching page

Coaching has its own page in the sidebar, under Review, scoped to the open workspace like History:

- **Your practice list:** every takeaway from every coaching session in one list, newest first, each one showing which interview it came from. Candidates tick items off; done items move to a collapsed "Done" group.
- **Start a session:** scored interviews, the ones not yet coached first, with Talk and Chat actions.
- **Past sessions:** every coaching conversation, with its takeaways and transcript.
- The text chat lives at `/dashboard/coaching/:interviewId`, so the sidebar shows Coaching while chatting. Finishing a session returns here.
- Coaching that isn't about a past interview ("help me prepare for Friday") is out of scope for now. It overlaps with the Phase 3 countdown plan and story bank.

### Architecture

- **Separate ElevenLabs agent** (`NUXT_ELEVENLABS_COACH_AGENT_ID`) with its own prompt and voice. This keeps the interviewer and the coach apart, as §6.5 requires.
- `POST /api/v1/coaching/session` checks that the user owns the interview and that it is scored, then returns a signed URL. Dynamic variables: candidate first name, role, level, category, the transcript, the feedback, the job description and the CV text (both optional).
- Very long transcripts are cut down on the server so the context stays within the agent's limits. Feedback and questions flagged as weak are always kept.
- Saving follows the existing browser-first pattern, with the webhook as a fallback. After the call, xAI pulls the takeaways out of the coaching transcript.
- Text mode runs through a server route that streams xAI responses, with the same context and rules as voice.

### Data

New table `coaching_sessions`:

| Column | Notes |
| --- | --- |
| `id` | uuid |
| `user_id` | owner, RLS |
| `interview_id` | the interview being discussed |
| `conversation_id` | ElevenLabs id, unique, null for text mode |
| `mode` | `voice` or `text` |
| `transcript` | jsonb, same line shape as interviews |
| `takeaways` | jsonb array of short strings |
| `duration_seconds` | integer |
| `created_at` | timestamp |

### API

```
POST   /api/v1/coaching/session      # signed URL for a voice coaching session
POST   /api/v1/coaching              # save a coaching session (browser-first)
GET    /api/v1/coaching?interviewId= # coaching sessions for one interview
POST   /api/v1/coaching/chat         # text mode, streamed
```

### Acceptance criteria

1. A scored interview offers a voice or text coaching session. An unscored one does not.
2. The coach's opening refers to specific moments from that interview.
3. The coach explains a score when asked, without changing it.
4. Voice sessions end by 10 minutes, and takeaways appear on the interview report afterwards.
5. Past coaching sessions can be reopened from the report.
6. The coach agent's key and the xAI key stay on the server.

## 14.3 Feedback for each question, with evidence

### Why

Feedback for the whole session ("Clarity 3/5") doesn't tell a candidate which answer to fix. Principle 2, "Evidence over generic scoring", needs feedback tied to what the candidate actually said.

### Experience

The interview report gains a **Questions** section listing each interviewer question in order. Each question shows:

- The question as asked.
- The candidate's answer, collapsed by default.
- A short rating: Strong, Good or Needs work.
- What worked: one or two points.
- What was missing: one or two points, each with a short quote from the answer as evidence.
- A suggested structure for a stronger answer (an outline, not a script).
- Buttons for **Retry this question** (14.4) and **Discuss with coach** (14.2). Discuss opens the coach focused on that question.

The overall scores and summary stay at the top of the report, as they are today.

### Rules

- Questions are found by splitting the transcript into turns. Short follow-ups from the interviewer group with their main question, so "Can you say more about that?" doesn't count as a new question.
- A quote must appear word for word in the candidate's transcript. The server drops any quote it can't find.
- When the transcript has no answer that can be scored (for example the candidate said "pass"), the question appears with no rating and the note "No answer to assess".
- Session-level scoring rules are unchanged, including skipping calls of three minutes or less.

### Data and scoring

- The scorer returns the session feedback plus a `questions` array in the same xAI call. Each item: `question`, `answerExcerpt`, `rating`, `worked[]`, `missing[{ point, quote }]`, `structure`.
- `interviews.feedback` gains `version: 2`. Reports still read old feedback with no `questions` array and simply hide the section.
- Transcript lines gain an optional `at` (seconds into the call) taken from the ElevenLabs transcript. This lets the report jump to a moment, and Phase 3 delivery stats depend on it.

### Acceptance criteria

1. New scored interviews show feedback for each question, with quotes that appear in the transcript.
2. Interviews scored before this change still display correctly.
3. Each question links to Retry and to the coach.

## 14.4 Retry a question and compare

### Why

Seeing a weak answer improve is the clearest proof that the product works. It also measures "Answer improvement" from §12.

### Experience

- From any question on the report, **Retry this question** opens a short voice session. The interviewer asks that question again and the candidate answers. The interviewer may ask one follow-up.
- After the call, a comparison view shows the original and the new answer side by side: rating, what improved, what is still missing, and quotes from each.
- Candidates can retry the same question several times. The comparison always shows the original next to the latest attempt, and lists earlier attempts.
- Attempts appear under the question on the interview report.

### Rules

- Retries are scored per answer, so the three-minute session rule doesn't apply. Instead, an answer under about 20 words isn't scored, and the candidate is told why.
- A retry uses the same role, level, category, difficulty and context (workspace, CV, job description) as the original interview.
- A retry session is capped at 3 minutes.

### Architecture

- Uses the interviewer agent with a `mode` dynamic variable (`interview`, `retry` or `drill`) plus the question text. If one prompt can't handle all three modes reliably, split retry and drill into a separate agent.
- A new single-answer scorer in `server/utils/xai.ts` takes the question, the answer, the context and, for retries, the previous attempt. It returns the same item shape as 14.3, plus a `comparison` block when there is a previous attempt.
- Retries and drills (14.5) share this scorer and the `answer_attempts` table.

### Data

New table `answer_attempts`:

| Column | Notes |
| --- | --- |
| `id` | uuid |
| `user_id` | owner, RLS |
| `source` | `retry`, `drill` or `warmup` |
| `interview_id` | the original interview for retries, otherwise null |
| `question_index` | the question's position in that interview, for retries |
| `workspace_id` | null for General practice |
| `question` | text |
| `category`, `level`, `difficulty` | as asked |
| `conversation_id` | ElevenLabs id, unique |
| `transcript` | jsonb |
| `feedback` | jsonb, single-answer feedback with an optional comparison |
| `created_at` | timestamp |

### API

```
POST   /api/v1/attempts/session   # signed URL for a retry, drill or warm-up
POST   /api/v1/attempts           # save and score an attempt (browser-first)
GET    /api/v1/attempts           # filter by interviewId, source or workspaceId
```

### Acceptance criteria

1. Any question with feedback can be retried by voice.
2. The comparison shows the original and latest attempts with feedback on each.
3. Answers that are too short aren't scored, and the candidate is told why.
4. Attempts stay with their interview and workspace.

## 14.5 Quick drills

### Why

Calls of three minutes or less get no score, so short practice currently earns nothing. Drills give candidates a useful two- to five-minute session they can fit into a busy day.

### Experience

- **Drills** appears next to Practise on the dashboard.
- The candidate picks a source:
  - **Your weak spots:** questions rated Needs work in past interviews.
  - **By category:** questions for the chosen category and level from the question bank.
  - **From your job description:** generated from the active workspace's job description, if one exists.
- A drill is one to three questions in a row. Each answer is scored on its own with the single-answer scorer from 14.4.
- Results show feedback on each answer and offer Retry on any of them.

### Rules

- Same minimum answer length as retries.
- Drill questions from job descriptions are generated on the server with xAI, cached on the workspace, and regenerated when the job description changes.
- The question bank is app data (like the lesson catalogue), grouped by category and level.

### Acceptance criteria

1. A candidate can complete a one-question drill in under three minutes and get feedback on that answer.
2. Weak spots draws on questions rated Needs work.
3. Drills from job descriptions only appear when a workspace with a job description is active.

## 14.6 Progress trends, weekly practice goal and warm-up

### Score trends

- The Progress page gains a chart of the overall score across interviews over time, with a toggle for each dimension.
- Filters: category, difficulty and workspace.
- A breakdown by difficulty sits alongside the existing breakdown by category.
- Average ratings from retries and drills appear as a separate series. They are never mixed into interview scores.
- Only scores made with the same rubric are plotted together. If the rubric changes, the chart marks where it changed rather than mixing scales.

### Weekly practice goal

Job seekers rarely practise every day, and losing a daily streak feels like a punishment. Use a weekly goal instead:

- Candidates set a goal of practice days per week in Settings (default 3, range 1–7).
- A day counts when the candidate completes any of these: a scored interview, a drill, a retry or a coaching session.
- The dashboard shows this week's progress (for example "2 of 3 days") and how many weeks in a row the goal was met.
- Days follow the candidate's local time zone, stored on the profile.
- No penalty, warnings or shaming when a week is missed. The count just starts again.

### Warm-up

- A **Warm up** action in a workspace, meant for the day of a real interview.
- Three quick drill questions taken from that workspace (weak spots first, then questions from the job description, then general ones), at Guided difficulty.
- Feedback is light: one encouraging point and one reminder for each answer, without showing ratings.
- Stored as `answer_attempts` with `source = 'warmup'`. Warm-ups count towards the weekly goal.

### Acceptance criteria

1. Progress shows score trends with filters and a breakdown by difficulty.
2. The weekly goal can be set and is tracked in the candidate's time zone.
3. A warm-up runs three questions from the workspace and finishes in under five minutes.

### As built

- **Workspace filter:** Progress follows the open workspace, like History and Coaching, rather than having its own workspace filter. Category and difficulty filters scope everything on the page.
- **Retry and drill series:** not shown yet, because retries and drills (14.4, 14.5) are not built. The chart shows one measure at a time on a single 1–5 axis.
- **Time zone:** days are grouped in the browser's time zone, not one stored on the profile. This is correct for the person looking at their own week. A stored time zone becomes necessary only for server-side reminders.
- **What counts as a practice day:** a scored interview, a coaching session or a warm-up, in any workspace. Drills and retries will count once built.
- **Warm-up:** runs on the interviewer agent with `session_kind = warmup` rather than on drills. xAI picks three questions from recent areas to work on and the job description, with general questions as a fallback. The interviewer gives the light feedback aloud. Warm-ups are saved to `answer_attempts` without a score. The Warm up button appears on the dashboard's weekly goal card when a workspace is open.

## 14.7 New interview categories

Two new values join the category list in `app/utils/interview.ts`. Both are available for every role. The setup screen suggests them where they fit best.

### Salary negotiation (`salary`)

- **Scenario:** a recruiter or hiring manager discusses salary expectations or makes an offer. The candidate practises stating expectations, responding to an offer, countering, and negotiating benefits and start date.
- **Optional setup fields:** target range, current offer, currency and anything else under negotiation.
- **Interviewer behaviour:** realistic pushback that matches the chosen difficulty. At Guided, the interviewer is flexible. At Extreme, they hold firm and test the candidate's reasoning.
- **Scoring:** the same session dimensions, with guidance for this category (for example, Evidence means backing the ask with skills, impact and market reasoning).
- **Guardrails:** Cue doesn't state market salary figures as fact. Numbers come from the candidate. The report says that negotiation outcomes depend on the real situation.
- **Learning:** add a "Salary expectations" lesson to the learning centre.

### Case interview (`case`)

- **Scenario:** a business case in consulting style (for example "A retailer's profits fell 20%. Why?"). The interviewer gives data when asked and expects a structure, hypotheses, simple maths and a recommendation.
- **Suggested for:** consulting, product management, operations, finance and general management.
- **Case brief card:** because the case is spoken, the room shows a text card with the prompt and any figures the interviewer has given so far. The card is generated from the case the agent was given at the start, not inferred from the conversation.
- **Duration:** cases need at least 15 minutes. The category stays locked until 15-minute sessions are enabled.
- **Scoring:** the same session dimensions, with guidance for cases (Structure covers the framework, Depth covers the analysis, Evidence covers using the data provided).
- **Cases:** a small set kept as app data, grouped by level and industry.
- **Learning:** add a "How to approach a case interview" lesson.

### Acceptance criteria

1. Both categories can be selected in setup and are passed to the interviewer as a dynamic variable.
2. Salary sessions accept the optional setup fields and never present made-up market data.
3. Case sessions show the case brief card and require at least 15 minutes.

### As built

- **Case brief card:** shows the case prompt only, with a notes pad beside it (on screen only, not saved). The interviewer holds the figures and shares them when asked. This replaces "figures given so far", which would need the app to read the live conversation.
- **Case library:** four cases in `app/data/cases.ts`, picked at random for the candidate's level.
- **Locking:** Case interview shows as "Case interview (needs 15 min)" and can't be selected until a 15-minute duration is enabled. Choosing it then raises the duration to 15 minutes automatically.
- **Agent prompt:** both categories, and the warm-up, need the additions in [INTERVIEWER-AGENT.md](INTERVIEWER-AGENT.md).

## 14.8 Out of scope for Phase 2

- Panel interviews with several interviewers.
- Recording or replaying audio.
- Coaching that interrupts a formal interview while it is running.
- Everything listed in Phase 3.

## 14.9 Open questions

1. **Pricing:** voice coaching, retries and drills all use ElevenLabs minutes. This phase uses usage caps (14.2) until plans and credits are designed. Decide whether pricing comes before or alongside the Phase 2 release.
2. **Agent setup:** one interviewer agent with a `mode` variable, or separate agents for interviews and for retries and drills. Test the single agent first.
3. **Rubric:** the score dimensions in §3.7 and §9 should match the dimensions the scorer actually uses before trends (14.6) are built on them.

---

# 15. Phase 3: Preparing for a real opportunity

## 15.1 Goal

Phase 3 supports candidates in the weeks around a real interview: knowing which stories to tell, planning the time before the interview, learning from the real thing, and refining how they speak.

| Feature | Section |
| --- | --- |
| Story bank | 15.2 |
| Interview date and countdown plan | 15.3 |
| Notes after a real interview | 15.4 |
| Delivery stats | 15.5 |

## 15.2 Story bank

### Why

Most behavioural answers draw on a few real stories. Candidates who know their stories answer more clearly. This tackles the problem in §1.2 of people struggling to communicate their contributions and achievements.

### Experience

- A **Stories** page on the dashboard.
- Cue suggests possible stories taken from the CV text and from strong answers in past interviews. The candidate accepts, edits or dismisses each one.
- Each story has a title and fields for Situation, Task, Action and Result, plus tags for the kinds of question it can answer (conflict, failure, leadership, impact, ambiguity and so on).
- A coverage view shows which common kinds of question have a story and which have none.
- **Practise this story:** a drill (14.5) that asks a question matching the story's tags.
- Stories can belong to the whole profile or to one workspace.

### Rules

- Suggestions are drafts. Nothing is saved until the candidate accepts it.
- The coach and the interviewer may refer to saved stories but must not script answers from them. The interview stays a real test of the candidate.

## 15.3 Interview date and countdown plan

### Experience

- Workspaces gain an interview date and time.
- Cue builds a CV-against-job-description analysis (the structured analysis listed as roadmap in §3.3): requirements the CV supports clearly, requirements it supports weakly, and gaps.
- From the analysis and the days left, Cue suggests a plan of short daily sessions (for example "Day 3: drill on stakeholder conflict, then review the 'Explain a concept' lesson"). Each item opens the matching drill, lesson or interview.
- Plan items tick off automatically when the linked activity is completed.
- On the day, the workspace highlights Warm up (14.6).
- Optional: add the interview date to the candidate's calendar.

### Rules

- The plan adapts when the date or the job description changes, without deleting completed items.
- The analysis is guidance and doesn't claim to know what the employer will ask.

## 15.4 Notes after a real interview

### Experience

- After the interview date, the workspace asks: **How did it go?**
- The candidate logs the questions they were asked (typed or spoken), how each one felt, the overall outcome if known, and the next stage.
- The questions they log become drill questions in that workspace, and the candidate can retry them straight away.
- If there is a next stage, the candidate can roll the workspace forward (for example from phone screen to final). History is kept.

### Rules

- Notes are private, like all workspace data.
- Questions people log may later inform the general question bank only in anonymised, aggregated form, and only with explicit consent. That needs its own decision before it is built.

## 15.5 Delivery stats

### Experience

The interview report gains a **Delivery** section with stats measured from the transcript and its timing:

- Speaking pace (words per minute).
- Filler words per minute, with the most common ones.
- Average answer length in seconds, and answers that ran very long or very short.
- Share of talking time: candidate against interviewer.

Each stat shows a typical range and a short tip. Trends for these stats appear on the Progress page.

### Rules

- Delivery stats are informational and don't affect the session score.
- Nothing is inferred about confidence, emotion or personality. This follows §5.3 and §9.
- Results must not penalise accent or non-native speech patterns.
- These stats need the per-line timing (`at`) added in 14.3.

### Open question

The ElevenLabs speech recognition may remove filler words from transcripts. Check this before committing to the filler-word stat. If they are removed, drop that stat and keep the others.

---

# 16. Initial Acceptance Criteria

The current product is acceptable for controlled public testing when:

1. A candidate can create an account with first and last name, or with Google, confirm email when required, and reset a forgotten password.
2. A candidate can complete a professional profile across technology or business specialisations and experience levels.
3. A candidate can configure category, difficulty, duration and interviewer style.
4. A candidate can practise without a CV or job description.
5. A candidate can optionally upload a CV (with text extraction) and provide a job description on the profile or a workspace.
6. A candidate can create, switch and delete workspaces, including a workspace CV, without losing General practice history.
7. A candidate can start and complete a voice interview with follow-ups, orb, mic/camera controls, timer and live transcript.
8. Leaving the room navigates to History without waiting for scoring; the browser saves the transcript asynchronously.
9. Calls longer than three minutes receive five-dimension scores and coaching; shorter calls skip scoring.
10. History shows scores when ready, and a clear missed-score state when scoring did not complete.
11. Learning lessons are available and a weak score can suggest a relevant lesson.
12. Candidate data is protected with authenticated APIs and RLS; provider secrets stay server-side.

---

# 17. Guiding Product Principles

1. **Learning over memorisation:** Teach transferable interview skills.
2. **Evidence over generic scoring:** Explain why feedback was given.
3. **Personalisation without friction:** CVs and job descriptions improve preparation but are not prerequisites.
4. **Practice over passive consumption:** Encourage candidates to speak, explain and demonstrate understanding.
5. **Improvement over judgement:** Make feedback constructive and actionable.
6. **Transparency over false certainty:** Never claim to know exactly what a recruiter expects or guarantee hiring outcomes.
7. **Accessibility over assumptions:** Make voice a powerful option, not the only way to use the product.
8. **Simplicity over premature complexity:** Build only the infrastructure needed to deliver the core experience.

---

# 18. Immediate Engineering Priorities

The end-to-end voice loop is shipped. Near-term engineering should harden and deepen that loop rather than add new interview modes.

Priorities:

1. Reliability of browser-first save, webhook fallback and missed-score UX.
2. Prompt and rubric quality from real interview transcripts.
3. Optional structured CV / JD analysis without making uploads mandatory.
4. Broader learning content and clearer links from feedback to lessons.
5. Progress views that make improvement over repeated sessions obvious.

## Product validation

Recruit 5–10 professionals (technology and business) to test the current experience.

Observe:

- Whether the interview feels natural.
- Whether follow-up questions are relevant.
- Whether scoring and coaching feel useful and fair.
- Whether History and workspaces match how people prepare.
- Whether users return for another session.

The goal is to validate that the platform helps people become better at interviews, not simply that they enjoy talking to an AI.

---

# 19. Final Product Definition

An AI-powered interview preparation and coaching platform that helps professionals learn interview techniques, practise realistic interviews through natural voice conversations and continuously improve through personalised feedback.

Candidates choose a role and experience level (technology or business), optionally add CV and job-description text, practise in General practice or a workspace, and receive post-call coaching from a five-dimension score.

The platform combines structured learning, an ElevenLabs voice interviewer, optional webcam support and xAI-powered session scoring.

**The product's central promise:**

Practise interviews with AI. Become better at showing what you know, what you can do and the value you can bring to a team.