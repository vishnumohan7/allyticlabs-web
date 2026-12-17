// (API) Blog posts. Loaded on demand (separate chunk) and replaced by the API in Phase 2.
// `sample: true` marks placeholder posts that only demonstrate the layout.

export const POSTS = [
  {
    slug: 'ai-ml-mobile-apps', title: 'How AI & ML integration in mobile apps drives business growth', category: 'AI & ML', date: '2024-07-09', readTime: '6 min read', img: 'blog-ai-ml.jpg',
    imgAlt: 'Phone with a glowing AI star surrounded by a data network', featured: true,
    excerpt: 'Why intelligent features are becoming a core part of modern mobile products, and where they create the most value.',
    body: [
      { heading: 'Why AI belongs in your app', paragraphs: ['Mobile apps used to be judged on speed and design. Today, users also expect them to be smart: to remember preferences, anticipate needs and remove friction. AI and machine learning make that possible without adding complexity for the user.', 'For businesses, these features are more than a nice extra. They change how often people open an app, how much they buy and how long they stay.'] },
      { heading: 'Where AI creates the most value', paragraphs: ['The strongest results usually come from a few focused features rather than AI everywhere.'], list: ['Personalised recommendations that surface the right product or content', 'Smart search that understands intent and typos', 'Chat assistants that answer questions instantly', 'Predictive notifications sent at the moment they are most useful', 'Image and document recognition that replaces manual input'], callout: 'Start with one feature tied to one business metric, then grow from there.' },
      { heading: 'What it means for growth', paragraphs: ['Personalisation tends to lift engagement and order value, while automation cuts support load and processing time. Together they let a growing business serve more customers without growing its costs at the same rate.'] },
      { heading: 'How to get started', paragraphs: ['Begin by listing the moments where users hesitate, wait or drop off. Then check what data you already collect around those moments. That is usually where the first AI feature should go.', 'Our team can help you assess your app, prioritise features and build them into your existing product.'] },
    ],
  },
  {
    slug: 'first-ai-project', sample: true, title: 'A practical guide to starting your first AI project', category: 'AI & ML', readTime: '5 min read', img: 'blog-first-ai.jpg',
    excerpt: 'How to pick the right problem, check your data and plan a pilot that proves value quickly.',
    body: [{ heading: 'Pick one clear problem', paragraphs: ['The best first AI projects solve a single, measurable problem that people feel every week.'] }, { heading: 'Check your data', paragraphs: ['Look at what you already collect, how clean it is and who owns it before choosing a model.'] }, { heading: 'Run a short pilot', paragraphs: ['A focused pilot shows value fast and gives you real numbers for the next decision.'] }],
  },
  {
    slug: 'web-vs-mobile-app', sample: true, title: 'Web app or mobile app: which should you build first?', category: 'Development', readTime: '4 min read', img: 'blog-web-vs-app.jpg',
    excerpt: 'A simple way to decide where to start based on your users, budget and goals.',
    body: [{ heading: 'Start with your users', paragraphs: ['Where do your customers spend their time, and what will they use your product for?'] }, { heading: 'Compare cost and reach', paragraphs: ['Web apps reach everyone through a browser; native apps offer deeper device features.'] }, { heading: 'Plan for both', paragraphs: ['Shared design systems and APIs make it easier to add the second platform later.'] }],
  },
  {
    slug: 'cyber-security-basics', sample: true, title: 'Cyber security basics every growing business needs', category: 'Security', readTime: '5 min read', img: 'blog-security.jpg',
    excerpt: 'Simple steps that close the most common gaps before attackers find them.',
    body: [{ heading: 'Protect accounts first', paragraphs: ['Multi-factor authentication and a password manager stop many common attacks.'] }, { heading: 'Keep systems updated', paragraphs: ['Regular updates close known security holes in software and devices.'] }, { heading: 'Back up and test', paragraphs: ['Backups only help if you have tested restoring from them.'] }],
  },
  {
    slug: 'predictive-analytics-retail', sample: true, title: 'What predictive analytics can do for retail', category: 'Analytics', readTime: '4 min read', img: 'blog-retail.jpg',
    excerpt: 'From stock planning to promotions, how forecasting helps stores make better decisions.',
    body: [{ heading: 'Plan stock with confidence', paragraphs: ['Forecasts help you order the right amount of each product for each location.'] }, { heading: 'Time your promotions', paragraphs: ['Understand when a discount drives new sales rather than giving away margin.'] }, { heading: 'Know your customers', paragraphs: ['Spot shoppers who are likely to return, and those who may not.'] }],
  },
  {
    slug: 'data-driven-marketing', sample: true, title: 'Building a digital marketing plan with data', category: 'Marketing', readTime: '5 min read', img: 'blog-marketing.jpg',
    excerpt: 'How to set goals, choose channels and measure what is really working.',
    body: [{ heading: 'Set measurable goals', paragraphs: ['Tie every campaign to one number you can track.'] }, { heading: 'Choose your channels', paragraphs: ['Focus budget where your audience already is.'] }, { heading: 'Measure and adjust', paragraphs: ['Review results often and move spend to what works.'] }],
  },
];
