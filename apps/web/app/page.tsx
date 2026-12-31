'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Header from './components/Header';
import { getToken, getUser } from '../lib/auth';

interface Prompt {
  id: string;
  title: string;
  content: string;
  tags: string[];
  author: string;
  votes: number;
  hasVoted?: boolean;
  createdAt: string;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function Home() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState<any>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [author, setAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const token = getToken();
      const res = await fetch(`${API}/api/prompts`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setPrompts(data.prompts || []);
    } catch (e) {
      setError('Impossible de charger les prompts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setUser(getUser());
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const token = getToken();
      const currentUser = getUser();

      const res = await fetch(`${API}/api/prompts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          tags,
          author: currentUser?.username || author.trim() || 'anonymous',
        }),
      });

      if (!res.ok) throw new Error('Erreur creation');

      setTitle('');
      setContent('');
      setTagsInput('');
      setAuthor('');
      setShowForm(false);
      await load();
    } catch (e) {
      alert('Erreur lors de la création');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (id: string) => {
    const token = getToken();
    if (!token) {
      alert('Connecte-toi pour voter ! 🔐');
      return;
    }

    setVotingId(id);
    try {
      const res = await fetch(`${API}/api/prompts/${id}/vote`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Erreur vote');

      const data = await res.json();
      setPrompts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, votes: data.votes, hasVoted: data.hasVoted } : p
        )
      );
    } catch (e) {
      alert('Erreur lors du vote');
    } finally {
      setVotingId(null);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Prompt copié ! 📋');
  };

  const filteredPrompts = prompts.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.content.toLowerCase().includes(search.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <>
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white flex">
        {/* SIDEBAR */}
        <aside className="hidden lg:flex flex-col w-64 border-r border-slate-800/80 bg-slate-950/50 p-5">
          <div className="flex items-center gap-2 mb-8">
            <span className="text-2xl">🔒</span>
            <div>
              <div className="font-bold text-lg leading-tight">PromptVault</div>
              <div className="text-[11px] text-slate-400">
                The open-source GitHub for AI prompts
              </div>
            </div>
          </div>

          <nav className="space-y-1 text-sm">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/80 text-white font-medium">
              📄 All Prompts
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
            >
              ✨ New Prompt
            </button>
            <button
              onClick={() => alert('Bientôt disponible !')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
            >
              ⭐ Starred
            </button>
            <button
              onClick={() => alert('Bientôt disponible !')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
            >
              🗂️ My Vault
            </button>
          </nav>

          <div className="mt-8">
            <div className="text-xs uppercase tracking-wider text-slate-500 mb-3">
              Trending Tags
            </div>
            <div className="flex flex-wrap gap-2">
              {['test', 'demo', 'gpt4', 'midjourney'].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearch(tag)}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 hover:border-indigo-500 transition"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <main className="flex-1 p-6 lg:p-10 max-w-6xl mx-auto">
          {/* TOP BAR INTERNE */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-2">
                🔐 PromptVault
              </h1>
              <p className="text-slate-400 text-sm mt-1">
                The open-source GitHub for AI prompts
              </p>
              <p className="text-xs text-slate-500 mt-2">
                {prompts.length} Prompt{prompts.length > 1 ? 's' : ''} • Open Source
              </p>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompts, tags, users..."
                className="bg-slate-900/80 border border-slate-700 rounded-lg px-4 py-2 text-sm w-64 focus:border-indigo-500 outline-none"
              />
              <button
                onClick={() => setShowForm(!showForm)}
                className="bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white px-5 py-2.5 rounded-lg font-medium transition shadow-lg shadow-indigo-500/20 whitespace-nowrap"
              >
                {showForm ? '✕ Annuler' : '+ New Prompt'}
              </button>
            </div>
          </div>

          {/* FORMULAIRE */}
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 mb-8 space-y-4 backdrop-blur"
            >
              <h2 className="text-xl font-semibold mb-2">
                Créer un nouveau prompt
              </h2>

              <div>
                <label className="block text-sm text-slate-400 mb-1">
                  Titre *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Code Review Expert"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-indigo-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">
                  Contenu *
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Ex: Tu es un développeur senior..."
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-indigo-500 outline-none resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">
                    Tags (séparés par virgule)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="code, review, dev"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm text-slate-400 mb-1">
                    Auteur
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Ton nom"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-5 py-3 rounded-lg font-medium transition"
              >
                {submitting ? 'Création...' : '✦ Créer le prompt'}
              </button>
            </form>
          )}

          {/* LISTE */}
          {loading && (
            <div className="text-slate-400 animate-pulse">
              Chargement des prompts...
            </div>
          )}
          {error && <p className="text-red-400">{error}</p>}

          {!loading && filteredPrompts.length === 0 && (
            <div className="text-center py-16 text-slate-500 border border-dashed border-slate-800 rounded-2xl">
              <p className="text-lg mb-2">Aucun prompt trouvé</p>
              <p className="text-sm">
                Clique sur "+ New Prompt" pour créer le premier !
              </p>
            </div>
          )}

          <div className="space-y-5">
            {filteredPrompts.map((p) => (
              <div
                key={p.id}
                className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 hover:border-indigo-500/50 transition backdrop-blur"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Link
                      href={`/prompts/${p.id}`}
                      className="text-xl font-semibold hover:text-indigo-400 transition"
                    >
                      {p.title}
                    </Link>
                    <p className="text-slate-300 mt-2 whitespace-pre-wrap">
                      {p.content}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-4">
                  {p.tags.map((t) => (
                    <span
                      key={t}
                      className="text-xs bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-2.5 py-1 rounded-full"
                    >
                      #{t}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-800/80 text-sm">
                  <div className="flex items-center gap-4 text-slate-400">
                    <span className="flex items-center gap-1.5">
                      👤 {p.author}
                    </span>
                    <button
                      onClick={() => handleVote(p.id)}
                      disabled={votingId === p.id}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                        votingId === p.id
                          ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400 cursor-wait'
                          : p.hasVoted
                            ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400 hover:bg-yellow-500/30'
                            : 'bg-slate-800/50 border-slate-700 hover:bg-yellow-500/20 hover:border-yellow-500 hover:text-yellow-400'
                      }`}
                    >
                      <span>{p.hasVoted ? '⭐' : '☆'}</span>
                      <span className="font-semibold">{p.votes}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(p.content)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-indigo-500 text-xs transition"
                    >
                      📋 Copy Prompt
                    </button>
                    <Link
                      href={`/prompts/${p.id}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-indigo-500 text-xs transition"
                    >
                      ↗ Voir
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </>
  );
}