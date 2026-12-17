// About page content. Team members become an (API) collection in Phase 2.

export const TEAM = Array.from({ length: 8 }, (_, i) => ({
  name: '[Team member name]',
  role: '[Role]',
  img: `team-${i + 1}.jpg`,
  bio: '[Short bio: experience, specialism and what they love building.]',
  linkedin: '#',
}));

export const PILLARS = [
  ['Our history', 'AllyticLabs was founded with a vision to redefine IT excellence: bringing creativity and business analytics together in every project we take on.'],
  ['Our mission', 'To deliver client-centric, transformative IT solutions that help businesses embrace innovation with confidence.'],
  ['Our growth objective', 'Sustainable, global growth through long-term client relationships and strategic partnerships.'],
];

export const VALUES = [
  ['Innovative leadership', 'We lead with ideas and stay close to the work.'],
  ['Future-proof thinking', 'We build on current trends so your systems scale as you grow.'],
  ['Proven success', 'Tailored IT strategies that improve growth and efficiency.'],
  ['Client first', 'Your goals shape every decision we make.'],
];

export const ABOUT_STATS = [
  { value: '[XX]+', label: 'Projects delivered', placeholder: true },
  { value: '[XX]+', label: 'Satisfied clients', placeholder: true },
  { value: '7', label: 'Core services' },
  { value: '8', label: 'Industries served' },
];

export const MANIFESTO = "We build trust in our customers' minds through a unique combination of creativity and business analytics. Every line of code, every model and every design starts with one question: how will this help your business grow?";
