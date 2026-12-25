import styles from './LegalPage.module.css';

export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <a href="/" className={styles.backLink}>← Back to home</a>
        <h1>Privacy Notice</h1>
        <p className={styles.lastUpdated}>Last updated: December 2026 · Version 1.0</p>

        <section>
          <h2>What we collect and why</h2>
          <p>
            When you create an account, we store your name and email address. If you sign in with
            Google instead, we receive your name, email address, and profile picture from Google. We
            use this to create your account and show your name in the platform.
          </p>
          <p>
            On every sign-in and session restore, we collect device and browser information: browser
            name and version, operating system, device type (desktop/tablet/mobile), screen size,
            language, timezone, and whether your device supports touch. Our server adds your IP
            address, country, city and region (worked out from your connection).
          </p>
          <p>
            We collect this data to:
          </p>
          <ul>
            <li>Show you your own login history so you can spot unauthorized access</li>
            <li>Understand what devices and browsers our learners use so we can optimize the platform</li>
            <li>Debug issues when the platform doesn't work on a specific device</li>
          </ul>
          <p>
            We also store your learning progress (which levels you've completed, how many attempts,
            hints used, time spent) and code submissions (capped at 20 KB each, last 5 per level).
          </p>
          <p>
            For the daily review and your streak, we store which review questions are due and when,
            the steps you have finished in longer levels, and your minutes of learning per day. We use
            this to bring questions back at the right time and to keep your progress the same on every
            device. It is included when you export your data and removed when you delete your account.
          </p>
          <p>
            You can try the first five levels without an account. Until you sign in, your progress,
            streak and review answers stay in your browser and are not sent to us. When you sign in or
            create an account, we move that progress into your account and store it with the rest of
            your learning data. If you never do, clearing this site's data in your browser removes it.
          </p>
        </section>

        <section>
          <h2>What we don't do</h2>
          <ul>
            <li>We never sell or share your data with third parties</li>
            <li>We have no advertising, no third-party trackers, no analytics scripts</li>
            <li>We never access your AI API key — it stays in your browser's IndexedDB</li>
            <li>We never see or store your password in plain text — it is hashed by our authentication provider (Supabase), and Google sign-in passwords stay with Google</li>
          </ul>
        </section>

        <section>
          <h2>AI features</h2>
          <p>
            AI exercises use your own API key from providers like Google AI Studio, Groq, or
            OpenRouter. Your key is stored only in your browser (IndexedDB) and sent directly from
            your browser to the AI provider. It never passes through our servers.
          </p>
          <p>
            <strong>Warning:</strong> Free AI tiers may log or use your prompts for training.
            Never paste personal, customer, or confidential data into AI exercises.
          </p>
        </section>

        <section>
          <h2>Your rights</h2>
          <p>Under the India Digital Personal Data Protection Act 2023 and general good practice:</p>
          <ul>
            <li><strong>View:</strong> See your progress on your Profile page, and your devices and login history in Settings</li>
            <li><strong>Export:</strong> Download all your data as JSON from Settings → Export</li>
            <li><strong>Delete:</strong> Permanently delete your account and all data from Settings → Delete Account</li>
          </ul>
          <p>
            Deletion is immediate and irreversible. All your data, including progress, submissions,
            and login history, is permanently removed from our database.
          </p>
        </section>

        <section>
          <h2>Data storage</h2>
          <p>
            Your data is stored in a Supabase Postgres database (hosted on AWS in Singapore).
            The website and API are hosted on Vercel. All connections
            use HTTPS.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <p>
            For privacy questions or complaints, email:{' '}
            <a href="mailto:psvishnu131@gmail.com">psvishnu131@gmail.com</a>
          </p>
        </section>
      </div>
    </div>
  );
}
