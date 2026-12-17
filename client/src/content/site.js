// Company-wide and home page content.
// Phase 2: items marked (API) move to MongoDB and are served by the Express API.

export const COMPANY = {
  name: 'AllyticLabs',
  tagline: 'Creativity and analytics, engineered into software that grows your business.',
  address: 'Suite No. 649, KC Arcade, CSEZ, Ernakulam, Kerala, India',
  phone: '+91 81379 79143',
  phoneHref: 'tel:+918137979143',
  hours: 'Mon – Fri, 8:00 – 16:00 IST',
  socials: [
    { label: 'LinkedIn', href: '#', icon: 'linkedin' },
    { label: 'Instagram', href: '#', icon: 'instagram' },
    { label: 'X', href: '#', icon: 'x' },
  ],
};

// `to: null` marks a page that doesn't exist yet (rendered as a placeholder link).
// `to` values that start with "/#" scroll to a section on the home page.
export const NAV_LINKS = [
  { label: 'About', to: '/about', match: '/about' },
  { label: 'Services', to: '/#services', section: 'services' },
  { label: 'Solutions', to: '/#solutions', section: 'solutions', match: '/solutions' },
  { label: 'Work', to: '/#work', section: 'work' },
  { label: 'Blog', to: '/blog', match: '/blog' },
  { label: 'Contact', to: '/#contact', section: 'contact' },
];

export const FOOTER_COMPANY_LINKS = [
  { label: 'About us', to: '/about' },
  { label: 'Case studies', to: '/#work' },
  { label: 'Blog', to: '/blog' },
  { label: 'Careers', to: null },
  { label: 'Contact', to: '/#contact' },
];

export const LEGAL_LINKS = [
  { label: 'Privacy policy', to: null },
  { label: 'Terms & conditions', to: null },
  { label: 'Cookies', to: null },
];

export const HERO_TICKER = ['Artificial Intelligence', 'Machine Learning', 'Web Development', 'App Development', 'Software Development', 'Cyber Security', 'Digital Marketing'];

export const HOME_STATS = [
  { value: '[XX]+', label: 'Projects delivered', placeholder: true },
  { value: '[XX]%', label: 'On-time delivery', placeholder: true },
  { countTo: 7, label: 'Core services' },
  { countTo: 8, label: 'Industries served' },
];

export const ABOUT_CHECKS = ['Innovative leadership', 'Future-proof solutions', 'Proven success', 'Client-centric delivery', 'Digital transformation', 'IT strategy'];

export const SERVICES = [
  { title: 'Artificial Intelligence', text: 'Automation, insights and intelligent decision-making built into your workflows.', icon: 'M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8z' },
  { title: 'Machine Learning', text: 'Models trained on your data to predict, classify and personalise at scale.', icon: 'M5 18l4-8 4 4 6-9M15 5h4v4' },
  { title: 'Software Development', text: 'Custom, scalable software engineered around how your business runs.', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  { title: 'Web Development', text: 'Fast, responsive, user-focused websites and web platforms.', icon: 'M3 5h18v14H3zM3 9h18' },
  { title: 'App Development', text: 'Intuitive, goal-driven mobile apps for iOS and Android.', icon: 'M7 3h10v18H7zM11 18h2' },
  { title: 'Cyber Security', text: 'Resilient, threat-aware protection for your systems and data.', icon: 'M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6zM9 12l2 2 4-4' },
];

// Options in the contact form "Service" select (must match the API's allowed values in Phase 2).
export const SERVICE_OPTIONS = ['Artificial Intelligence', 'Machine Learning', 'Software Development', 'Web Development', 'App Development', 'Cyber Security', 'Digital Marketing'];

export const SPOTLIGHT_POINTS = ['Predictive analytics & forecasting', 'Process automation', 'AI features in mobile apps', 'Custom ML models on your data', 'Real-time business dashboards', 'Secure, scalable deployment'];

export const PROCESS_STEPS = [
  { title: 'Discover', text: 'We study your goals, users and data to define the right problem before writing a line of code.', img: 'step-discover.jpg', alt: 'Magnifying glass over a network of connected points' },
  { title: 'Design', text: 'Architecture, flows and interfaces shaped around measurable business outcomes.', img: 'step-design.jpg', alt: 'Interface wireframe with a selected card' },
  { title: 'Build', text: 'Agile delivery in short sprints, with regular demos and transparent progress.', img: 'step-build.jpg', alt: 'Code editor window with colourful lines of code' },
  { title: 'Scale', text: 'Launch, monitor and keep improving as your users and business grow.', img: 'step-scale.jpg', alt: 'Bar chart with a rising trend line' },
];

// (API) case studies
export const CASE_STUDIES = [
  { category: 'Web development', title: 'Bronze & Brass website', text: 'A professional, clean brand website designed to showcase products and build trust with new customers.', img: 'case-web.jpg', alt: 'Website design in warm bronze tones shown in a browser window', result: '[KEY RESULT]' },
  { category: 'App development', title: 'Shopify app', text: 'A practical, responsive Shopify app that solved a real workflow problem for a growing online store.', img: 'case-app.jpg', alt: 'Two phone screens showing a shopping app', result: '[KEY RESULT]' },
  { category: 'AI & analytics', title: '[Your next AI project]', text: 'Space for an upcoming AI or machine learning case study.', img: 'case-ai.jpg', alt: 'AI analytics dashboard illustration', result: '[KEY RESULT]' },
];

export const INDUSTRY_ROWS = [
  ['Healthcare & Life Sciences', 'Manufacturing', 'Banking & Financial Services', 'Insurance'],
  ['Retail & e-Commerce', 'Real Estate', 'Public Sector', 'Private Sector'],
];

// (API) testimonials
export const TESTIMONIALS = [
  { quote: 'A professional, clean website that represents our brand exactly as we wanted.', name: 'Arun', role: 'CEO, Bronze & Brass' },
  { quote: 'A practical, responsive Shopify app that solved the problem we brought to them.', name: 'Jerry Johnson', role: 'Shopify app client' },
];

export const BANNER_CHECKS = ['AI & ML', 'Web & mobile apps', 'Custom software', 'Cyber security'];
