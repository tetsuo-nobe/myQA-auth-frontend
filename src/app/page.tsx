"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getQuestions, postQuestion, Question } from "@/lib/api";

// Cognito のサインページの Amplify UI コンポーネント
import { Amplify } from 'aws-amplify';
import { Authenticator, useAuthenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css'
import { fetchAuthSession } from 'aws-amplify/auth';

// Congito サインインページ日本語化
import { I18n } from "aws-amplify/utils";
import { PT_BR } from "@/translations/pt-br/ja";
I18n.putVocabularies(PT_BR);
I18n.setLanguage('ja');

// Cognito のプール ID やクライアント ID を設定
import awsExports from '@/utils/aws-exports';
Amplify.configure(awsExports);

export default function Home() {
  const { authStatus } = useAuthenticator();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState("");

  // 質問投稿フォームの状態
  const [questionText, setQuestionText] = useState("");
  const [category, setCategory] = useState("");
  const [submitting, setSubmitting] = useState(false);

  /** 認証トークン取得と質問一覧取得を直列で行う */
  const fetchWithToken = async () => {
    setLoading(true);
    try {
      const idToken = (await fetchAuthSession()).tokens?.idToken?.toString() || "";
      setToken(idToken);
      const data = await getQuestions(idToken);
      setQuestions(data);
    } catch (e: unknown) {
      if (e instanceof Error) setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authStatus === "authenticated") {
      fetchWithToken();
    }
  }, [authStatus]);

  /** 質問を投稿する */
  const handleSubmit = async (loginId: string) => {
    if (!questionText.trim()) {
      setError("質問内容を入力してください。");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await postQuestion(questionText, loginId, category, token);
      setQuestionText("");
      setCategory("");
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

  return (
    <Authenticator loginMechanisms={['email']}>
        {({ signOut, user }) => (
    <>
      <h1>Q&amp;A</h1>
      <div style={{ textAlign: 'right' }}>
          <p>ユーザー ID:{user?.signInDetails?.loginId}</p>
          <button onClick={signOut} style={{ fontSize: "12px", padding: "4px 12px", backgroundColor: "#fffde6", color: "#333" }}>サインアウト</button>
      </div>

      {/* 質問投稿フォーム */}
      <div className="form-group">
        <label htmlFor="question-text">質問内容</label>
        <textarea
          id="question-text"
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          placeholder="質問を入力してください"
        />
      </div>
      <div className="form-group">
        <label htmlFor="questioner-name">質問者 ID</label>
        <input
          id="questioner-name"
          type="text"
          value={user?.signInDetails?.loginId || ""}
          readOnly
          style={{ backgroundColor: "#f5f5f5" }}
        />
      </div>
      <div className="form-group">
        <label htmlFor="category">カテゴリ</label>
        <select
          id="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">選択してください</option>
          <option value="技術関連">技術関連</option>
          <option value="一般">一般</option>
        </select>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="button-group">
        <button onClick={() => handleSubmit(user?.signInDetails?.loginId || "")} disabled={submitting}>
          {submitting ? "送信中..." : "質問投稿"}
        </button>
      </div>

      {/* 質問一覧 */}
      <h2 style={{ marginBottom: "12px" }}>質問一覧</h2>
      {questions.length === 0 ? (
        <p>質問はまだありません。</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>質問</th>
              <th>質問者</th>
              <th>カテゴリ</th>
              <th>質問日時</th>
              <th>回答数</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((q) => (
              <tr key={q.question_id}>
                <td>
                  <Link href={`/questions/${q.question_id}`}>
                    {q.question_text}
                  </Link>
                </td>
                <td>{q.questioner_name}</td>
                <td>{q.category}</td>
                <td>{q.question_datetime}</td>
                <td>{q.answer_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
    )}
    </Authenticator>
  );
}
