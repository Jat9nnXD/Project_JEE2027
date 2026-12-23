import React, { useEffect, useState } from 'react';
import { Trash2, Play } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MathText } from '../components/MathText';
import { PracticeEngine } from '../components/PracticeEngine';
import type { Bookmark, Question } from '../types/database';

export const BookmarksPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [practiceMode, setPracticeMode] = useState(false);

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
    const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
    showToast('Bookmark removed', 'info');
  };

  const questions = bookmarks.map((b) => b.question).filter(Boolean) as Question[];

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
      ) : loading ? (
        <div className="card">
          <div className="skeleton" style={{ height: '1.5rem', width: '50%' }} />
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ margin: 0 }}>You have not bookmarked any questions yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {bookmarks.map((b) => (
            <div key={b.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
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
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => removeBookmark(b.id)}
                aria-label="Remove bookmark"
              >
                <Trash2 size={16} color="var(--status-danger)" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
