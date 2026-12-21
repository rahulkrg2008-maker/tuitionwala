import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, GraduationCap, Menu, UserRound, X, Instagram, MessageCircle, Phone, Mail } from 'lucide-react';
import { WebsiteSettings } from '../../types';
import { getWhatsAppLink } from '../../services/storageService';
import { EXAMS, SERVICES } from './data';
import { LOGO_IMG } from '../../assets/images';
import './landing.css';

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useMedia(query: string) {
  const [m, setM] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

export const SECTION_IDS: Record<string, string> = {
  home: 'top', classes: 'services', services: 'services', exams: 'exams', 'how-it-works': 'process', process: 'process',
  safety: 'safety', about: 'about', reviews: 'voices', faq: 'faq', contact: 'contact',
};

export function scrollToSection(id: string, instant = false) {
  const target = SECTION_IDS[id] || id;
  const behavior = instant || reducedMotion() ? 'auto' : 'smooth';
  if (target === 'top') { window.scrollTo({ top: 0, behavior }); return; }
  document.getElementById(target)?.scrollIntoView({ behavior, block: 'start' });
}

const NAV = [
  ['services', 'Services'], ['exams', 'Exams'], ['process', 'How it works'], ['safety', 'Safety'], ['voices', 'Reviews'], ['faq', 'FAQ'], ['contact', 'Contact'],
] as const;

type TuitionMode = 'Home Tuition (India)' | 'Online Classes (Worldwide)';

interface NavProps {
  settings: WebsiteSettings;
  active?: string;
  solid?: boolean;
  onNavigate: (id: string) => void;
  onOpenTuitionForm: (mode?: TuitionMode) => void;
  onOpenTutorRegister: () => void;
}

export const SiteNav: React.FC<NavProps> = ({ settings, active, solid, onNavigate, onOpenTuitionForm, onOpenTutorRegister }) => {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useLayoutEffect(() => {
    if (reducedMotion() || !ref.current) return;
    const ctx = gsap.context(() => { gsap.fromTo(ref.current, { yPercent: -100 }, { yPercent: 0, duration: 0.8, ease: 'power3.out', delay: 0.1 }); }, ref);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', key); };
  }, [open]);

  const go = (id: string) => { setOpen(false); onNavigate(id); };

  return (
    <>
      <header ref={ref} className={`tw-nav ${solid || scrolled ? 'solid' : ''}`}>
        <div className="tw-wrap tw-nav-in">
          <div className="tw-nav-l">
            <button
              className="tw-burger tw-burger-left"
              aria-label="Open menu"
              aria-controls="tw-main-menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            ><Menu size={22} /></button>
            <button className="tw-brand" onClick={() => go('home')} aria-label="Tuition Wallah, back to top">
              <img src={LOGO_IMG} alt="" />
              <span style={{ minWidth: 0 }}><b>TUITION WALLAH</b><small>Learn • Grow • Achieve</small></span>
            </button>
          </div>
          <nav className="tw-links" aria-label="Main">
            {NAV.map(([id, label]) => (
              <button key={id} className={active === id ? 'on' : ''} aria-current={active === id ? 'true' : undefined} onClick={() => go(id)}>{label}</button>
            ))}
          </nav>
          <div className="tw-nav-r">
            <a className="tw-login" href="/tutor/login"><UserRound size={16} /> Tutor Login</a>
          </div>
        </div>
      </header>
      {open && (
        <div id="tw-main-menu" className="tw-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="tw-burger tw-menu-x" aria-label="Close menu" onClick={() => setOpen(false)}><X size={22} /></button>
          <div className="tw-mgroup">
            <button className="i" onClick={() => go('services')}>Services <ArrowRight size={22} color="#f5b800" /></button>
            <div className="tw-msub" aria-label="All services">
              {SERVICES.map((s) => <button key={s.title} type="button" onClick={() => go('services')}>{s.title}</button>)}
            </div>
          </div>
          <button className="i" onClick={() => { setOpen(false); onOpenTuitionForm('Home Tuition (India)'); }}>Home Tuition <ArrowRight size={22} color="#f5b800" /></button>
          <button className="i" onClick={() => { setOpen(false); onOpenTuitionForm('Online Classes (Worldwide)'); }}>Online Class <ArrowRight size={22} color="#f5b800" /></button>
          <div className="tw-mgroup">
            <button className="i" onClick={() => go('exams')}>All Exams <ArrowRight size={22} color="#f5b800" /></button>
            <div className="tw-msub" aria-label="All exams">
              {EXAMS.map((e) => <button key={e.id} type="button" onClick={() => go('exams')}>{e.name}</button>)}
            </div>
          </div>
          <a className="i" href="/tutor/login">Tutor Login <ArrowRight size={22} color="#f5b800" /></a>
          <a className="i" href="/student/login">Student Login <ArrowRight size={22} color="#f5b800" /></a>
          <div className="tw-mmore" aria-label="More pages">
            {NAV.filter(([id]) => id !== 'services' && id !== 'exams').map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)}>{label}</button>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 12, marginTop: 24 }}>
            <button className="tw-btn tw-btn-gold" onClick={() => { setOpen(false); onOpenTuitionForm('Home Tuition (India)'); }}><GraduationCap size={18} /> Request a Tutor</button>
            <button className="tw-btn tw-btn-line" style={{ color: '#f5b800' }} onClick={() => { setOpen(false); onOpenTutorRegister(); }}>Join as Tutor</button>
            <a className="tw-btn tw-btn-line" style={{ color: '#fff' }} href={getWhatsAppLink(settings.whatsappNumber, 'Hello Tuition Wallah, I need a tutor.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> WhatsApp +91 {settings.whatsappNumber}</a>
          </div>
        </div>
      )}
    </>
  );
};

function Clock() {
  const [t, setT] = useState('');
  useEffect(() => {
    const f = () => setT(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date()));
    f();
    const id = setInterval(f, 15000);
    return () => clearInterval(id);
  }, []);
  return <span aria-label="Current time in India">India · {t}</span>;
}

export const SiteFooter: React.FC<{ settings: WebsiteSettings; onNavigate: (id: string) => void; onOpenTuitionForm: () => void; onOpenTutorRegister: () => void }> = ({ settings, onNavigate, onOpenTuitionForm, onOpenTutorRegister }) => {
  const mark = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion() || !mark.current) return;
    const ctx = gsap.context(() => {
      gsap.from(mark.current!.querySelectorAll('span'), { yPercent: 70, opacity: 0, stagger: 0.04, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: mark.current, start: 'top 95%' } });
    }, mark);
    return () => ctx.revert();
  }, []);
  const insta = `https://www.instagram.com/${settings.instagramProfile || 'tuition__wallah_'}/`;
  return (
    <footer className="tw-root tw-foot">
      <div className="tw-wrap">
        <div className="tw-foot-g">
          <div>
            <div className="tw-brand" style={{ cursor: 'default' }}><img src={LOGO_IMG} alt="" /><span><b>TUITION WALLAH</b><small>Learn • Grow • Achieve</small></span></div>
            <p style={{ marginTop: 18 }}>Home tuition across India and one-to-one online classes worldwide, with verified tutors.</p>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>{NAV.map(([id, label]) => <li key={id}><button onClick={() => onNavigate(id)}>{label}</button></li>)}</ul>
          </div>
          <div>
            <h4>Get started</h4>
            <ul>
              <li><button onClick={onOpenTuitionForm}>Request a tutor</button></li>
              <li><button onClick={onOpenTutorRegister}>Join as tutor</button></li>
              <li><a href="/tutor/login">Tutor login</a></li>
              <li><a href="/student/login">Student login</a></li>
              <li><a href="/admin">Coordinator login</a></li>
            </ul>
          </div>
          <div>
            <h4>Contact</h4>
            <ul>
              <li><a href={`tel:+91${settings.whatsappNumber}`}><Phone size={14} style={{ display: 'inline', marginRight: 8 }} />+91 {settings.whatsappNumber}</a></li>
              <li><a href={getWhatsAppLink(settings.whatsappNumber, 'Hello Tuition Wallah, I need a tutor.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} style={{ display: 'inline', marginRight: 8 }} />WhatsApp</a></li>
              <li><a href={insta} target="_blank" rel="noopener noreferrer"><Instagram size={14} style={{ display: 'inline', marginRight: 8 }} />@{settings.instagramProfile || 'tuition__wallah_'}</a></li>
              {settings.email && <li><a href={`mailto:${settings.email}`}><Mail size={14} style={{ display: 'inline', marginRight: 8 }} />{settings.email}</a></li>}
            </ul>
          </div>
        </div>
        <div className="tw-foot-b">
          <span>© 2026 Tuition Wallah. All rights reserved.</span>
          <span style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <button style={{ background: 'none', border: 0, color: 'inherit' }} onClick={() => onNavigate('privacy')}>Privacy</button>
            <button style={{ background: 'none', border: 0, color: 'inherit' }} onClick={() => onNavigate('terms')}>Terms</button>
            <button style={{ background: 'none', border: 0, color: 'inherit' }} onClick={() => onNavigate('safety-policy')}>Safety policy</button>
          </span>
          <Clock />
        </div>
        <div ref={mark} className="tw-mark" aria-hidden="true" style={{ overflow: 'hidden' }}>
          {'TUITION WALLAH'.split('').map((c, i) => <span key={i}>{c === ' ' ? '\u00a0' : c}</span>)}
        </div>
      </div>
    </footer>
  );
};

/* Small illustrations shown in the services preview card */
export const ServiceArt: React.FC<{ kind: string; on: boolean }> = ({ kind, on }) => {
  const g = '#f5b800', g2 = '#ffd24d';
  const common = { className: on ? 'on' : '', viewBox: '0 0 260 170', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': true } as const;
  switch (kind) {
    case 'home': return (<svg {...common}><circle cx="200" cy="40" r="22" fill={g} opacity=".85" /><path d="M60 100 130 48l70 52v44H60z" fill="none" stroke={g2} strokeWidth="5" strokeLinejoin="round" /><rect x="112" y="108" width="36" height="36" fill={g} /><path d="M20 150h220" stroke={g} strokeWidth="4" strokeLinecap="round" /></svg>);
    case 'online': return (<svg {...common}><rect x="52" y="34" width="156" height="94" rx="10" fill="none" stroke={g2} strokeWidth="5" /><path d="M30 142h200" stroke={g} strokeWidth="6" strokeLinecap="round" /><circle cx="130" cy="82" r="30" fill="none" stroke={g} strokeWidth="4" /><path d="M100 82h60M130 52c-18 16-18 44 0 60 18-16 18-44 0-60z" fill="none" stroke={g} strokeWidth="3" /></svg>);
    case 'exam': return (<svg {...common}><rect x="60" y="22" width="110" height="130" rx="10" fill="none" stroke={g2} strokeWidth="5" /><path d="M80 58l10 10 18-20M80 100l10 10 18-20" fill="none" stroke={g} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M122 62h32M122 104h32" stroke={g2} strokeWidth="5" strokeLinecap="round" /><circle cx="190" cy="48" r="26" fill={g} /><path d="M180 48l7 8 13-15" fill="none" stroke="#0a0a0a" strokeWidth="5" strokeLinecap="round" /></svg>);
    case 'speak': return (<svg {...common}><path d="M40 40h110a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12H88l-26 22V108H40a12 12 0 0 1-12-12V52a12 12 0 0 1 12-12z" fill="none" stroke={g2} strokeWidth="5" strokeLinejoin="round" /><path d="M170 78h50a12 12 0 0 1 12 12v34a12 12 0 0 1-12 12h-14v18l-22-18h-14" fill={g} stroke={g} strokeWidth="5" strokeLinejoin="round" opacity=".9" /></svg>);
    case 'mentor': return (<svg {...common}><path d="M30 148h200" stroke={g} strokeWidth="5" strokeLinecap="round" /><rect x="48" y="104" width="34" height="44" fill={g2} opacity=".6" /><rect x="100" y="76" width="34" height="72" fill={g2} opacity=".8" /><rect x="152" y="44" width="34" height="104" fill={g} /><path d="M52 90 118 62l36-26" fill="none" stroke={g2} strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" /></svg>);
    default: return (<svg {...common}><path d="M130 24v128" stroke={g2} strokeWidth="6" strokeLinecap="round" /><path d="M130 40h72l16 14-16 14h-72zM130 86H58l-16 14 16 14h72z" fill="none" stroke={g} strokeWidth="5" strokeLinejoin="round" /><path d="M100 152h60" stroke={g} strokeWidth="6" strokeLinecap="round" /></svg>);
  }
};
