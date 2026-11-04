import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readyForPrototype, readyForPublication } from '../server/content-policy.mjs';

test('로컬 편집 검수는 원문·보기·학습가치를 요구하며 실사용 난도와 공개승인을 대신하지 않는다', () => {
  const q = {
    prototypeEnabled: true,
    published: false,
    learning: { oneLine: '새 개념', why: '이유', example: '생활예', limit: '조건' },
    distractorNotes: [{}, {}, {}],
    evidence: [
      {
        url: 'https://example.org/source',
        locator: 'section 2',
        checkedAt: '2026-11-04',
        access: 'body-read',
        label: 'Primary source',
        claim: 'Claim matched to the stated source section',
      },
    ],
    review: {
      status: 'editorial-reviewed',
      factChecked: true,
      distractorsChecked: true,
      gradeReviewed: true,
      gradeReviewMode: 'editorial-provisional',
      gradeCalibrated: false,
      learningUsefulnessChecked: true,
      reviewedBy: 'AI editor',
      reviewedAt: '2026-11-04',
    },
  };
  assert(readyForPrototype(q));
  assert(!readyForPublication(q));
  assert(!readyForPrototype({ ...q, prototypeEnabled: false }));
  for (const key of [
    'factChecked',
    'distractorsChecked',
    'gradeReviewed',
    'learningUsefulnessChecked',
  ])
    assert(!readyForPrototype({ ...q, review: { ...q.review, [key]: false } }));
  assert(!readyForPrototype({ ...q, evidence: [{ ...q.evidence[0], access: 'search-result' }] }));
  assert(!readyForPrototype({ ...q, learning: { ...q.learning, why: '' } }));
  for (const url of ['https://', 'https://name:password@example.org/source', 'javascript:alert(1)'])
    assert(!readyForPrototype({ ...q, evidence: [{ ...q.evidence[0], url }] }));
  assert(!readyForPrototype({ ...q, evidence: [{ ...q.evidence[0], claim: '' }] }));
  assert(!readyForPrototype({ ...q, review: { ...q.review, reviewedAt: 'unverified' } }));
  assert(
    !readyForPublication({ ...q, published: true, review: { ...q.review, status: 'approved' } }),
  );
  assert(
    !readyForPublication({
      ...q,
      published: true,
      review: { ...q.review, status: 'approved', gradeCalibrated: 'false' },
    }),
  );
});
