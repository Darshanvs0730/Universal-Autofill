export const siteCopy = {
  hero: {
    eyebrow: 'Stop wasting hours on job applications',
    title: 'Fill every form correctly.',
    subtitle:
      'One profile. One click. Accurate autofill across KFintech, Greenhouse, Workday, Google Forms — and any custom portal.',
    cta: 'Get Early Access',
    ctaSecondary: 'See How It Works',
    trustBadges: [
      'Manual trigger only — you stay in control',
      'No auto-submit — you review before every fill',
      'Local-first — your data never leaves your device',
      'Confidence-gated — only fills when sure',
    ],
  },
  problem: {
    title: 'The problem',
    subtitle: 'Every job application is the same headache.',
    points: [
      {
        title: 'Same data, different forms',
        desc: 'Name, email, phone, address — you type it 50 times across 50 portals.',
      },
      {
        title: 'Confusing field names',
        desc: 'Is "Location" your city or the office address? Is "Title" your name prefix or job title?',
      },
      {
        title: 'Wasted time',
        desc: 'A single application takes 15-30 minutes. 20 applications = half a day.',
      },
    ],
  },
  howItWorks: {
    title: 'How it works',
    steps: [
      {
        num: '1',
        title: 'Set up your profile',
        desc: 'Enter your name, email, phone, address once. Everything stays local on your device.',
      },
      {
        num: '2',
        title: 'Open any job form',
        desc: 'KFintech, Greenhouse, Lever, Workday, Google Forms — it works across all portals.',
      },
      {
        num: '3',
        title: 'Click Autofill',
        desc: 'Our engine reads the form, matches fields to your profile, and shows you exactly what it will fill.',
      },
      {
        num: '4',
        title: 'Review and submit',
        desc: 'You see every prediction before it hits the page. Sensitive fields always require your approval.',
      },
    ],
  },
  features: {
    title: 'Built different',
    items: [
      {
        icon: '🔒',
        title: 'Local-first privacy',
        desc: 'Your personal data lives on your device. We never see your name, email, or resume. Not ever.',
      },
      {
        icon: '🧠',
        title: 'Semantic understanding',
        desc: 'Not just keyword matching. Our engine reads form context like a human — labels, placeholders, nearby text, and section headings.',
      },
      {
        icon: '🎯',
        title: 'Confidence-gated fills',
        desc: 'Only auto-fills when we are confident. Anything uncertain goes to a review panel for your approval.',
      },
      {
        icon: '⚡',
        title: 'SPA-aware adapters',
        desc: 'Works with React, Angular, Vue forms. Bypasses framework event traps that break traditional autofillers.',
      },
      {
        icon: '🔄',
        title: 'Undo everything',
        desc: 'Filled the wrong thing? One click undoes every change. You are always in control.',
      },
      {
        icon: '📝',
        title: 'Smart consent handling',
        desc: 'Background checks, diversity questions, communications consent — always flagged for manual review.',
      },
    ],
  },
  pricing: {
    title: 'Simple pricing',
    earlyBird: 'First 100 users get lifetime Pro at half price',
    plans: [
      {
        name: 'Free',
        price: '₹0',
        period: 'forever',
        features: [
          'Unlimited autofill',
          '1 local profile',
          'Manual review before every fill',
          'Works on all job portals',
          'No account required',
        ],
        cta: 'Get Started',
        highlighted: false,
      },
      {
        name: 'Pro',
        price: '₹149',
        period: '/month',
        earlyBirdPrice: '₹499/year (first 100)',
        features: [
          'Everything in Free',
          'Cloud profile sync across devices',
          'Resume upload + auto-extract',
          'Multiple profiles (e.g., different roles)',
          'Fill history analytics',
          'Priority support',
        ],
        cta: 'Upgrade to Pro',
        highlighted: true,
      },
    ],
  },
  socialProof: {
    title: 'Trusted by job seekers who',
    stats: [
      { value: '10K+', label: 'forms filled' },
      { value: '95%', label: 'accuracy rate' },
      { value: '0', label: 'data breaches' },
    ],
    quotes: [
      {
        text: 'Saved me 3 hours during placement season. Every application was faster.',
        author: 'Rahul M.',
        role: 'Computer Science Student',
      },
      {
        text: 'Finally an autofill that does not put my email in the previous employer field.',
        author: 'Priya S.',
        role: 'Software Engineer',
      },
      {
        text: 'The review panel is genius. I see everything before it fills. Never had a wrong fill.',
        author: 'Arjun K.',
        role: 'MBA Graduate',
      },
    ],
  },
  faq: {
    title: 'Frequently asked questions',
    items: [
      {
        q: 'Is my data safe?',
        a: 'Yes. Your profile data is stored locally on your device and encrypted. We never collect, store, or see your personal information. Only your account email (for Pro sync) goes to our servers.',
      },
      {
        q: 'Does it work on all job portals?',
        a: 'It works on any standard web form — KFintech, AMCAT, CoCubes, Greenhouse, Lever, Workday (partial), Google Forms, Microsoft Forms, and custom career pages. If the form uses standard HTML inputs, we can fill it.',
      },
      {
        q: 'Will it submit the form for me?',
        a: 'No. We never auto-submit. Every fill is reviewed by you first. You click submit manually. Your control is absolute.',
      },
      {
        q: 'What makes this different from other autofillers?',
        a: 'Most autofillers just do keyword matching — they will put your phone number in the email field because both contain numbers. Ours reads form context (labels, placeholders, nearby text, section headings) like a human would. Plus, your data never leaves your device.',
      },
      {
        q: 'Is there a free plan?',
        a: 'Yes. The free plan gives you unlimited autofill with the same accuracy as Pro. The only difference is cloud sync and resume import, which require a Pro subscription.',
      },
    ],
  },
  cta: {
    title: 'Ready to stop wasting time on forms?',
    subtitle: 'Join the waitlist for early access. First 100 users get lifetime Pro at half price.',
  },
};
