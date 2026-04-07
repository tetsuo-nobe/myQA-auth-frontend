"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getQuestion, postAnswer, Question, Answer } from "@/lib/api";
import { fetchAuthSession } from 'aws-amplify/auth';
import { useAuthenticator } from '@aws-amplify/ui-react';

export default function QuestionPage() {
  const params = useParams();
  const router = useRouter();
  const questionId = params.question_id as string;
  const { user } = useAuthenticator();

  const [question, setQuestion] = useState<Question | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [answerText, setAnswerText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [token, setToken] = useState("");

  /** 認証トークン取得と質問詳細・回答一覧取得を直列で行う */
  const fetchWithToken = async () => {
    try {
      const idToken = (await fetchAuthSession()).tokens?.idToken?.toString() || "";
      setToken(idToken);
      const data = await getQuestion(questionId, idToken);
      setQuestion(data.question);
      setAnswers(data.answers);
    } catch (e: unknown) {
      if (e instanceof Error) setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithToken();
  }, [questionId]);

  /** 回答を投稿する */
  const handleSubmit = async () => {
    if (!answerText.trim()) {
      setError("回答内容を入力してください。");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const loginId = user?.signInDetails?.loginId || "";
      await postAnswer(questionId, answerText, loginId, token);
      setAnswerText("");
      fetchWithToken();
    } catch (e: unknown) {
      if (e instanceof Error) {
        setError(e.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p>読み込み中...</p>;
  if (!question) return <p className="error">質問が見つかりません。</p>;

  return (
    <>
      <h1>{question.question_text}</h1>
      <p>
        質問者: {question.questioner_name} ／ カテゴリ: {question.category} ／
        質問日時: {question.question_datetime}
      </p>

      <hr style={{ margin: "20px 0" }} />

      {/* 回答入力フォーム */}
      <div className="form-group">
        <label htmlFor="answer-text">回答</label>
        <textarea
          id="answer-text"
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          placeholder="回答を入力してください"
        />
      </div>
      <div className="form-group">
        <label htmlFor="answerer-name">回答者 ID</label>
        <input
          id="answerer-name"
          type="text"
          value={user?.signInDetails?.loginId || ""}
          readOnly
          style={{ backgroundColor: "#f5f5f5" }}
        />
      </div>

      {error && <p className="error">{error}</p>}

      <div className="button-group">
        <button onClick={handleSubmit} disabled={submitting}>
          {submitting ? "送信中..." : "回答する"}
        </button>
        <button
          onClick={() => router.push("/")}
          style={{ backgroundColor: "#666" }}
        >
          Top に戻る
        </button>
      </div>

      {/* 回答一覧 */}
      <h2 style={{ marginTop: "16px", marginBottom: "12px" }}>
        回答一覧（{answers.length}件）
      </h2>
      {answers.length === 0 ? (
        <p>まだ回答はありません。</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>回答</th>
              <th>回答者</th>
              <th>回答日時</th>
            </tr>
          </thead>
          <tbody>
            {answers.map((a) => (
              <tr key={a.kind}>
                <td>{a.answer_text}</td>
                <td>{a.answerer_name}</td>
                <td>{a.answer_datetime}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
