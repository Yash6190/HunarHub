
import React, { useState } from "react";

function generateQuestion() {
  const operators = ["+", "-"];
  const operator = operators[Math.floor(Math.random() * operators.length)];

  let first = Math.floor(Math.random() * 20) + 1;
  let second = Math.floor(Math.random() * 20) + 1;

  // Keep subtraction answers positive
  if (operator === "-" && second > first) {
    [first, second] = [second, first];
  }

  const answer =
    operator === "+"
      ? first + second
      : first - second;

  return {
    first,
    second,
    operator,
    answer,
  };
}

export default function MathCaptcha({ onVerified }) {
  const [question, setQuestion] = useState(generateQuestion);
  const [userAnswer, setUserAnswer] = useState("");
  const [verified, setVerified] = useState(false);

  const handleAnswerChange = (e) => {
    const value = e.target.value;

    setUserAnswer(value);

    const isCorrect =
      value.trim() !== "" &&
      Number(value) === question.answer;

    setVerified(isCorrect);
    onVerified(isCorrect);
  };

  const refreshCaptcha = () => {
    setQuestion(generateQuestion());
    setUserAnswer("");
    setVerified(false);
    onVerified(false);
  };

  return (
    <div className="math-captcha">
      <div className="captcha-heading">
        <div>
          <strong>Security verification</strong>
          <p>Solve this simple math question.</p>
        </div>

        <button
          type="button"
          className="captcha-refresh"
          onClick={refreshCaptcha}
          aria-label="Generate a new CAPTCHA question"
          title="New question"
        >
          ↻
        </button>
      </div>

      <div className="captcha-question">
        <span>
          {question.first} {question.operator} {question.second} = ?
        </span>
      </div>

      <div className="captcha-answer">
        <input
          type="number"
          inputMode="numeric"
          placeholder="Enter your answer"
          value={userAnswer}
          onChange={handleAnswerChange}
          aria-label="CAPTCHA answer"
          aria-invalid={userAnswer !== "" && !verified}
          autoComplete="off"
        />

        {verified && (
          <span className="captcha-success">
            ✓ Verified
          </span>
        )}

        {userAnswer !== "" && !verified && (
          <span className="captcha-invalid">
            Incorrect answer
          </span>
        )}
      </div>
    </div>
  );
}
