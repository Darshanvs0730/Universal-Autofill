import type { AutofillSession } from '../shared/types';

export function ReviewPanel({ session }: { session?: AutofillSession }) {
  if (!session || !session.results || session.results.length === 0) {
    return (
      <div className="review-root" style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)' }}>
        <p style={{ fontSize: '13px', margin: 0 }}>No autofill activity yet</p>
        <p style={{ fontSize: '12px', margin: '6px 0 0', color: 'var(--muted-2)' }}>Open a form and run Universal Autofill to see your results here.</p>
      </div>
    );
  }

  const detected = session.results.length;
  const filled = session.results.filter(r => r.outcome === 'verified' || r.outcome === 'applied_unverified').length;
  const needReview = session.results.filter(r => r.band === 'review').length;

  return (
    <div className="review-root">
      <div className="review-summary" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Field Results</h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px' }}>{detected} detected · {filled} filled · {needReview} need review</p>
        </div>
      </div>
      <div className="review-list review-list-lite">
        {session.results.map((result, i) => {
          const confidenceScore = result.prediction ? Math.round(result.prediction.confidence * 100) : 0;
          const tone = result.band === 'auto' ? 'good' : result.band === 'review' ? 'warn' : 'muted';
          
          return (
            <div className="review-row" key={result.fieldId || i}>
              <div>
                <span>{result.prediction?.canonicalField || result.fieldId}</span>
                <strong>{result.prediction?.recommendedAnswer || '(empty)'}</strong>
              </div>
              <em className={tone}>{confidenceScore}%</em>
            </div>
          );
        })}
      </div>
    </div>
  );
}
