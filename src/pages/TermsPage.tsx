import React from 'react';

export const TermsPage: React.FC = () => (
  <div className="container" style={{ maxWidth: '800px', padding: '2rem 1rem' }}>
    <div className="card">
      <h1>Terms and Conditions</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Last updated: December 23, 2026
      </p>
      <h3>1. Independent Practice Platform</h3>
      <p>
        Easy Learns is a free, independent Computer-Based Test practice platform for JEE Main Paper 1
        (B.E./B.Tech.) aspirants. It is not officially affiliated with, endorsed by, or connected
        to the National Testing Agency (NTA).
      </p>
      <h3>2. Academic Integrity &amp; Question Sources</h3>
      <p>
        Previous-year questions and answer keys include source references and verification
        statuses. Where redistribution is restricted, official source references are linked.
      </p>
      <h3>3. Score &amp; Percentile Disclaimer</h3>
      <p>
        Scores are calculated according to the configured test marking scheme. Easy Learns does not
        predict official NTA percentiles, as official normalization depends on multi-shift
        candidate cohorts.
      </p>
    </div>
  </div>
);
