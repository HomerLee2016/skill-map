import AnswerQuestion from '../AnswerQuestion';
import IncorrectReviewScreen from '../IncorrectReviewScreen';
import QuestionTracker from '../QuestionTracker';
import type { useRevisionSession } from '../../hooks/useRevisionSession';

type Session = ReturnType<typeof useRevisionSession>;

function ExitRevisionButton({ onExit }: { onExit: () => void }) {
  return (
    <div className="revision-exit-row">
      <button
        type="button"
        className="icon-btn revision-exit-btn"
        onClick={onExit}
        aria-label="Exit revision"
        title="Exit revision (back to the summary; answers so far are saved)"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

export function RevisionSessionView({ session }: { session: Session }) {
  const {
    revisionQuestions, answers, correctMap, currentIdx, finished, showIncorrectReview, score, totalQuestions,
    isLastQuestion, autoAdvanceOnCorrect, setAutoAdvanceOnCorrect, audioTrackEnabled, setAudioTrackEnabled,
  } = session;

  if (showIncorrectReview) {
    return (
      <>
        <ExitRevisionButton onExit={session.finishIncorrectReview} />
        <IncorrectReviewScreen
          questions={revisionQuestions}
          answers={answers}
          correctMap={correctMap}
          title="Revision review"
          subtitle="Review the questions you answered incorrectly."
          onFinish={session.finishIncorrectReview}
        />
      </>
    );
  }

  if (revisionQuestions.length === 0) {
    return (
      <div className="tests-score">
        <p>No questions are due for review right now. Come back later.</p>
        <button type="button" className="toolbar-btn" onClick={() => { void session.showLearntSummary(); }}>Back to summary</button>
      </div>
    );
  }

  return (
    <div className="test-question-container">
      <ExitRevisionButton onExit={() => { void session.showLearntSummary(); }} />
      <QuestionTracker
        totalQuestions={revisionQuestions.length}
        answers={answers}
        correctMap={correctMap}
        currentIndex={currentIdx}
        limit={15}
        disabled
        onSelectQuestion={session.jumpToQuestion}
        questionNumbers={revisionQuestions.map((question) => question.displayQuestionNumber ?? question.question_number)}
        slidingWindow
      />
      {revisionQuestions.slice(currentIdx, currentIdx + 1).map((q) => (
        <AnswerQuestion
          key={`${q.question_number}-${q.question}`}
          q={q}
          answers={answers}
          correctMap={correctMap}
          handleAnswerSelect={session.handleAnswerSelect}
          onNextQuestion={session.handleNextQuestionOrFinish}
          showNextButton={!!answers[q.question_number] && !finished && (!isLastQuestion || !autoAdvanceOnCorrect)}
          autoAdvanceOnCorrect={autoAdvanceOnCorrect}
          onAutoAdvanceChange={setAutoAdvanceOnCorrect}
          audioTrackEnabled={audioTrackEnabled}
          onAudioTrackEnabledChange={setAudioTrackEnabled}
          onAudioPlaybackStart={session.handleAudioPlaybackStart}
          onAudioPlaybackEnd={session.handleAudioPlaybackEnd}
          onAudioPlaybackError={session.handleAudioPlaybackError}
        />
      ))}
      {finished ? (
        <div className="tests-score">
          <p>Finished! Score: {score} / {totalQuestions}</p>
          <button type="button" className="toolbar-btn toolbar-btn--primary" onClick={session.startIncorrectReview}>
            Review Incorrect Answers
          </button>
        </div>
      ) : null}
    </div>
  );
}
