import React, { useEffect, useRef, useState } from 'react';
import { Trash2, Play, Bookmark as BookmarkIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MathText } from '../components/MathText';
import { PracticeEngine } from '../components/PracticeEngine';
import {
  FloatingSelectionToolbar,
  HoldToConfirmButton,
  SkeletonFade,
} from '../components/motion';
import type { Bookmark, Question } from '../types/database';

export const BookmarksPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [practiceMode, setPracticeMode] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  const loadBookmarks = async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('bookmarks')
      .select('*, question:questions(*, subject:subjects(name), options:question_options(*))')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    setBookmarks((data as Bookmark[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadBookmarks();
  }, [user]);

  const removeBookmark = async (bookmarkId: string) => {
    if (!supabase) return;
    setRemovingId(bookmarkId);
    const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
    if (error) {
      setRemovingId(null);
      showToast(error.message, 'error');
      return;
    }
    window.setTimeout(() => {
      setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
      setRemovingId(null);
      showToast('Bookmark removed', 'info');
    }, 200);
  };

  const questions = bookmarks.map((b) => b.question).filter(Boolean) as Question[];

  const skeletonUI = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {[1, 2, 3].map((i) => (
        <div key={i} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <div className="skeleton" style={{ height: '1.25rem', width: '4.5rem' }} />
            <div className="skeleton" style={{ height: '1.25rem', width: '3rem' }} />
          </div>
          <div className="skeleton" style={{ height: '1.1rem', width: '88%' }} />
          <div className="skeleton" style={{ height: '1.1rem', width: '62%' }} />
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1>Bookmarked Questions</h1>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Review and re-practice questions you saved during tests or practice sessions.
          </p>
        </div>
        {questions.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setPracticeMode((prev) => !prev)}
          >
            <Play size={16} />
            <span>{practiceMode ? 'Back to List' : `Practice All (${questions.length})`}</span>
          </button>
        )}
      </div>

      {practiceMode ? (
        <PracticeEngine questions={questions} loading={loading} />
      ) : (
        <SkeletonFade loading={loading} skeleton={skeletonUI}>
          {bookmarks.length === 0 ? (
            <div className="modern-empty-card empty-state-rise">
              <span className="modern-empty-icon" aria-hidden="true">
                <BookmarkIcon size={19} />
              </span>
              <strong style={{ fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                No bookmarked questions yet
              </strong>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: 360 }}>
                Save tricky questions during mock tests or chapter practice to revisit them here anytime.
              </p>
            </div>
          ) : (
            <div ref={listContainerRef} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <FloatingSelectionToolbar containerRef={listContainerRef} />
              {bookmarks.map((b) => (
                <div
                  key={b.id}
                  className={`card ${removingId === b.id ? 'item-collapsing' : ''}`}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.4rem' }}>
                      {b.question?.subject && (
                        <span className="badge badge-info">{b.question.subject.name}</span>
                      )}
                      {b.question?.exam_year && (
                        <span className="badge badge-neutral">{b.question.exam_year}</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.95rem' }}>
                      <MathText text={b.question?.statement_en ?? ''} />
                    </div>
                  </div>
                  <HoldToConfirmButton
                    durationMs={900}
                    holdingLabel="Hold"
                    ariaLabel="Hold to remove bookmark"
                    title="Hold to remove bookmark"
                    onConfirm={() => removeBookmark(b.id)}
                  >
                    <Trash2 size={15} color="var(--status-danger)" />
                  </HoldToConfirmButton>
                </div>
              ))}
            </div>
          )}
        </SkeletonFade>
      )}
    </div>
  );
};
