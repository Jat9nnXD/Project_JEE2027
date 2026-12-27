import React from 'react';

interface ParticleBurstProps {
  active: boolean;
}

const PARTICLE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const ParticleBurst: React.FC<ParticleBurstProps> = ({ active }) => {
  if (!active) return null;

  return (
    <span className="particle-burst" aria-hidden="true">
      {PARTICLE_ANGLES.map((angle, idx) => (
        <span
          key={angle}
          className="particle-dot"
          style={
            {
              '--particle-angle': `${angle}deg`,
              '--particle-delay': `${idx * 10}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
};
