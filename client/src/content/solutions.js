// (API) Solutions catalogue. Phase 2 moves this into MongoDB.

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

export const SOLUTIONS = [
  {
    slug: 'ai-document-processing', title: 'AI Document Processing', img: 'sol-documents.jpg', industries: ['finance', 'insurance', 'health', 'public'],
    summary: 'Extract, classify and validate data from invoices, forms and contracts automatically.',
    intro: 'Most teams still copy data out of PDFs, scans and emails by hand. We build document pipelines that read each file, pull out the fields you need, check them against your rules and send clean data straight into your systems.',
    capabilities: [['Smart data extraction', 'Read typed, scanned and handwritten documents and capture the fields that matter.'], ['Automatic classification', 'Sort invoices, claims, IDs and contracts into the right workflow as they arrive.'], ['Validation rules', 'Cross-check values against your business rules and flag anything that needs a human eye.'], ['System integration', 'Push verified data into your ERP, CRM or database through secure APIs.']],
    useCases: [['Banking & finance', 'Faster onboarding and loan document checks.'], ['Insurance', 'Claims intake without manual re-keying.'], ['Healthcare', 'Digitising patient forms and records.']],
    deliverables: ['Document audit and field mapping', 'Extraction models trained on your document types', 'Review screen for flagged exceptions', 'Integration with your existing systems', 'Training and handover documentation'],
  },
  {
    slug: 'predictive-analytics', title: 'Predictive Analytics & Forecasting', img: 'sol-predictive.jpg', industries: ['retail', 'manufacturing', 'finance'],
    summary: 'Forecast demand, revenue and risk from your historical data so you can plan with confidence.',
    intro: 'Your data already holds patterns about what happens next. We turn it into forecasts and risk scores your team can act on, delivered in clear dashboards rather than spreadsheets.',
    capabilities: [['Demand forecasting', 'Predict sales and stock needs by product, location and season.'], ['Risk scoring', 'Spot likely churn, late payments or fraud before they happen.'], ['What-if scenarios', 'Test pricing, staffing or budget changes before you commit.'], ['Live dashboards', 'Forecasts that refresh automatically as new data arrives.']],
    useCases: [['Retail & e-commerce', 'Stock planning and promotion timing.'], ['Manufacturing', 'Production and maintenance planning.'], ['Banking & finance', 'Credit risk and cash-flow forecasting.']],
    deliverables: ['Data readiness review', 'Forecasting models with accuracy reports', 'Interactive dashboard', 'Automated data refresh pipeline', 'Model monitoring and retraining plan'],
  },
  {
    slug: 'ai-assistants', title: 'AI Assistants & Knowledge Base', img: 'sol-assistant.jpg', industries: ['health', 'finance', 'retail', 'public'],
    summary: 'Chat assistants that answer customer and staff questions from your own documents and data.',
    intro: 'Customers and staff ask the same questions every day. We build AI assistants grounded in your own policies, manuals and product data, so answers are accurate, consistent and available around the clock.',
    capabilities: [['Answers from your content', 'Responses drawn from your documents, with sources shown.'], ['Website & app chat', 'Embed the assistant where your customers already are.'], ['Internal help desk', 'Give staff instant answers on HR, IT and process questions.'], ['Human handover', 'Pass complex conversations to your team with full context.']],
    useCases: [['Healthcare', 'Appointment and patient information questions.'], ['Retail & e-commerce', 'Order, product and returns support.'], ['Public sector', 'Citizen service and FAQ automation.']],
    deliverables: ['Content audit and knowledge structure', 'Configured assistant with your tone of voice', 'Website or app chat widget', 'Admin panel to update content', 'Conversation analytics'],
  },
  {
    slug: 'computer-vision', title: 'Computer Vision Solutions', img: 'sol-vision.jpg', industries: ['manufacturing', 'retail', 'health'],
    summary: 'Detect defects, count stock and monitor sites automatically from images and video.',
    intro: 'Cameras capture far more than people can review. Our computer vision systems watch for the things that matter to you, from product defects to shelf gaps, and alert your team in real time.',
    capabilities: [['Quality inspection', 'Spot defects on the production line as they happen.'], ['Object detection & counting', 'Track stock, vehicles or items automatically.'], ['Safety monitoring', 'Flag missing protective equipment or restricted-zone entry.'], ['Image analysis', 'Classify and tag large image libraries in minutes.']],
    useCases: [['Manufacturing', 'Automated visual quality control.'], ['Retail & e-commerce', 'Shelf monitoring and product tagging.'], ['Healthcare', 'Support for medical image review workflows.']],
    deliverables: ['Camera and data assessment', 'Trained detection models', 'Real-time alert system', 'Reporting dashboard', 'Deployment on cloud or edge devices'],
  },
  {
    slug: 'process-automation', title: 'Intelligent Process Automation', img: 'sol-automation.jpg', industries: ['finance', 'manufacturing', 'public', 'health'],
    summary: 'Automate repetitive, rule-based work across your tools so your team can focus on what matters.',
    intro: 'Approvals, data entry, reports and hand-offs eat hours every week. We map your processes, then combine workflow automation with AI to run them end to end, with people stepping in only where judgement is needed.',
    capabilities: [['Workflow automation', 'Connect your apps so data and tasks move without manual steps.'], ['AI decision steps', 'Let models classify, route and prioritise work.'], ['Approvals & alerts', 'Keep people in the loop at the right moments.'], ['Audit trail', 'Every automated step is logged and traceable.']],
    useCases: [['Banking & finance', 'Reconciliation and compliance reporting.'], ['Manufacturing', 'Order processing and supplier updates.'], ['Public sector', 'Application and permit processing.']],
    deliverables: ['Process mapping workshop', 'Automated workflows for priority processes', 'Exception handling and alerts', 'Monitoring dashboard', 'Runbook and team training'],
  },
  {
    slug: 'smart-commerce', title: 'Smart Commerce & Personalisation', img: 'sol-personalise.jpg', industries: ['retail'],
    summary: 'Recommend the right products to each shopper and grow average order value.',
    intro: 'Shoppers expect stores to understand what they want. We add recommendation engines, smart search and personalised content to your web store or app, built on your own catalogue and customer behaviour.',
    capabilities: [['Product recommendations', 'Suggest relevant items on product, cart and email touchpoints.'], ['Smart search', 'Understand what shoppers mean, not just what they type.'], ['Personalised content', 'Tailor banners and offers to each visitor.'], ['Store integrations', 'Works with Shopify and custom e-commerce platforms.']],
    useCases: [['Retail & e-commerce', 'Recommendations and cross-selling.'], ['Fashion & lifestyle', 'Style-based suggestions.'], ['Marketplaces', 'Better product discovery across large catalogues.']],
    deliverables: ['Catalogue and data review', 'Recommendation and search models', 'Store or app integration', 'A/B testing setup', 'Performance reporting'],
  },
];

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
