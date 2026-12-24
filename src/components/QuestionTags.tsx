import React from 'react';
import type { QuestionDifficulty, QuestionType } from '../types/database';

interface QuestionTagsProps {
  subjectName?: string | null;
  chapterName?: string | null;
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
  questionType?: QuestionType;
}

export const QuestionTags: React.FC<QuestionTagsProps> = ({
  subjectName,
  chapterName,
  topic,
  difficulty,
  questionType,
}) => {
  const diffLabel =
    difficulty === 'easy'
      ? 'Easy'
      : difficulty === 'medium'
      ? 'Medium'
      : difficulty === 'hard'
      ? 'Hard'
      : null;

  const diffClass =
    difficulty === 'easy'
      ? 'badge-easy'
      : difficulty === 'medium'
      ? 'badge-medium'
      : difficulty === 'hard'
      ? 'badge-hard'
      : 'badge-neutral';

  const typeLabel =
    questionType === 'numerical'
      ? 'Numerical'
      : questionType
      ? 'MCQ'
      : null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
      {subjectName && <span className="badge badge-info">{subjectName}</span>}
      {chapterName && <span className="badge badge-neutral">{chapterName}</span>}
      {topic && <span className="badge badge-neutral">{topic}</span>}
      {diffLabel && <span className={`badge ${diffClass}`}>{diffLabel}</span>}
      {typeLabel && <span className="badge badge-neutral">{typeLabel}</span>}
    </div>
  );
};
