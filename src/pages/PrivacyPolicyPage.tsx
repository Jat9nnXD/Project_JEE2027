import React from 'react';

export const PrivacyPolicyPage: React.FC = () => (
  <div className="container" style={{ maxWidth: '800px', padding: '2rem 1rem' }}>
    <div className="card">
      <h1>Privacy Policy</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Last updated: December 23, 2026
      </p>
      <h3>1. Information We Collect</h3>
      <p>
        Easy Learns collects only the information necessary to provide your examination practice
        account: your name, email address, target examination year, test attempts, responses,
        results, and bookmarked questions.
      </p>
      <h3>2. How We Use Your Data</h3>
      <p>
        Your data is used exclusively to persist examination attempts, compute server-side scores,
        and display your personal performance analytics. We do not sell student data or show
        third-party advertisements.
      </p>
      <h3>3. Data Security &amp; Access Control</h3>
      <p>
        All user records are stored in PostgreSQL with Row Level Security (RLS) enabled so that
        only you can access your attempts, responses, results, and bookmarks.
      </p>
    </div>
  </div>
);
