const hasText = (value) => typeof value === 'string' && Boolean(value.trim());
const hasDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const secureUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
};
const hasEvidence = (question) =>
  Boolean(
    Array.isArray(question.evidence) &&
      question.evidence.length &&
      question.evidence.every(
        (evidence) =>
          secureUrl(evidence.url) && hasText(evidence.locator) && hasDate(evidence.checkedAt),
      ),
  );

// Publication remains the stronger gate. Editorial grades are not human calibration.
export function readyForPublication(question) {
  const review = question.review;
  return Boolean(
    question.published === true &&
      review?.status === 'approved' &&
      review.factChecked === true &&
      review.distractorsChecked === true &&
      review.gradeCalibrated === true &&
      review.learningUsefulnessChecked === true &&
      hasText(review.reviewedBy) &&
      hasDate(review.reviewedAt) &&
      hasEvidence(question),
  );
}

// A loopback prototype may use explicitly enabled, source-checked editorial content.
// Enabling is a root integration decision, not an automatic consequence of a URL.
export function readyForPrototype(question) {
  const review = question.review;
  const learning = question.learning;
  return Boolean(
    question.prototypeEnabled === true &&
      review?.status === 'editorial-reviewed' &&
      review.factChecked === true &&
      review.distractorsChecked === true &&
      review.gradeReviewed === true &&
      review.gradeReviewMode === 'editorial-provisional' &&
      review.learningUsefulnessChecked === true &&
      hasText(review.reviewedBy) &&
      hasDate(review.reviewedAt) &&
      ['oneLine', 'why', 'example', 'limit'].every((key) => hasText(learning?.[key])) &&
      question.distractorNotes?.length === 3 &&
      hasEvidence(question) &&
      question.evidence.every(
        (evidence) =>
          evidence.access === 'body-read' && hasText(evidence.label) && hasText(evidence.claim),
      ),
  );
}
