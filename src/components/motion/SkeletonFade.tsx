import React from 'react';

interface SkeletonFadeProps {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Cross-fades a skeleton placeholder directly into real content using
 * identical grid bounds so there is zero abrupt flash or layout shift.
 */
export const SkeletonFade: React.FC<SkeletonFadeProps> = ({
  loading,
  skeleton,
  children,
  className = '',
}) => {
  return (
    <div className={`skeleton-fade ${loading ? 'is-loading' : 'is-loaded'} ${className}`}>
      <div className="skeleton-fade-layer skeleton-fade-placeholder" aria-hidden={!loading}>
        {skeleton}
      </div>
      <div className="skeleton-fade-layer skeleton-fade-content" aria-hidden={loading}>
        {children}
      </div>
    </div>
  );
};
