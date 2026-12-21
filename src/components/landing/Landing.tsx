import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy, GraduationCap, Globe, Home as HomeIcon, MessageCircle, Plus, Send, Star, Users } from 'lucide-react';
import { Review, WebsiteSettings } from '../../types';
import { StorageService, getWhatsAppLink } from '../../services/storageService';
import { EXAMS, FAQS, PROCESS, SAFETY_PARENTS, SAFETY_TUTORS, SERVICES } from './data';
import { SiteFooter, SiteNav, gsap, ScrollTrigger, reducedMotion, scrollToSection, useMedia } from './parts';

type TuitionMode = 'Home Tuition (India)' | 'Online Classes (Worldwide)';

interface LandingProps {
  settings: WebsiteSettings;
  reviews: Review[];
  onNavigate: (id: string) => void;
  onOpenTuitionForm: (mode?: TuitionMode) => void;
  onOpenTutorRegister: () => void;
  onNotify: (msg: string) => void;
}

/* ───────── Hero ───────── */
const WORDS = ['NEET', 'JEE', 'CUET', 'JNV', 'Sainik School', 'UPSC', 'Class 10', 'IELTS'];

const Morph: React.FC = () => {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'in' | 'out' | 'pre'>('in');
  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => {
      setPhase('out');
      setTimeout(() => {
        setI((n) => (n + 1) % WORDS.length);
        setPhase('pre');
        requestAnimationFrame(() => requestAnimationFrame(() => setPhase('in')));
      }, 520);
    }, 2900);
    return () => clearInterval(id);
  }, []);
  const word = WORDS[i];
  return (
    <span className={`tw-morph ${phase === 'in' ? '' : phase}`} aria-hidden="true">
      {word.split('').map((c, k) => (
        <span key={`${i}-${k}`} className="l" style={{ transitionDelay: `${k * 28}ms` }}>{c === ' ' ? '\u00a0' : c}</span>
      ))}
    </span>
  );
};

const Hero: React.FC<{ onOpenTuitionForm: (mode?: TuitionMode) => void; onOpenTutorRegister: () => void }> = ({ onOpenTuitionForm, onOpenTutorRegister }) => {
  const root = useRef<HTMLElement>(null);
  const sparks = useMemo(() => Array.from({ length: 16 }, (_, k) => ({
    left: `${(k * 61 + 7) % 100}%`, dur: 9 + ((k * 7) % 9), delay: -((k * 5) % 12), dx: ((k % 2 ? 1 : -1) * (14 + ((k * 13) % 40))),
  })), []);

  useLayoutEffect(() => {
    if (reducedMotion() || !root.current) return;
    const ctx = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
      intro
        .from('.tw-sky', { scale: 1.35, filter: 'blur(16px)', duration: 2.2, ease: 'power2.out' }, 0)
        .from('.tw-line > span', { yPercent: 115, duration: 1, stagger: 0.14 }, 0.25)
        .from('.tw-fadeup', { y: 24, opacity: 0, duration: 0.8, stagger: 0.1 }, 0.9)
        .from('.tw-hero-card', { y: 60, opacity: 0, duration: 1 }, 1.1);

      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
        .to('.tw-sky', { scale: 1.55, filter: 'blur(5px)', ease: 'none' }, 0)
        .to('.tw-hero-copy', { scale: 0.9, y: -70, opacity: 0, filter: 'blur(12px)', ease: 'none', duration: 0.55 }, 0)
        .to('.tw-hero-card', { y: -120, opacity: 0, ease: 'none', duration: 0.5 }, 0)
        .fromTo('.tw-mist', { yPercent: 102 }, { yPercent: 0, ease: 'none' }, 0.2);
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section id="top" ref={root} className="tw-hero">
      <div className="tw-stage">
        <div className="tw-sky" />
        <div className="tw-grid" />
        <div className="tw-sparks" aria-hidden="true">
          {sparks.map((s, k) => <i key={k} style={{ left: s.left, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s`, ['--dx' as string]: `${s.dx}px` }} />)}
        </div>
        <div className="tw-hero-copy">
          <span className="tw-pill tw-fadeup"><i />Home tuition across India · Online classes worldwide</span>
          <h1 className="tw-h1">
            <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Tuition Wallah: home and online tutors for NEET, JEE, CUET and school students</span>
            <span className="tw-line" aria-hidden="true"><span>Home &amp; online tutors</span></span>
            <span className="tw-line" aria-hidden="true"><span>for <Morph /> students.</span></span>
          </h1>
          <p className="tw-sub tw-fadeup">Verified one-to-one tutors for school subjects and competitive exams. Better learning. Better future.</p>
          <div className="tw-cta tw-fadeup">
            <button className="tw-btn tw-btn-gold" onClick={() => onOpenTuitionForm()}><GraduationCap size={18} /> Request a Tutor</button>
            <button className="tw-btn tw-btn-line" onClick={onOpenTutorRegister}><Users size={18} /> Join as Tutor</button>
          </div>
          <div className="tw-modes tw-fadeup">
            <span><HomeIcon size={16} color="#f5b800" /> Home tuition across Pan India</span>
            <span><Globe size={16} color="#f5b800" /> Online tuition worldwide</span>
          </div>
        </div>
        <figure className="tw-hero-card" aria-hidden="true" style={{ margin: 0 }}>
          <img src="/hero-graduate.jpg" alt="" />
          <p>Learn today. Lead tomorrow.</p>
        </figure>
        <div className="tw-hint" aria-hidden="true">Scroll<i /></div>
        <div className="tw-mist" />
      </div>
    </section>
  );
};

/* ───────── Manifesto + counters ───────── */
const Counter: React.FC<{ value: number; suffix?: string; label: string }> = ({ value, suffix = '', label }) => {
  const box = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!box.current || !num.current) return;
    if (reducedMotion()) { num.current.textContent = `${value}${suffix}`; return; }
    const ctx = gsap.context(() => {
      const o = { v: 0 };
      gsap.fromTo(box.current, { '--p': 0 }, { '--p': 1, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: box.current, start: 'top 90%', once: true } });
      gsap.to(o, { v: value, duration: 1.6, ease: 'power2.out', onUpdate: () => { if (num.current) num.current.textContent = `${Math.round(o.v)}${suffix}`; }, scrollTrigger: { trigger: box.current, start: 'top 90%', once: true } });
    }, box);
    return () => ctx.revert();
  }, [value, suffix]);
  return <div ref={box} className="tw-stat"><b ref={num}>0{suffix}</b><span>{label}</span></div>;
};

const MANIFESTO = 'We bring [team] verified tutors to every student: home tuition in your city, live online classes [globe] anywhere in the world, and focused preparation for the exams that [growth] shape a future.';

const Manifesto: React.FC = () => {
  const p = useRef<HTMLParagraphElement>(null);
  const parts = useMemo(() => MANIFESTO.split(/(\[[a-z]+\])/g).filter(Boolean), []);
  useLayoutEffect(() => {
    if (reducedMotion() || !p.current) return;
    const ctx = gsap.context(() => {
      const words = p.current!.querySelectorAll('.tw-w');
      gsap.timeline({ scrollTrigger: { trigger: p.current, start: 'top 82%', end: 'bottom 48%', scrub: 0.5 } })
        .to(words, { opacity: 1, stagger: 0.12, duration: 0.3, ease: 'none' });
      gsap.from(p.current!.querySelectorAll('.tw-chip'), { scale: 0, duration: 0.6, ease: 'back.out(2)', stagger: 0.2, scrollTrigger: { trigger: p.current, start: 'top 70%', once: true } });
    }, p);
    return () => ctx.revert();
  }, []);
  return (
    <section id="about" className="tw-sec tw-manifesto">
      <div className="tw-wrap">
        <span className="tw-kicker">Why Tuition Wallah</span>
        <p ref={p} className="m" aria-label={MANIFESTO.replace(/\[[a-z]+\]/g, '')}>
          {parts.map((part, i) => {
            if (part === '[team]') return <span key={i} className="tw-chip" aria-hidden="true"><img src="/hero-students.jpg" alt="" /></span>;
            if (part === '[globe]') return <span key={i} className="tw-chip" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none" stroke="#9a6b00" strokeWidth="2.4"><circle cx="20" cy="20" r="14" /><path d="M6 20h28M20 6c-8 8-8 20 0 28 8-8 8-20 0-28z" /></svg></span>;
            if (part === '[growth]') return <span key={i} className="tw-chip" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none" stroke="#9a6b00" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 32 15 20l7 6 13-16M27 10h8v8" /></svg></span>;
            return part.split(/(\s+)/).map((w, k) => (/^\s+$/.test(w) ? w : <span key={`${i}-${k}`} className="tw-w" aria-hidden="true">{w}</span>));
          })}
        </p>
        <div className="tw-stats">
          <Counter value={12} label="Classes covered, from Class 1 to Class 12" />
          <Counter value={EXAMS.length} label="Competitive exam tracks we teach for" />
          <Counter value={2} label="Ways to learn: at home or online" />
          <Counter value={100} suffix="%" label="One-to-one attention in every class" />
        </div>
      </div>
    </section>
  );
};

/* ───────── Services index ───────── */
const Services: React.FC<{ onOpenTuitionForm: (mode?: TuitionMode) => void }> = ({ onOpenTuitionForm }) => {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="services" className="tw-sec">
      <div className="tw-wrap">
        <div className="tw-svc-head">
          <div>
            <span className="tw-kicker">Services</span>
            <h2 className="tw-h2">Learning support for<br />every <em>student</em>.</h2>
          </div>
          <p className="tw-lede" style={{ margin: 0 }}>Pick a service to see what is included. Everything is taught one-to-one by a verified tutor.</p>
        </div>
        <div className="tw-rows">
          {SERVICES.map((s, i) => (
            <div key={s.title} className={`tw-row ${open === i ? 'open' : ''}`}>
              <button aria-expanded={open === i} aria-controls={`svc-${i}`} onClick={() => setOpen(open === i ? null : i)}>
                <h3>{s.title}</h3>
                <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span className="tg">{s.tags.map((t) => <span key={t} className="tw-tag">{t}</span>)}</span>
                  <span className="tw-plus" aria-hidden="true">+</span>
                </span>
              </button>
              <div className="more" id={`svc-${i}`}>
                <div>
                  <div className="more-in">
                    <p>{s.text}</p>
                    <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
                    <div><button className="tw-btn tw-btn-ink" onClick={() => onOpenTuitionForm()}>Request this <ArrowRight size={16} /></button></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ───────── Competitive exams: horizontal track ───────── */
const Exams: React.FC<{ onOpenTuitionForm: (mode?: TuitionMode) => void }> = ({ onOpenTuitionForm }) => {
  const flat = useMedia('(max-width:899px), (prefers-reduced-motion: reduce)');
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [cur, setCur] = useState(1);

  useLayoutEffect(() => {
    if (flat || !wrap.current || !track.current) return;
    const ctx = gsap.context(() => {
      const dist = () => Math.max(0, track.current!.scrollWidth - window.innerWidth);
      wrap.current!.style.height = `${window.innerHeight + dist()}px`;
      gsap.to(track.current, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: wrap.current, start: 'top top', end: 'bottom bottom', scrub: 0.4, invalidateOnRefresh: true,
          onRefresh: () => { if (wrap.current) wrap.current.style.height = `${window.innerHeight + dist()}px`; },
          onUpdate: (self) => {
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
            setCur(Math.min(EXAMS.length + 1, Math.round(self.progress * EXAMS.length) + 1));
          },
        },
      });
    }, wrap);
    return () => { ctx.revert(); if (wrap.current) wrap.current.style.height = ''; };
  }, [flat]);

  return (
    <section id="exams" className="tw-exams">
      <div ref={wrap} className="tw-track-h">
        <div className="tw-track-stage" style={flat ? { position: 'relative', height: 'auto', padding: '90px 0', display: 'block' } : undefined}>
          <div className="tw-wrap" style={flat ? undefined : { width: '100%' }}>
            <span className="tw-kicker">Competitive exams</span>
            <h2 className="tw-h2" style={{ maxWidth: '16em' }}>From school entrance to <em>civil services</em>.</h2>
            <p className="tw-lede">Twelve exam tracks with subject-specialist tutors, at home or online. {flat ? '' : 'Keep scrolling to move through them.'}</p>
          </div>
          <div className={flat ? 'tw-exams-flat' : ''} style={flat ? { padding: '36px clamp(16px,4vw,40px) 0', maxWidth: 1240, margin: '0 auto' } : undefined}>
            <div ref={track} className="tw-track">
              {EXAMS.map((e) => (
                <article key={e.id} className="tw-ex">
                  <span className="g">{e.group}</span>
                  <h3>{e.name}</h3>
                  <p className="who">For {e.who}</p>
                  <div className="subs">{e.subjects.map((s) => <span key={s}>{s}</span>)}</div>
                  <p className="note">{e.note}</p>
                  <footer><small>{e.mode}</small><button className="tw-btn tw-btn-gold" onClick={() => onOpenTuitionForm()}>Get a tutor</button></footer>
                </article>
              ))}
              <article className="tw-ex tw-ex-end">
                <span className="g">Your exam not listed?</span>
                <h3>Tell us what you are preparing for.</h3>
                <p className="note">We check for a tutor in your subject and city, or online, and confirm on WhatsApp. Exam dates and patterns change each year, so our coordinators share the current details with you.</p>
                <footer><small>Home or Online</small><button className="tw-btn tw-btn-ink" onClick={() => onOpenTuitionForm()}>Ask us</button></footer>
              </article>
            </div>
          </div>
          {!flat && (
            <div className="tw-prog" aria-hidden="true">
              <span>{String(cur).padStart(2, '0')} / {EXAMS.length + 1}</span>
              <span className="bar"><i ref={bar} /></span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

/* ───────── Process: a growing staircase ───────── */
const Process: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const path = useRef<SVGPathElement>(null);
  const [active, setActive] = useState(0);
  const pts = [[50, 304], [115, 236], [185, 168], [251, 100]];
  const d = 'M20 322 H80 V254 H150 V186 H220 V118 H282';

  useLayoutEffect(() => {
    if (!root.current || !path.current) return;
    const len = path.current.getTotalLength();
    if (reducedMotion()) { path.current.style.strokeDasharray = ''; setActive(PROCESS.length - 1); return; }
    path.current.style.strokeDasharray = `${len}`;
    const ctx = gsap.context(() => {
      gsap.fromTo(path.current, { strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.tw-steps', start: 'top 60%', end: 'bottom 70%', scrub: 0.5 } });
      root.current!.querySelectorAll('.tw-step').forEach((el, i) => {
        ScrollTrigger.create({ trigger: el, start: 'top 58%', end: 'bottom 58%', onToggle: (s) => { if (s.isActive) setActive(i); } });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section id="process" ref={root} className="tw-sec">
      <div className="tw-wrap">
        <span className="tw-kicker">How it works</span>
        <h2 className="tw-h2" style={{ maxWidth: '14em' }}>Four steps from <em>request</em> to results.</h2>
        <div className="tw-proc" style={{ marginTop: 56 }}>
          <div className="tw-proc-viz" aria-hidden="true">
            <svg viewBox="0 0 300 350">
              <path d={d} fill="none" stroke="var(--line)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              <path ref={path} d={d} fill="none" stroke="#f5b800" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              {pts.map(([x, y], i) => (
                <g key={i} style={{ transition: 'opacity .4s, transform .4s', opacity: active >= i ? 1 : 0.25, transformOrigin: `${x}px ${y}px`, transform: active === i ? 'scale(1.25)' : 'scale(1)' }}>
                  <circle cx={x} cy={y} r="14" fill={active >= i ? '#f5b800' : 'var(--paper)'} stroke="#f5b800" strokeWidth="3" />
                  <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#0a0a0a">{i + 1}</text>
                </g>
              ))}
              <g style={{ transition: 'opacity .5s', opacity: active === PROCESS.length - 1 ? 1 : 0 }} transform="translate(246 44)">
                <path d="M0 14 22 4l22 10-22 10z" fill="#0a0a0a" /><path d="M10 20v10c6 6 18 6 24 0V20" fill="none" stroke="#0a0a0a" strokeWidth="3" /><path d="M44 14v14" stroke="#f5b800" strokeWidth="3" strokeLinecap="round" />
              </g>
            </svg>
          </div>
          <div className="tw-steps">
            {PROCESS.map((s, i) => (
              <div key={s.name} className={`tw-step ${active === i ? 'on' : ''}`}>
                <small>{s.name}</small>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────── Safety ───────── */
const Safety: React.FC<{ settings: WebsiteSettings; onNavigate: (id: string) => void }> = ({ settings, onNavigate }) => (
  <section id="safety" className="tw-sec tw-safety">
    <div className="tw-wrap">
      <span className="tw-kicker">Safety first</span>
      <h2 className="tw-h2" style={{ maxWidth: '15em' }}>Verified tutors, and parents always <em>in control</em>.</h2>
      <div className="tw-two">
        {[['How we verify tutors', SAFETY_TUTORS], ['What parents can expect', SAFETY_PARENTS]].map(([title, list]) => (
          <div className="tw-box" key={title as string}>
            <h3>{title as string}</h3>
            <ul>{(list as string[][]).map(([t, d]) => <li key={t}><CheckCircle2 size={20} /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 30 }}>
        <button className="tw-btn tw-btn-ink" onClick={() => onNavigate('safety-policy')}>Read the safety policy <ArrowRight size={16} /></button>
        <a className="tw-btn tw-btn-line" href={getWhatsAppLink(settings.whatsappNumber, 'Hello Tuition Wallah Coordinator, I have a safety question or feedback.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Report a concern</a>
      </div>
    </div>
  </section>
);

/* ───────── Reviews ───────── */
const Voices: React.FC<{ reviews: Review[]; onNotify: (m: string) => void }> = ({ reviews, onNotify }) => {
  const list = reviews.filter((r) => r.status === 'Approved');
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ parentName: '', studentInfo: '', locality: '', rating: 5, comment: '' });
  const [err, setErr] = useState('');
  const n = list.length;
  const r = list[i % Math.max(n, 1)];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.parentName.trim() || !f.comment.trim()) { setErr('Please add your name and a few words about your experience.'); return; }
    try {
      await StorageService.addReview({ parentName: f.parentName.trim(), studentInfo: f.studentInfo.trim() || 'Parent', locality: f.locality.trim() || 'India', rating: f.rating, comment: f.comment.trim() });
    } catch (x: any) { setErr(x?.message || 'Could not submit your review. Please try again.'); return; }
    onNotify('Thank you! Your feedback has been sent for coordinator review.');
    setForm(false); setErr(''); setF({ parentName: '', studentInfo: '', locality: '', rating: 5, comment: '' });
  };
  const field: React.CSSProperties = { width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(245,184,0,.4)', background: 'rgba(255,255,255,.06)', color: '#fff', font: 'inherit' };

  return (
    <section id="voices" className={`tw-voices tw-sec ${paused ? 'paused' : ''}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="tw-wrap">
        <span className="tw-kicker" style={{ color: '#f5b800' }}>What families say</span>
        {r ? (
          <>
            <figure className="tw-q" key={i} aria-live="polite" style={{ margin: 0 }}>
              <blockquote>{r.comment}</blockquote>
              <figcaption>{r.parentName}<span>{r.studentInfo} · {r.locality}</span></figcaption>
            </figure>
            <div style={{ display: 'flex', gap: 3, marginTop: 14 }} aria-label={`${r.rating} out of 5 stars`}>{Array.from({ length: r.rating }).map((_, k) => <Star key={k} size={16} fill="#f5b800" color="#f5b800" />)}</div>
            <div className="tw-qbar">
              {list.map((_, k) => (
                <button key={k} aria-label={`Show review ${k + 1}`} className={k < i % n ? 'done' : k === i % n ? 'cur' : ''} onClick={() => setI(k)}>
                  <i onAnimationEnd={() => k === i % n && setI((v) => (v + 1) % n)} style={{ ['--dur' as string]: '7s' }} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <h2 className="tw-h2" style={{ maxWidth: '14em' }}>Be the first family to share an <em>experience</em>.</h2>
        )}
        <div className="tw-rev-add">
          {!form ? <button className="tw-btn tw-btn-line" style={{ color: '#f5b800' }} onClick={() => setForm(true)}>Share your experience</button> : (
            <form onSubmit={submit} style={{ display: 'grid', gap: 10, maxWidth: 560, marginTop: 8 }}>
              <input style={field} placeholder="Your name" value={f.parentName} onChange={(e) => setF({ ...f, parentName: e.target.value })} />
              <input style={field} placeholder="Student class or exam (optional)" value={f.studentInfo} onChange={(e) => setF({ ...f, studentInfo: e.target.value })} />
              <input style={field} placeholder="City / country (optional)" value={f.locality} onChange={(e) => setF({ ...f, locality: e.target.value })} />
              <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}>Rating
                <select style={{ ...field, width: 'auto' }} value={f.rating} onChange={(e) => setF({ ...f, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((v) => <option key={v} value={v} style={{ color: '#000' }}>{v} stars</option>)}</select>
              </label>
              <textarea style={{ ...field, minHeight: 100 }} placeholder="Tell us about your experience" value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
              {err && <p role="alert" style={{ color: '#ffb4a8', margin: 0 }}>{err}</p>}
              <div style={{ display: 'flex', gap: 10 }}><button className="tw-btn tw-btn-gold" type="submit"><Send size={16} /> Submit</button><button type="button" className="tw-btn tw-btn-line" style={{ color: '#fff' }} onClick={() => setForm(false)}>Cancel</button></div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

/* ───────── Ways to start ───────── */
const Plan: React.FC<{ feat?: boolean; badge?: string; title: string; text: string; items: string[]; cta: string; onClick: () => void }> = ({ feat, badge, title, text, items, cta, onClick }) => {
  const el = useRef<HTMLDivElement>(null);
  const fine = useMedia('(hover:hover)');
  const mv = (e: React.PointerEvent) => {
    const b = el.current!.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    el.current!.style.setProperty('--mx', `${x * 100}%`); el.current!.style.setProperty('--my', `${y * 100}%`);
    if (fine && !reducedMotion()) el.current!.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg)`;
  };
  return (
    <div ref={el} className={`tw-plan ${feat ? 'feat' : ''}`} onPointerMove={mv} onPointerLeave={() => { if (el.current) el.current.style.transform = ''; }}>
      {feat && <span className="shell" />}
      {badge && <span className="tw-badge">{badge}</span>}
      <h3>{title}</h3>
      <p>{text}</p>
      <ul>{items.map((t) => <li key={t}><Check size={16} />{t}</li>)}</ul>
      <button className={`tw-btn ${feat ? 'tw-btn-gold' : 'tw-btn-ink'}`} onClick={onClick}>{cta} <ArrowRight size={16} /></button>
    </div>
  );
};

const Start: React.FC<{ onOpenTuitionForm: (mode?: TuitionMode) => void; onOpenTutorRegister: () => void }> = ({ onOpenTuitionForm, onOpenTutorRegister }) => (
  <section id="start" className="tw-sec">
    <div className="tw-wrap">
      <span className="tw-kicker">Get started</span>
      <h2 className="tw-h2" style={{ maxWidth: '14em' }}>Choose how you want to <em>begin</em>.</h2>
      <div className="tw-start">
        <Plan title="Home tuition" text="A verified tutor visits your home, anywhere in India." items={['One-to-one at your doorstep', 'Free demo class first', 'Tutor matched to your area and timing']} cta="Request a home tutor" onClick={() => onOpenTuitionForm('Home Tuition (India)')} />
        <Plan feat badge="Worldwide" title="Online classes" text="Live one-to-one lessons for students in India or abroad." items={['Timings set for your time zone', 'Same verified tutors', 'Exams, school subjects and Spoken English']} cta="Request online classes" onClick={() => onOpenTuitionForm('Online Classes (Worldwide)')} />
        <Plan title="Teach with us" text="Graduates, teachers and subject experts can join our tutor network." items={['Register and get verified', 'Receive assignments by subject and city', 'Track classes in your tutor panel']} cta="Join as tutor" onClick={onOpenTutorRegister} />
      </div>
    </div>
  </section>
);

/* ───────── FAQ + ask ───────── */
const Faq: React.FC<{ settings: WebsiteSettings }> = ({ settings }) => {
  const [open, setOpen] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState('');
  const num = `+91 ${settings.whatsappNumber}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(num); } catch { /* clipboard blocked */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  return (
    <section id="faq" className="tw-sec" style={{ background: 'var(--paper2)' }}>
      <div className="tw-wrap tw-faq">
        <div>
          <span className="tw-kicker">Questions</span>
          <h2 className="tw-h2" style={{ marginBottom: 34 }}>Things families <em>ask</em> us.</h2>
          {FAQS.map((x, i) => (
            <div key={x.q} className={`tw-qa ${open === i ? 'open' : ''}`}>
              <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{x.q}<span className="tw-plus" aria-hidden="true">+</span></button>
              <div className="a"><div><p>{x.a}</p></div></div>
            </div>
          ))}
        </div>
        <aside className="tw-ask" id="contact">
          <h3>Still have a question?</h3>
          <p>Message the coordinator team. We usually reply on WhatsApp.</p>
          <button className="tw-copy" onClick={copy} aria-label={`Copy phone number ${num}`}><span>{num}</span><span style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>{copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}</span></button>
          <span role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{copied ? 'Phone number copied' : ''}</span>
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Type your question…" aria-label="Your question" style={{ minHeight: 96, borderRadius: 14, padding: 14, border: '1px solid rgba(245,184,0,.4)', background: 'rgba(255,255,255,.06)', color: '#fff', font: 'inherit', resize: 'vertical' }} />
          <a className="tw-btn tw-btn-gold" href={getWhatsAppLink(settings.whatsappNumber, msg.trim() ? `Hello Tuition Wallah, ${msg.trim()}` : 'Hello Tuition Wallah, I have a question.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> Send on WhatsApp</a>
          <a style={{ color: '#f5b800', fontWeight: 700, fontSize: 14 }} href={`https://www.instagram.com/${settings.instagramProfile || 'tuition__wallah_'}/`} target="_blank" rel="noopener noreferrer">or message us on Instagram</a>
        </aside>
      </div>
    </section>
  );
};

/* ───────── Finale ───────── */
const Finale: React.FC<{ onOpenTuitionForm: (mode?: TuitionMode) => void; settings: WebsiteSettings }> = ({ onOpenTuitionForm, settings }) => {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion() || !root.current) return;
    const ctx = gsap.context(() => {
      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
        .fromTo('.tw-fin-win', { width: () => Math.min(window.innerWidth * 0.86, 980), height: () => Math.min(window.innerHeight * 0.64, 560), borderRadius: 32 }, { width: () => window.innerWidth, height: () => window.innerHeight, borderRadius: 0, ease: 'none', duration: 0.7 }, 0)
        .to('.tw-fin-copy', { opacity: 1, y: 0, ease: 'none', duration: 0.3 }, 0.55);
    }, root);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={root} className="tw-fin-h">
      <div className="tw-fin-stage">
        <div className="tw-fin-win">
          <div className="sky" />
          <img src="/hero-students.jpg" alt="" />
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
            <div className="tw-fin-copy">
              <h2>Ready to find the right <em>tutor</em>?</h2>
              <p>Tell us the class, subject or exam and your city. We will come back with a verified match.</p>
              <div className="tw-cta">
                <button className="tw-btn tw-btn-gold" onClick={() => onOpenTuitionForm()}><GraduationCap size={18} /> Request a Tutor</button>
                <a className="tw-btn tw-btn-line" href={getWhatsAppLink(settings.whatsappNumber, 'Hello Tuition Wallah, I need a tutor.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> WhatsApp us</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────── Page ───────── */
export const Landing: React.FC<LandingProps> = ({ settings, reviews, onNavigate, onOpenTuitionForm, onOpenTutorRegister, onNotify }) => {
  const [active, setActive] = useState('');
  useEffect(() => {
    const ids = ['services', 'exams', 'process', 'safety', 'voices', 'faq'];
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight / 2;
      let cur = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) cur = id;
      }
      const contact = document.getElementById('contact');
      if (contact) {
        const r = contact.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) cur = 'contact';
      }
      setActive(cur);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 400);
    const onFonts = () => ScrollTrigger.refresh();
    (document as any).fonts?.ready?.then(onFonts);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="tw-root">
      <a className="tw-skip" href="#services" onClick={(e) => { e.preventDefault(); scrollToSection('services'); }}>Skip to content</a>
      <SiteNav settings={settings} active={active} onNavigate={onNavigate} onOpenTuitionForm={onOpenTuitionForm} onOpenTutorRegister={onOpenTutorRegister} />
      <main>
        <Hero onOpenTuitionForm={onOpenTuitionForm} onOpenTutorRegister={onOpenTutorRegister} />
        <Manifesto />
        <Services onOpenTuitionForm={onOpenTuitionForm} />
        <Exams onOpenTuitionForm={onOpenTuitionForm} />
        <Process />
        <Safety settings={settings} onNavigate={onNavigate} />
        <Voices reviews={reviews} onNotify={onNotify} />
        <Start onOpenTuitionForm={onOpenTuitionForm} onOpenTutorRegister={onOpenTutorRegister} />
        <Faq settings={settings} />
        <Finale onOpenTuitionForm={onOpenTuitionForm} settings={settings} />
      </main>
      <SiteFooter settings={settings} onNavigate={onNavigate} onOpenTuitionForm={onOpenTuitionForm} onOpenTutorRegister={onOpenTutorRegister} />
    </div>
  );
};
