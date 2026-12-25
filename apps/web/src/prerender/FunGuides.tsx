import type { ReactNode } from 'react';
import { Face, Strip } from './Cast';
import type { Who } from './Cast';
import { Shell } from './Shell';

/** Search guides told as comics. Short on purpose: one joke, one idea, move on. */

const HOME: [string, string][] = [['Home', '/']];

// ─── Interview questions ─────────────────────────────────────────────────────

interface Question { ask: string; weak: string; strong: ReactNode; why: string }

const Q = ({ ask, weak, strong, why }: Question) => (
  <article className="c-q">
    <h3>{ask}</h3>
    <p className="c-weak"><b>Weak answer</b>{weak}</p>
    <details><summary>Show me the strong answer</summary><div>{strong}<p className="c-why"><b>Why it works:</b> {why}</p></div></details>
  </article>
);

const LIMITER = `from collections import deque

class RateLimiter:
    def __init__(self, limit, seconds):
        self.limit, self.seconds, self.hits = limit, seconds, deque()

    def allow(self, now):
        while self.hits and now - self.hits[0] >= self.seconds:
            self.hits.popleft()
        if len(self.hits) >= self.limit:
            return False
        self.hits.append(now)
        return True`;

export function InterviewPage() {
  return (
    <Shell crumbs={HOME}>
      <h1>Forward Deployed Engineer interview questions, answered <em>before you panic</em></h1>
      <p className="g-lead">An FDE interview checks two things: can you build it, and can you stay calm while someone important is annoyed? Here are 11 practice questions with weak answers, strong answers and a very angry CFO.</p>

      <Strip title="A tragedy in four panels" lines={[
        { who: 'mehta', says: 'We want AI to fix our deliveries.' },
        { who: 'kabir', says: 'Great! So first, a vector database.' },
        { who: 'mehta', says: 'What is a vector database?' },
        { who: 'zoya', mood: 'oops', says: 'And that, friends, is how you fail a round in nine seconds.' },
      ]} />

      <h2>What the rounds look like</h2>
      <p>Every company does it differently, and nobody hands you the script. These are the rounds candidates commonly describe:</p>
      <div className="g-table"><table>
        <thead><tr><th>Round</th><th>What they say</th><th>What they mean</th></tr></thead>
        <tbody>
          <tr><th>Practical coding</th><td>“Parse this export.”</td><td>Can you survive messy data while talking?</td></tr>
          <tr><th>Decomposition</th><td>“A customer wants to use AI.”</td><td>Can you turn fog into a plan?</td></tr>
          <tr><th>System design</th><td>“How would you ship it?”</td><td>Will it still work on a Tuesday?</td></tr>
          <tr><th>Customer role-play</th><td>“I’m furious.”</td><td>Do you listen, or do you defend?</td></tr>
          <tr><th>Behavioural</th><td>“Tell me about a failure.”</td><td>Did you learn anything, or just suffer?</td></tr>
        </tbody>
      </table></div>
      <p className="c-source">Pieced together from candidate reports, not official rules. See the <a href="https://www.aced.io/blog/forward-deployed-engineer-interview-the-definitive-2026-guide-fde" rel="nofollow noopener">general FDE guide</a>, <a href="https://www.aced.io/guides/palantir-forward-deployed-engineer-interview" rel="nofollow noopener">Palantir</a> and <a href="https://www.aced.io/guides/openai-forward-deployed-engineer-interview" rel="nofollow noopener">OpenAI</a> guides from Aced (formerly Exponent). Some companies add a take-home. Rules on using AI tools differ, even between rounds, so ask your recruiter first.</p>

      <h2>Coding: the data is always filthy</h2>
      <Strip title="Nobody warned Kabir about Excel" lines={[
        { who: 'kabir', says: 'I revised red-black trees for six weeks.' },
        { who: 'zoya', mood: 'thinking', says: 'Lovely. This column says “Rs 1,250.00 (approx)”.' },
        { who: 'kabir', says: 'I would like to go home.' },
      ]} />
      <Q ask="1. Match orders in an accounting export with orders in a WhatsApp log. What doesn’t match?"
        weak="Two nested loops and a prayer. “so-101 ” and “SO-101” are now two different orders."
        strong={<><p>Clean first, compare second. Trim and upper-case the IDs, strip “Rs” and commas from the amounts, then put each side in a dictionary keyed by ID. Report three lists: missing on the left, missing on the right, and amounts that differ.</p><p>Say this out loud: “What should happen if an ID appears twice?”</p></>}
        why="The question about duplicates is worth more than the loop. It shows you have met real data and it hurt you." />
      <Q ask="2. Build a rate limiter: at most N calls in any window of S seconds."
        weak="Count calls and reset every S seconds. Someone sends N at the end of one window and N at the start of the next. Oops, double."
        strong={<><p>Keep the times of recent calls. Drop the old ones, then count what is left.</p><pre><code>{LIMITER}</code></pre></>}
        why="Short, correct, and passing the time in makes it easy to test. Then mention that several servers would need a shared store." />
      <Q ask="3. Pull every record from a paginated API that fails now and then."
        weak="Loop until it breaks. It breaks. Loop is over. So is the interview."
        strong={<p>Follow the next-page marker until there isn’t one. Retry timeouts, 429 and 5xx errors a few times with growing waits, and respect a Retry-After header. Do not retry a 401: the password will not get better by asking again. If a page still fails, say the result is incomplete. Never hand over a partial total as if it were whole.</p>}
        why="Knowing which errors not to retry separates people who have run things from people who have read about it." />

      <h2>Decomposition: turning fog into a plan</h2>
      <p>The problem is vague on purpose. Use eight headings, in this order: <strong>Goal, Users, Data, Constraints, MVP, Architecture, Risks, Rollout.</strong> Architecture is sixth. Not first. Kabir.</p>
      <Q ask="4. “12% of our deliveries fail the first time. Use AI to fix it.” What do you build?"
        weak="A route-optimising multi-agent system. You have not asked why the deliveries fail."
        strong={<><p>Ask why they fail. Say you hear “nobody was home”. Now set a goal: 12% down to 7% in eight weeks, on the three worst routes.</p><p>The first version is a message the evening before: “Will you be in? Reply 1 or 2.” No AI at all. Add a model later, to read messy replies, if the numbers say it’s worth it.</p></>}
        why="You picked a number, started tiny and did not worship the technology. That is the job." />
      <Q ask="5. “We want a chatbot for our policy documents.” Go."
        weak="Upload everything, add a chat box, invoice them."
        strong={<><p>Who asks, what do they ask, and what happens if the answer is wrong? Collect real questions with approved answers. Search the documents, answer only from what was found, show the source, and say “I don’t know” when nothing fits.</p><p>Pilot with one team, and check answers against those questions before every release.</p></>}
        why="Anyone can demo a chatbot. You explained how you’d know it’s lying." />

      <h2>AI: “it works on my prompt”</h2>
      <Q ask="6. How do you know your AI feature is any good?"
        weak="“We tried it and it felt right.” So did your last haircut."
        strong={<p>Agree a bar with the customer first. Build a test set from real cases, including nasty ones. Score every change against it, hold some cases back, and watch real answers after launch. If a model does the scoring, check that it agrees with humans.</p>}
        why="It is a process with a number in it, and the customer helped choose the number." />
      <Q ask="7. The assistant gave a confident, wrong answer to a customer. What now?"
        weak="Change the prompt to say “please be correct”."
        strong={<p>Stop the harm first: narrow what it can answer or add a human check. Then find the cause. Did search return the wrong page, or did the model ignore the right one? Fix that, add the case to your tests, and tell the customer what happened in plain words.</p>}
        why="Contain, diagnose, prevent, own up. In that order." />

      <h2>Customer role-play: please stop defending yourself</h2>
      <Strip title="Two ways to meet Mr. Mehta" lines={[
        { who: 'mehta', says: 'Your tool put WRONG TAX NUMBERS in my books!' },
        { who: 'kabir', says: 'Technically, the spec said…' },
        { who: 'mehta', says: 'GET OUT.' },
        { who: 'zoya', mood: 'thinking', says: 'That’s serious. Walk me through what you saw last week.' },
        { who: 'mehta', says: '…Forty invoices. All from one vendor, actually.' },
      ]} />
      <Q ask="8. The customer is furious. Your move."
        weak="Explain why it isn’t your fault. It may even be true. Nobody cares."
        strong={<p>Acknowledge it, then ask open questions: what happened, what did it cost, which cases, by when do you need it right? Repeat it back. Leave with one next step, one name and one date. Never promise a fix you haven’t found yet.</p>}
        why="The pattern (one vendor) only came out because you asked." />
      <Q ask="9. Halfway through, they ask for “one tiny extra thing”."
        weak="“Sure!” Fourteen tiny things later, you live there now."
        strong={<p>Ask what problem it solves. Say what it would push back. Offer a choice: swap it for something, or put it in phase two. Write down what was agreed.</p>}
        why="You said neither yes nor no. You gave them a decision to make." />

      <h2>Behavioural: story time</h2>
      <Q ask="10. Tell me about a time you failed."
        weak="“I just care too much.” The interviewer has left their body."
        strong={<p>Pick a real one. Situation in two sentences, what you owned, what you did, what changed. Say “I”, not “we”. Finish with a number, and the habit you keep because of it.</p>}
        why="Real failure plus a changed habit beats fake perfection." />
      <Q ask="11. Why this job, and not normal software engineering?"
        weak="“I like people and I like code.” So does everyone at a hackathon."
        strong={<p>Tell one short story of watching a person use something you made: what you noticed, what you changed and what got better. Then say what you’d miss about product work. Admitting the trade-off is what makes it believable.</p>}
        why="They are checking that you know the job includes meetings, travel at some companies, and other people’s spreadsheets." />

      <h2>The five-minute cheat sheet</h2>
      <ol>
        <li>Ask before you build.</li>
        <li>Say your assumptions out loud.</li>
        <li>Put a number on the goal.</li>
        <li>Make the first version embarrassingly small.</li>
        <li>When someone shouts, get curious.</li>
      </ol>
      <p>Want to practise this instead of nodding at it? The free <a href="/roadmap/interview-prep">interview phase</a> has timed drills, mock decompositions and several cross customers. Need something to talk about first? Steal one of these <a href="/forward-deployed-engineer-projects">FDE projects</a>.</p>
    </Shell>
  );
}

// ─── FDE vs solutions engineer ───────────────────────────────────────────────

const QUIZ: { ask: string; fde: string; se: string }[] = [
  { ask: 'The demo went perfectly. You feel…', fde: 'Worried. Now it has to work on Monday too.', se: 'Alive. Who’s next?' },
  { ask: 'Your ideal Friday afternoon:', fde: 'One stubborn bug, headphones on.', se: 'Three calls with three new companies.' },
  { ask: 'A customer asks something you can’t answer.', fde: 'I’ll read the code and find out.', se: 'I know exactly who to pull in.' },
  { ask: 'You’d rather be measured on…', fde: 'Whether people still use it in six months.', se: 'Whether they chose us.' },
  { ask: 'Same customer for half a year?', fde: 'Yes. I know where they keep the biscuits.', se: 'Half a YEAR?' },
];

export function VersusPage() {
  return (
    <Shell crumbs={HOME}>
      <h1>Forward Deployed Engineer vs solutions engineer: <em>who does what?</em></h1>
      <p className="g-lead">Short version: a <strong>solutions engineer</strong> helps the customer say yes. A <strong>forward deployed engineer</strong> makes sure they don’t regret it. The first mostly works before the sale. The second mostly builds after it.</p>

      <Strip title="One customer, two heroes" lines={[
        { who: 'sid', says: 'Look! It connects to everything!' },
        { who: 'mehta', says: 'Even our system from 2004?' },
        { who: 'sid', says: 'My colleague would LOVE to tell you about that.' },
        { who: 'zoya', mood: 'oops', says: 'Hi. I’m the colleague.' },
      ]} />

      <h2>The difference in one table</h2>
      <div className="g-table"><table>
        <thead><tr><th></th><th>Forward deployed engineer</th><th>Solutions engineer</th></tr></thead>
        <tbody>
          <tr><th>Shows up</th><td>Mostly after the deal</td><td>Mostly before the deal</td></tr>
          <tr><th>Makes</th><td>Working software in production</td><td>Demos, trials and technical answers</td></tr>
          <tr><th>Customers at once</th><td>Usually few, very deep</td><td>Usually many, less deep</td></tr>
          <tr><th>Wins when</th><td>People use it</td><td>The customer picks you</td></tr>
          <tr><th>Nightmare</th><td>It breaks at month end</td><td>The demo Wi-Fi</td></tr>
        </tbody>
      </table></div>
      <p className="c-source">Real companies blur this. <a href="https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers" rel="nofollow noopener">The Pragmatic Engineer</a> describes FDEs who write code on customer systems and also feed the product, and lists several titles that overlap. <a href="https://www.scaler.com/topics/forward-deployed-engineer-vs-solution-engineer/" rel="nofollow noopener">Scaler</a> draws the before-and-after-the-sale line.</p>

      <h2>A day in the life</h2>
      <div className="c-days">
        <section><Face who="zoya" size={72} /><h3>Zoya, FDE</h3><ol>
          <li><b>9:30</b> Yesterday’s import lost 212 rows. Find them.</li>
          <li><b>11:00</b> Sit with the refunds team. Discover the real process is a sticky note.</li>
          <li><b>14:00</b> Write the code that replaces the sticky note.</li>
          <li><b>17:00</b> Deploy. Watch the graph. Breathe.</li>
        </ol></section>
        <section><Face who="sid" size={72} /><h3>Sid, solutions engineer</h3><ol>
          <li><b>9:30</b> First call: “Can it do X?” Yes, and here’s how.</li>
          <li><b>11:00</b> Tailor a demo using the customer’s own example.</li>
          <li><b>14:00</b> Answer 140 security questions. Question 87 is about fax.</li>
          <li><b>17:00</b> Run a trial. Convince the one person with folded arms.</li>
        </ol></section>
      </div>
      <p>Neither one is the junior version of the other. A good solutions engineer stops a bad deal before it becomes an FDE’s problem. Buy yours a coffee.</p>

      <h2>Which one are you?</h2>
      <p>Five questions. No science at all.</p>
      <form className="c-quiz" id="quiz">
        {QUIZ.map((item, index) => (
          <fieldset key={item.ask}>
            <legend>{index + 1}. {item.ask}</legend>
            {(index % 2 ? ['se', 'fde'] as const : ['fde', 'se'] as const).map((side) => (
              <label key={side}><input type="radio" name={`q${index}`} value={side} /><span>{item[side]}</span></label>
            ))}
          </fieldset>
        ))}
        <p id="quiz-result" className="c-result" aria-live="polite">Pick five answers and I’ll judge you.</p>
      </form>

      <h2>Trust the duties, not the title</h2>
      <Strip title="Job titles are vibes" lines={[
        { who: 'kabir', says: 'It says “solutions engineer”. But I’d be on call for production?' },
        { who: 'zoya', mood: 'thinking', says: 'Then it’s my job wearing Sid’s hat.' },
      ]} />
      <p>Companies use these names loosely. Before you apply, look for these words in the advert:</p>
      <ul>
        <li><strong>Sounds like an FDE:</strong> production code, deploy, on-site, own the outcome, integrate, on call.</li>
        <li><strong>Sounds like a solutions engineer:</strong> pre-sales, demo, proof of concept, account executive, quota, RFP.</li>
      </ul>
      <p>Then ask in the interview: “Who fixes it when it breaks after launch?” The answer tells you which job it is.</p>

      <h2>Can you switch?</h2>
      <p><strong>Solutions engineer to FDE:</strong> you already have the hard-to-teach half, which is people. Prove the code half by deploying something and keeping it alive. <strong>FDE to solutions engineer:</strong> you know what really happens after the sale, which makes you a very honest demo. Practise being brief.</p>
      <p>Curious about the deep end? Read <a href="/what-is-a-forward-deployed-engineer">what an FDE does</a>, see the <a href="/forward-deployed-engineer-interview-questions">interview questions</a>, or follow the free <a href="/roadmap">24-week roadmap</a>.</p>
    </Shell>
  );
}

// ─── Projects ────────────────────────────────────────────────────────────────

interface Project { name: string; size: string; who: Who; pain: string; build: string; show: string; trap: string; skills: string }

const PROJECTS: Project[] = [
  { name: 'The refund detective', size: 'Small', who: 'mehta', pain: 'Refunds take four days and nobody knows why!',
    build: 'Read two messy exports (orders and refunds), clean them, match them, and list every refund that is stuck with the reason beside it.',
    show: 'Rows in, rows matched, rows rejected and why. They must add up.', trap: 'Silently dropping bad rows. That’s not cleaning, that’s hiding evidence.', skills: 'Python, SQL, data cleaning' },
  { name: 'The no-show nagger', size: 'Small', who: 'mehta', pain: 'Patients book. Then they vanish. Like my hair.',
    build: 'A small service that reminds people the evening before and records who confirmed. Start with one clinic’s made-up data and a fake sender.',
    show: 'No-show rate before and after, and how you counted it.', trap: 'Sending the reminder twice. Or at 3 a.m. Or both.', skills: 'APIs, scheduling, retries' },
  { name: 'The 2004 translator', size: 'Medium', who: 'dev', pain: 'The old system only exports XML. On Tuesdays.',
    build: 'Put a clean, documented API in front of something old and awkward. Build the awkward thing too, so you can make it slow and flaky on purpose.',
    show: 'A test where the old system fails and yours doesn’t fall over.', trap: 'Trusting the old system’s documentation. It was written by an optimist.', skills: 'FastAPI, integration, caching' },
  { name: 'The policy librarian', size: 'Medium', who: 'mehta', pain: 'Nobody reads the policy. Including me.',
    build: 'Question answering over public documents that shows its source, and admits when it doesn’t know.',
    show: 'A test set of 50 questions, your score, cost per question, and the ones it still gets wrong.', trap: 'A great demo and no score. That’s a magic trick, not a project.', skills: 'RAG, evals, cost control' },
  { name: 'The careful intern', size: 'Big', who: 'sid', pain: 'I told them the AI can do refunds by itself. You’re welcome!',
    build: 'An agent that looks up an order and drafts a refund, but needs a human to approve anything big. Log every step.',
    show: 'Times it was blocked correctly, and a trace of one full run.', trap: 'Giving it the delete button.', skills: 'Tool calling, approvals, audit logs' },
  { name: 'The one real human', size: 'Boss level', who: 'zoya', pain: 'My favourite. Find a real person with a real problem.',
    build: 'A shop, a clinic, an NGO, your uncle’s business. Watch how they work, agree one page of scope, ship something small and hand it over.',
    show: 'What they did before, what they do now, and a quote you asked permission to use.', trap: 'Building what you find cool and then explaining to them why they need it.', skills: 'Discovery, scoping, everything' },
];

export function ProjectsPage() {
  return (
    <Shell crumbs={HOME}>
      <h1>6 Forward Deployed Engineer projects that <em>aren’t another to-do app</em></h1>
      <p className="g-lead">A good FDE project has a customer, a mess and a number. Here are six, from a small one to one that will make you a better engineer than any certificate.</p>

      <Strip title="Portfolio review" lines={[
        { who: 'kabir', says: 'I built a to-do app, a weather app and a chatbot.' },
        { who: 'zoya', mood: 'thinking', says: 'Who used them?' },
        { who: 'kabir', says: '…My mother opened the weather one.' },
        { who: 'zoya', mood: 'celebrating', says: 'A user! Now interview her.' },
      ]} />

      <h2>The six projects</h2>
      {PROJECTS.map((project, index) => (
        <article key={project.name} className="c-project">
          <header><Face who={project.who} mood="celebrating" size={76} /><p className="c-bubble">{project.pain}</p></header>
          <h3>{index + 1}. {project.name} <span>{project.size}</span></h3>
          <p>{project.build}</p>
          <dl>
            <div><dt>Show this number</dt><dd>{project.show}</dd></div>
            <div><dt>Classic trap</dt><dd>{project.trap}</dd></div>
            <div><dt>You practise</dt><dd>{project.skills}</dd></div>
          </dl>
        </article>
      ))}

      <h2>The README nobody closes</h2>
      <p>People skim. Answer these five things, in this order:</p>
      <ol>
        <li>What it does, in one sentence your mother would understand.</li>
        <li>Who it’s for.</li>
        <li>What changed, with a number. If it’s test data, say so.</li>
        <li>How to run it, in five commands or fewer.</li>
        <li>What you’d do next.</li>
      </ol>
      <Strip title="Honesty corner" lines={[
        { who: 'sid', says: 'Just write “saved millions”!' },
        { who: 'zoya', mood: 'oops', says: 'Write “cut 3 hours to 2.2 on test data”. It’s smaller, and I believe it.' },
      ]} />

      <h2>Before you publish</h2>
      <ul>
        <li>No real customer data. Not even “just a few rows”.</li>
        <li>No keys in the repo. Check the old commits too.</li>
        <li>A live link that works on a stranger’s phone.</li>
        <li>One thing that went wrong, and what you did about it. This is the bit interviewers ask about.</li>
      </ul>
      <p>Not sure you can build these yet? The free <a href="/roadmap">FDE roadmap</a> gets you there, with three projects along the way. Already built one? Go and defend it in these <a href="/forward-deployed-engineer-interview-questions">interview questions</a>.</p>
    </Shell>
  );
}
