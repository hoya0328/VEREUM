import { cardMetadata } from './exploration-bank.mjs';

export function concealsCardIdentity(question, phase) {
  return question.id.startsWith('v1-') && !['won', 'lost', 'revealed'].includes(phase);
}

export function encounterCard(question, encounter) {
  if (!concealsCardIdentity(question, encounter.phase)) return cardMetadata(question);
  return {
    id: `pending-${encounter.id}`,
    title: '아직 열리지 않은 지식 카드',
    number: null,
    regionId: question.regionId,
    difficulty: question.difficulty,
    quizTitle: question.quizTitle,
    recoveryEncounterId: encounter.id,
  };
}
