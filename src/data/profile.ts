// All portfolio content lives here — edit this file to update the site.

export const profile = {
  name: 'Katrina Yatco',
  title: 'Automation Engineer',
  tagline:
    '10+ years building test automation and leading quality across fintech, ERP, banking, retail, and government systems.',
  // location: 'Philippines',
  email: 'katrina.yatco@outlook.com',
  linkedin: 'https://ph.linkedin.com/in/katrina-yatco',
  summary: [
    'I am an Automation Engineer with over a decade of experience in software testing, test automation, quality leadership, and framework development.',
    'I design scalable automation for web, mobile, and microservices — from Playwright and Appium BDD frameworks to API contract tests with service virtualization — and wire them into CI/CD so teams ship with confidence.',
    'I have led framework migrations, mentored QA teams, and owned release validation end to end.',
  ],
};

export const stats = [
  { value: '10+', label: 'Years in QA' },
  { value: '3', label: 'Platforms: Web · API · Mobile' },
  { value: '5', label: 'Industries served' },
  { value: '7 yrs', label: 'Leading QA & automation' },
];

export type Job = {
  role: string;
  company: string;
  period: string;
  project: string;
  highlights: string[];
  tools: string[];
};

export const experience: Job[] = [
  {
    role: 'Quality Engineer',
    company: 'Encora / Coforge',
    period: 'Oct 2025 – Present',
    project:
      'Fintech platform for secure financial transactions and backend services for payment processing and account management.',
    highlights: [
      'Design and execute API tests validating financial services, transaction workflows, and backend business logic.',
      'Implemented WireMock service virtualization to simulate dependent APIs and external financial providers.',
      'Built Python test utilities for test data generation, response validation, and backend automation.',
      'Perform contract, integration, and end-to-end testing across microservices.',
      'Initiated end-to-end mobile testing to validate backend behavior through real user workflows.',
      'Improved backend test coverage and API reliability for fintech services.',
    ],
    tools: ['API Testing', 'WireMock', 'Python', 'Docker', 'REST', 'Postman', 'Maestro', 'Playwright'],
  },
  {
    role: 'Lead Automation Engineer',
    company: 'iRely Philippines',
    period: 'Sep 2018 – Sep 2025',
    project:
      'ERP platform for accounting, finance, inventory, and business operations across web and mobile.',
    highlights: [
      'Progressed from QA Lead to Automation Engineer, driving QA and automation across multiple releases.',
      'Designed and maintained a BDD automation framework using Playwright, Appium, TypeScript, and JavaScript.',
      'Initiated and led the migration from TestComplete to Playwright for better scalability and execution speed.',
      'Integrated Playwright with Appium for cross-platform end-to-end tests between web and Android.',
      'Added API testing to the framework for test data setup and end-to-end validation.',
      'Maintained Docker-based test environments and CI/CD pipelines for automated execution and reporting.',
      'Mentored and onboarded QA engineers on frameworks, coding standards, and best practices.',
    ],
    tools: ['Playwright', 'Appium', 'TypeScript', 'JavaScript', 'TestComplete', 'Docker', 'Azure DevOps', 'BDD', 'MySQL'],
  },
  {
    role: 'Automation QA Tester',
    company: 'Pointwest Technologies',
    period: 'Feb 2012 – Sep 2018',
    project:
      'QA and automation for banking, fraud detection, retail, remittance, ticketing, media, budget management, and government applications.',
    highlights: [
      'Progressed from Manual QA to Automation QA across enterprise and government projects.',
      'Developed automated test suites with Selenium (Java) and TestComplete.',
      'Wrote test plans, test cases, estimates, and quality strategies from business requirements.',
      'Performed API testing with Postman and SOAP UI, and backend validation with Oracle and MySQL.',
      'Led QA teams: task assignment, deliverable reviews, progress tracking, and release support.',
      'Ran automation training, onboarding, and knowledge-transfer sessions.',
    ],
    tools: ['Selenium (Java)', 'TestComplete', 'Postman', 'SOAP UI', 'Oracle', 'MySQL', 'JIRA', 'HP QC'],
  },
];

export const caseStudies = [
  {
    title: 'Migrating TestComplete → Playwright',
    problem: 'A legacy TestComplete suite was slow, hard to scale, and costly to maintain across product versions.',
    approach:
      'Proposed and led the migration to a Playwright + TypeScript BDD framework with modular, data-driven components and Docker-based CI execution.',
    impact: 'Faster, more maintainable regression runs and a framework the whole team could contribute to.',
  },
  {
    title: 'Web, mobile & API integration testing',
    problem:
      'ERP transactions moved between the web app, the Android app, and other systems through APIs, but each part was tested on its own.',
    approach:
      'Combined Playwright and Appium in one end-to-end flow: a transaction starts on the web, is updated in the Android app, then is verified again on the web. Added API steps that push data from another application and confirm it shows up correctly in the ERP app.',
    impact: 'Complete business workflows validated end to end across web, mobile, and connected systems, instead of testing each part separately.',
  },
  {
    title: 'Service virtualization for fintech APIs',
    problem: 'Testing payment flows depended on external providers and services that were unstable or unavailable.',
    approach:
      'Implemented WireMock to simulate dependent APIs and edge cases, backed by Python utilities for data generation and response validation.',
    impact: 'Reliable, repeatable contract and integration tests that no longer wait on third parties.',
  },
];

export const skills = [
  { group: 'Automation', items: ['Playwright', 'Appium', 'Maestro', 'Selenium', 'TestComplete', 'Siesta', 'BDD'] },
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java'] },
  { group: 'API & Services', items: ['REST', 'Postman', 'SOAP UI', 'WireMock', 'Contract testing', 'JSON'] },
  { group: 'DevOps & CI/CD', items: ['Docker', 'Azure DevOps', 'GitHub Actions', 'CI/CD pipelines', 'Git', 'SVN'] },
  { group: 'Data', items: ['MySQL', 'Oracle', 'SQL validation'] },
  { group: 'Process & Tools', items: ['JIRA', 'Confluence', 'TFS', 'HP QC', 'Test strategy', 'Mentoring'] },
];

// Shown as "currently learning" — move items into `skills` as each project ships.
export const learning = {
  title: 'Currently learning: AI',
  items: [
    'Prompt engineering for test design',
    'AI pair-programming for automation',
    'Playwright MCP & test agents',
    'AI-assisted failure analysis in CI',
    'LLM evaluation & red-teaming (promptfoo, DeepEval)',
  ],
};

export const labSuites = [
  {
    key: 'web',
    name: 'Web',
    tool: 'Playwright + TypeScript',
    target: 'SauceDemo store',
    desc: 'Login, sorting, cart, and checkout flows with Page Objects and BDD features. Failed tests keep a trace, screenshot, and video.',
    reportUrl: 'https://kyatco.github.io/playwright-web-tests/',
    repoUrl: 'https://github.com/kyatco/playwright-web-tests',
  },
  {
    key: 'api',
    name: 'API',
    tool: 'Playwright request',
    target: 'Toolshop REST API',
    desc: 'Auth, products, carts, and invoices: response schema checks, negative cases, and error handling.',
    reportUrl: 'https://kyatco.github.io/playwright-api-tests/',
    repoUrl: 'https://github.com/kyatco/playwright-api-tests',
  },
  {
    key: 'mobile',
    name: 'Mobile',
    tool: 'Maestro',
    target: 'Sauce Labs My Demo App (Android & iOS)',
    desc: 'Native Android and iOS login → catalog → cart → checkout, on an emulator and an iPhone simulator in CI.',
    reportUrl: 'https://kyatco.github.io/maestro-mobile-tests/',
    repoUrl: 'https://github.com/kyatco/maestro-mobile-tests',
  },
  {
    key: 'mcp',
    name: 'AI Agent',
    tool: 'Playwright MCP',
    target: 'SauceDemo store',
    desc: 'Give a goal in plain English; an AI agent drives the browser through Playwright MCP and reports what it found.',
    placeholder: true,
  },
];

export const education = {
  degree: 'Bachelor of Science in Electronics and Communication Engineering',
  school: 'Universidad de Manila',
};
