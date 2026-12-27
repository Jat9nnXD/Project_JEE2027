import React from 'react';
import { Check } from 'lucide-react';

export interface StepItem {
  id: string;
  title: string;
  subtitle?: string;
}

interface StepProgressProps {
  steps: StepItem[];
  completedCount: number;
  orientation?: 'horizontal' | 'vertical';
}

export const StepProgress: React.FC<StepProgressProps> = ({
  steps,
  completedCount,
  orientation = 'horizontal',
}) => {
  return (
    <div
      className={`step-progress step-progress--${orientation}`}
      role="list"
      aria-label="Progress milestones"
    >
      {steps.map((step, index) => {
        const isCompleted = index < completedCount;
        const isActive = index === completedCount;
        const connectorFilled = index < completedCount;
        const showConnector = index < steps.length - 1;

        return (
          <div
            key={step.id}
            className={`step-progress-item ${isCompleted ? 'is-completed' : ''} ${
              isActive ? 'is-active' : ''
            }`}
            role="listitem"
          >
            <div className="step-progress-track">
              <div className="step-progress-node">
                {isCompleted ? (
                  <Check size={13} strokeWidth={2.75} />
                ) : (
                  <span>{index + 1}</span>
                )}
              </div>
              {showConnector && (
                <div className="step-progress-line" aria-hidden="true">
                  <div
                    className="step-progress-line-fill"
                    style={{
                      transform:
                        orientation === 'horizontal'
                          ? `scaleX(${connectorFilled ? 1 : 0})`
                          : `scaleY(${connectorFilled ? 1 : 0})`,
                    }}
                  />
                </div>
              )}
            </div>
            <div className="step-progress-text">
              <div className="step-progress-title">{step.title}</div>
              {step.subtitle && <div className="step-progress-subtitle">{step.subtitle}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
};
