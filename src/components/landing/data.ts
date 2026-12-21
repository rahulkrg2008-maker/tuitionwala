export interface ExamTrack {
  id: string;
  name: string;
  group: string;      // short category shown on the card
  who: string;        // who it is for
  subjects: string[];
  mode: string;       // how we can teach it
  note: string;       // one plain sentence about what the tutor works on
}

// Descriptions are general on purpose: exam patterns, dates and eligibility change every year,
// so the coordinator confirms the current details with each family.
export const EXAMS: ExamTrack[] = [
  { id: 'neet', name: 'NEET (UG)', group: 'Medical entrance', who: 'Class 11–12 and dropper students', subjects: ['Physics', 'Chemistry', 'Biology'], mode: 'Home or Online', note: 'NCERT-first concept building, chapter tests and regular full-length practice.' },
  { id: 'jee', name: 'JEE Main & Advanced', group: 'Engineering entrance', who: 'Class 11–12 and dropper students', subjects: ['Physics', 'Chemistry', 'Mathematics'], mode: 'Home or Online', note: 'Problem-solving depth, timed practice and doubt clearing with subject specialists.' },
  { id: 'cuet', name: 'CUET (UG)', group: 'University entrance', who: 'Class 12 students', subjects: ['Domain subjects', 'English / Language', 'General Test'], mode: 'Home or Online', note: 'Subject revision plus general-test and language practice for the university route.' },
  { id: 'jnv', name: 'JNV Entrance', group: 'School entrance', who: 'Class 5 and Class 8 students', subjects: ['Mental Ability', 'Arithmetic', 'Language'], mode: 'Home or Online', note: 'Early-years reasoning and arithmetic habits with mock papers in the exam style.' },
  { id: 'sainik', name: 'Sainik School Entrance', group: 'School entrance', who: 'Class 5 and Class 8 students', subjects: ['Mathematics', 'English', 'General Knowledge', 'Intelligence'], mode: 'Home or Online', note: 'Balanced coaching across papers with speed and accuracy practice.' },
  { id: 'olympiad', name: 'Olympiads & Scholarships', group: 'Foundation', who: 'Class 6–10 students', subjects: ['Mathematics', 'Science', 'Reasoning', 'English'], mode: 'Home or Online', note: 'Concept stretch beyond the textbook for school-level olympiad and scholarship tests.' },
  { id: 'boards', name: 'Board Exam Preparation', group: 'School boards', who: 'Class 9–12 (CBSE, ICSE, State Boards)', subjects: ['All school subjects'], mode: 'Home or Online', note: 'Syllabus-aligned revision, sample papers and answer-writing practice.' },
  { id: 'ssc', name: 'SSC, Banking & Railways', group: 'Government jobs', who: 'Graduates and final-year students', subjects: ['Quantitative Aptitude', 'Reasoning', 'English', 'General Awareness'], mode: 'Mostly Online', note: 'Shortcut methods, sectional tests and weak-area revision.' },
  { id: 'nda', name: 'NDA & CDS', group: 'Defence entrance', who: 'Class 12 and graduate aspirants', subjects: ['Mathematics', 'English', 'General Knowledge'], mode: 'Home or Online', note: 'Written-exam preparation with steady practice and feedback.' },
  { id: 'clat', name: 'CLAT & Law Entrances', group: 'Law entrance', who: 'Class 12 students', subjects: ['Legal Reasoning', 'Logical Reasoning', 'English', 'Current Affairs'], mode: 'Mostly Online', note: 'Passage-reading speed, reasoning practice and current-affairs revision.' },
  { id: 'upsc', name: 'UPSC & State PSC', group: 'Civil services', who: 'Graduates and working professionals', subjects: ['General Studies', 'Optional subjects', 'Essay'], mode: 'Mostly Online', note: 'Structured study plans with answer-writing and mentor feedback.' },
  { id: 'english', name: 'IELTS & English Tests', group: 'Language', who: 'Students and professionals, in India or abroad', subjects: ['Speaking', 'Writing', 'Reading', 'Listening'], mode: 'Online', note: 'Speaking practice and writing feedback across time zones.' },
];

export interface ServiceRow {
  title: string; text: string; tags: string[]; bullets: string[]; art: 'home' | 'online' | 'exam' | 'speak' | 'mentor' | 'career';
}
export const SERVICES: ServiceRow[] = [
  { title: 'Home tuition across India', text: 'A verified tutor comes to your home for focused one-to-one teaching in your city.', tags: ['Pan India', 'One-to-one', 'At home'], bullets: ['Tutor matched to class, subject, area and timing', 'Free demo class before you commit', 'Attendance, homework and test records in your student panel'], art: 'home' },
  { title: 'Online tuition worldwide', text: 'Live one-to-one classes with the same verified tutors, wherever the student lives.', tags: ['Worldwide', 'Live classes', 'Flexible time zones'], bullets: ['Class timings agreed around your time zone', 'Same demo, tracking and support as home tuition', 'Suited to families abroad and to students in smaller towns'], art: 'online' },
  { title: 'Competitive exam preparation', text: 'Tutors for entrance and recruitment exams, from JNV and Sainik School to NEET, JEE, CUET and UPSC.', tags: ['12 exam tracks', 'Mock practice', 'Doubt clearing'], bullets: ['Subject specialists for each paper', 'Regular tests and review of weak areas', 'Plans for school students, droppers and graduates'], art: 'exam' },
  { title: 'Spoken English', text: 'Everyday speaking confidence, pronunciation and fluency, built through conversation practice.', tags: ['All ages', 'Conversation', 'Online or home'], bullets: ['Speaking practice every session', 'Reading aloud and vocabulary in context', 'IELTS and interview preparation on request'], art: 'speak' },
  { title: 'Academic mentorship', text: 'A mentor who tracks progress, builds study routines and keeps students on course.', tags: ['Study plans', 'Progress reviews'], bullets: ['Weekly goals and monthly progress reports', 'Study routine and exam-stress guidance', 'Parent updates through the panel'], art: 'mentor' },
  { title: 'Career guidance', text: 'Clear direction on streams, courses and exams after Class 10 and Class 12.', tags: ['Class 10–12', 'Stream choice'], bullets: ['Stream and subject selection after Class 10', 'Course and entrance-exam pathways after Class 12', 'One-to-one conversations with students and parents'], art: 'career' },
];

export const PROCESS = [
  { name: 'Share', title: 'Tell us what you need', text: 'Fill the short form with the class, subjects or exam, city and preferred timing. Choose home tuition or online.' },
  { name: 'Match', title: 'We find the right tutor', text: 'Our coordinators check verified tutors for your subject, area and schedule, and share the match with you on WhatsApp.' },
  { name: 'Try', title: 'Attend a demo class', text: 'Meet the tutor and see the teaching style first. Continue only if you are comfortable.' },
  { name: 'Grow', title: 'Learn, track, improve', text: 'Classes begin and attendance, homework, tests and monthly reports appear in the student and tutor panels.' },
];

export const FAQS = [
  { q: 'Which cities do you cover for home tuition?', a: 'We take requests from across India. Tell us your city and area in the form and the coordinator confirms tutor availability near you. If no suitable home tutor is nearby, online classes are the fallback.' },
  { q: 'Can my child study online from abroad?', a: 'Yes. Online classes are one-to-one and timed around your time zone. Mention your country and preferred hours in the request.' },
  { q: 'How are tutors verified?', a: 'Tutors register with identity and qualification documents, and the coordinator team reviews them before any assignment. The safety section above lists what we check.' },
  { q: 'Do you offer a demo class?', a: 'Yes. A demo class comes before you confirm a tutor, so the student and parents can judge the teaching style first.' },
  { q: 'Which competitive exams do you support?', a: 'The exam section above lists the tracks we currently take, including NEET, JEE, CUET, JNV, Sainik School, SSC and banking, NDA and CDS, CLAT, UPSC and IELTS. Ask us if your exam is not listed and we will check for a tutor.' },
  { q: 'How much does it cost?', a: 'Fees depend on class, subject, city and mode. The coordinator shares the details on WhatsApp when your match is ready, before you decide.' },
  { q: 'How do I join as a tutor?', a: 'Use Join as Tutor and fill the registration form. After document review you receive an ID and can log in to the tutor panel to see assigned students.' },
];

export const SAFETY_TUTORS = [
  ['Identity verification', 'Government ID and address proof are checked.'],
  ['Qualification checks', 'Degrees, marksheets and teaching background are reviewed.'],
  ['Code of conduct', 'Punctuality, respect and professional behaviour are expected.'],
  ['Safe teaching space', 'Home classes are held in open, family-accessible study areas.'],
];
export const SAFETY_PARENTS = [
  ['Parent presence welcome', 'We recommend a guardian is nearby during sessions.'],
  ['Demo class first', 'Judge the teaching before you commit.'],
  ['Private details', 'Contact and address details stay confidential.'],
  ['Tutor change support', 'If the fit is wrong, ask the coordinator to find another tutor.'],
];
