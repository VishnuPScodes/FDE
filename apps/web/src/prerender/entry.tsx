import { renderToStaticMarkup } from 'react-dom/server';
import LandingPage from '../pages/LandingPage';
import PrivacyPage from '../pages/PrivacyPage';
import TermsPage from '../pages/TermsPage';
import { formatModuleName } from '../lib/format';
import { InterviewPage, ProjectsPage, VersusPage } from './FunGuides';
import { PhasePage, RoadmapPage, WhatIsPage } from './GuidePages';
import { phaseLevels, phasePath, weekRange } from './site';
import type { PhaseData } from './site';

export { formatModuleName };

export interface PublicPage {
  path: string;
  title: string;
  description: string;
  html: string;
  /** Static pages ship without the app's JavaScript. */
  isStatic: boolean;
  /** The day the page's words last changed, for the sitemap. Update it only for real changes, or search engines stop trusting it. */
  updated: string;
  jsonLd: object[];
  /** A small script in src/prerender to put at the end of the page. */
  script?: string;
}

const SITE_NAME = 'FDE Learning Platform';

export function publicPages(phases: PhaseData[], site: string): PublicPage[] {
  const levels = phases.reduce((sum, phase) => sum + phaseLevels(phase).length, 0);
  const weeks = phases.flatMap((phase) => phase.weeks).length;
  const provider = { '@type': 'Organization', name: SITE_NAME, url: `${site}/` };
  const crumbs = (...items: [string, string][]) => ({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${site}${path}` })),
  });
  const course = {
    '@context': 'https://schema.org', '@type': 'Course',
    name: 'Forward Deployed Engineer course',
    description: `A free, self-paced ${weeks}-week course with ${levels} hands-on levels covering Python, SQL, cloud, applied AI and customer skills.`,
    url: `${site}/`, provider, isAccessibleForFree: true, inLanguage: 'en',
    offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'USD' },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseSchedule: { '@type': 'Schedule', repeatCount: weeks, repeatFrequency: 'Weekly' } },
  };
  const guide = (path: string, title: string, headline: string, description: string, html: string, script?: string): PublicPage => ({
    path, title, description, html, script, isStatic: true, updated: '2026-12-25',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'Article', headline, description, datePublished: '2026-12-25', dateModified: '2026-12-25', author: provider, publisher: provider, image: `${site}/og.png`, mainEntityOfPage: `${site}${path}` },
      crumbs(['Home', '/'], [headline, path]),
    ],
  });
  return [
    {
      path: '/', isStatic: false, updated: '2026-12-25', html: renderToStaticMarkup(<LandingPage />),
      title: 'Free Forward Deployed Engineer Course: 24-Week FDE Path',
      description: `Learn to become a Forward Deployed Engineer for free. ${weeks} weeks and ${levels} hands-on levels in Python, SQL, Docker, AWS, AI and customer skills, all in your browser.`,
      jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: `${site}/` }, course],
    },
    {
      path: '/what-is-a-forward-deployed-engineer', isStatic: true, updated: '2026-12-25', html: renderToStaticMarkup(<WhatIsPage />),
      title: 'What Is a Forward Deployed Engineer? Role, Skills & Pay',
      description: 'What a Forward Deployed Engineer (FDE) does, how the role differs from software and solutions engineering, the skills you need, pay and how to become one.',
      jsonLd: [crumbs(['Home', '/'], ['What is a Forward Deployed Engineer?', '/what-is-a-forward-deployed-engineer'])],
    },
    {
      path: '/roadmap', script: 'roadmap.client.js', isStatic: true, updated: '2026-12-25', html: renderToStaticMarkup(<RoadmapPage phases={phases} />),
      title: `Forward Deployed Engineer Roadmap (Free, ${weeks} Weeks)`,
      description: `A free week-by-week Forward Deployed Engineer roadmap: ${phases.length} phases and ${levels} hands-on levels, from Python and SQL to AWS, RAG, agents, capstone and interviews.`,
      jsonLd: [crumbs(['Home', '/'], ['Roadmap', '/roadmap'])],
    },
    guide('/forward-deployed-engineer-interview-questions', 'Forward Deployed Engineer Interview Questions & Answers', 'Forward Deployed Engineer interview questions',
      '11 Forward Deployed Engineer interview questions with weak answers, strong answers and cartoons: coding, decomposition, AI, angry customers and behavioural.',
      renderToStaticMarkup(<InterviewPage />)),
    guide('/forward-deployed-engineer-vs-solutions-engineer', 'Forward Deployed Engineer vs Solutions Engineer (FDE vs SE)', 'Forward Deployed Engineer vs solutions engineer',
      'FDE vs solutions engineer, explained with cartoons: who shows up before the sale, who builds after it, a day in each job, and a quick quiz to see which suits you.',
      renderToStaticMarkup(<VersusPage />), 'quiz.client.js'),
    guide('/forward-deployed-engineer-projects', '6 Forward Deployed Engineer Projects for Your Portfolio', 'Forward Deployed Engineer projects',
      'Six Forward Deployed Engineer portfolio projects with a customer, a mess and a number to show, plus the classic trap in each and how to write the README.',
      renderToStaticMarkup(<ProjectsPage />)),
    ...phases.map((phase) => ({
      path: phasePath(phase.id), isStatic: true, updated: '2026-12-25', html: renderToStaticMarkup(<PhasePage phase={phase} phases={phases} />),
      title: `${phase.title} for Forward Deployed Engineers`,
      description: `${weekRange(phase)} of the free FDE roadmap: ${phase.weeks.map((week) => week.title).join(', ')}. ${phaseLevels(phase).length} hands-on levels.`,
      jsonLd: [crumbs(['Home', '/'], ['Roadmap', '/roadmap'], [phase.title, phasePath(phase.id)])],
    })),
    { path: '/privacy', isStatic: false, updated: '2026-12-25', html: renderToStaticMarkup(<PrivacyPage />), title: `Privacy Notice | ${SITE_NAME}`, description: 'What data the FDE Learning Platform collects, why, and how to export or delete it.', jsonLd: [] },
    { path: '/terms', isStatic: false, updated: '2026-12-25', html: renderToStaticMarkup(<TermsPage />), title: `Terms of Use | ${SITE_NAME}`, description: 'Terms for using the free FDE Learning Platform.', jsonLd: [] },
  ];
}
