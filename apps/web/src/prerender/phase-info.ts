/** What each phase is for, in plain words. `picks` must be real level titles; the build fails if one is renamed. */
export interface PhaseInfo { promise: string; why: string; tools: string[]; picks: string[]; ship: string }

export const PHASE_INFO: PhaseInfo[] = [
  {
    promise: 'You can write Python, save work in Git and answer questions with SQL.',
    why: 'Every customer problem starts with someone’s data. This is how you read it.',
    tools: ['Python', 'Git', 'Shell', 'SQL'],
    picks: ['Resolve a merge conflict', 'Read invoice rows from CSV', 'Find each customer’s latest order'],
    ship: 'A revenue report by state, written in SQL',
  },
  {
    promise: 'You can connect systems that were never meant to talk to each other.',
    why: 'Real companies run on old APIs, strange exports and logins nobody documented.',
    tools: ['FastAPI', 'OAuth', 'JWT', 'TypeScript', 'React', 'Excel, PDF, SOAP'],
    picks: ['Respond to a leaked secret', 'Read a legacy Excel export', 'Retry a payment safely'],
    ship: 'Project A: one clean feed from messy customer files',
  },
  {
    promise: 'You can put software live, watch it and fix it when it falls over.',
    why: 'A demo on your laptop helps nobody. This is where it becomes real.',
    tools: ['Docker', 'GitHub Actions', 'AWS', 'Terraform', 'Kubernetes', 'PromQL'],
    picks: ['Fix a crash with a ConfigMap', 'Roll back a bad release', 'Write a blameless postmortem'],
    ship: 'Project A, deployed with a pipeline and monitoring',
  },
  {
    promise: 'You can build AI features and prove how often they are right.',
    why: 'Plenty of people can call a model. Far fewer can show a customer it is safe to trust.',
    tools: ['LLM APIs', 'RAG', 'Vector search', 'Evals', 'Agents', 'MCP'],
    picks: ['Gate risky refunds behind human approval', 'Decide when to answer and when to say you don’t know', 'Cohen’s kappa: does the judge agree with humans?'],
    ship: 'Project B: an AI service that comes with its own test results',
  },
  {
    promise: 'You can walk into a vague problem and walk out with a plan.',
    why: 'This is the half of the job most engineers never practise, and the half that sets you apart.',
    tools: ['Interviews', 'Problem breakdown', 'Design docs', 'Memos', 'Demos', 'ROI'],
    picks: ['Interview a sceptical CFO', 'Write the bad-news memo', 'Plan for the demo going wrong'],
    ship: 'Discovery notes, a design doc and a memo a CEO could read',
  },
  {
    promise: 'You have built something a real person uses.',
    why: 'One deployed project with one real user says more than ten certificates.',
    tools: ['Scoping', 'Architecture', 'Deployment', 'Measurement', 'Handover'],
    picks: ['Pick a capstone customer', 'Prove real users are using it', 'Plan the handover session with the front desk'],
    ship: 'A live system and a case study to go with it',
  },
  {
    promise: 'You can show all of it when it counts.',
    why: 'FDE interviews mix code, open problems and difficult customers. You will have met all three.',
    tools: ['Coding drills', 'Problem mocks', 'Customer simulations', 'Story bank'],
    picks: ['Customer sim: the angry CFO', 'Drill: build a rate limiter', 'Mock round 4: the angry lab owner after an outage'],
    ship: 'Eight stories, three resume bullets and a one-minute demo script',
  },
];
