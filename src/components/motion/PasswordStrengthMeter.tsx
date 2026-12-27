import React, { useMemo } from 'react';
import { Check, Circle } from 'lucide-react';

interface PasswordStrengthMeterProps {
  password: string;
  confirmPassword?: string;
}

interface RuleItem {
  label: string;
  met: boolean;
}

const LEVEL_META = [
  { label: '—', color: 'var(--border-strong)' },
  { label: 'Weak', color: 'var(--status-danger)' },
  { label: 'Fair', color: '#EA580C' },
  { label: 'Good', color: '#CA8A04' },
  { label: 'Strong', color: 'var(--status-success)' },
] as const;

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
  confirmPassword,
}) => {
  const { rules, score } = useMemo(() => {
    const hasLength = password.length >= 8;
    const hasNumber = /\d/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);
    const hasUpper = /[A-Z]/.test(password);

    const items: RuleItem[] = [
      { label: '8+ characters', met: hasLength },
      { label: 'Contains a number', met: hasNumber },
      { label: 'Contains a symbol', met: hasSymbol },
    ];

    if (confirmPassword !== undefined) {
      items.push({
        label: 'Passwords match',
        met: password.length > 0 && password === confirmPassword,
      });
    }

    let pts = 0;
    if (password.length > 0) {
      if (hasLength) pts += 1;
      if (hasNumber) pts += 1;
      if (hasSymbol) pts += 1;
      if (hasUpper || password.length >= 12) pts += 1;
      pts = Math.max(1, pts);
    }

    return { rules: items, score: pts };
  }, [password, confirmPassword]);

  const meta = LEVEL_META[score] ?? LEVEL_META[0];

  return (
    <div className="pw-meter" aria-live="polite">
      <div className="pw-meter-header">
        <span className="pw-meter-label">Strength (estimate):</span>
        <span className="pw-meter-value" style={{ color: score > 0 ? meta.color : 'var(--text-muted)' }}>
          {meta.label}
        </span>
      </div>

      <div className="pw-meter-bars" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={4}>
        {[1, 2, 3, 4].map((segment) => {
          const active = score >= segment;
          return (
            <span key={segment} className="pw-meter-track">
              <span
                className="pw-meter-fill"
                style={{
                  transform: active ? 'scaleX(1)' : 'scaleX(0)',
                  backgroundColor: active ? meta.color : 'transparent',
                }}
              />
            </span>
          );
        })}
      </div>

      <ul className="pw-meter-rules">
        {rules.map((rule) => (
          <li
            key={rule.label}
            className={`pw-meter-rule ${rule.met ? 'pw-meter-rule-met' : ''}`}
          >
            <span className="pw-meter-icon" aria-hidden="true">
              {rule.met ? <Check size={11} strokeWidth={3} /> : <Circle size={10} strokeWidth={2} />}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
