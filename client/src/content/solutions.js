// Solution UI copy: industry labels, filter chips, FAQ and delivery steps.
// The solutions themselves come from the API (GET /api/solutions).

export const INDUSTRIES = {
  health: 'Healthcare',
  finance: 'Banking & finance',
  insurance: 'Insurance',
  retail: 'Retail & e-commerce',
  manufacturing: 'Manufacturing',
  public: 'Public sector',
  realestate: 'Real estate',
};

export const SOLUTION_FILTERS = ['all', 'health', 'finance', 'retail', 'manufacturing', 'public'];

export const SOLUTION_FAQ = [
  ['Do we need a lot of data to get started?', 'Not always. During discovery we review the data you already have and recommend the right starting point, whether that is a small pilot or a phased rollout.'],
  ['Can this work with our existing software?', 'That is the aim. We design each solution to connect with the tools your team already uses through secure APIs and integrations.'],
  ['How long does a project take?', 'It depends on scope. After the discovery call we share a clear timeline with milestones before any build work starts.'],
  ['What happens after launch?', 'We agree support, monitoring and improvement plans up front, so the solution keeps performing as your business changes.'],
];

export const DELIVERY_FLOW = [
  ['Discover', 'Workshops to understand goals, data and constraints.'],
  ['Design', 'Architecture, user flows and a clear project plan.'],
  ['Build', 'Agile sprints with regular demos and feedback.'],
  ['Scale', 'Launch, monitor and improve over time.'],
];
