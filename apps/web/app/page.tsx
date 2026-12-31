'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  const handleShare = (id: string) => {
    const url = `${window.location.origin}/prompts/${id}`;
    navigator.clipboard.writeText(url);
    alert('Lien copié ! 🔗');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload();
  };

  const filteredPrompts = prompts.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.content.toLowerCase().includes(search.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  const mainPrompt = filteredPrompts[0];
  const otherPrompts = filteredPrompts.slice(1);

  return (
    <div className="min-h-screen bg-[#0b1020] text-white flex flex-col">
      {/* TOP HEADER */}
      <header className="h-16 border-b border-slate-800/80 bg-[#0b1020]/90 backdrop-blur flex items-center justify-between px-6 sticky top-0 z-20">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl">🔒</span>
          <div>
            <div className="font-bold text-sm leading-tight">PromptVault</div>
            <div className="text-[10px] text-slate-400 leading-tight">
              The open-source GitHub for AI prompts
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
          <button
            onClick={() => alert('Bientôt disponible !')}
            className="hover:text-white transition"
          >
            🧭 Explore
          </button>
          <button
            onClick={() => alert('Bientôt disponible !')}
            className="hover:text-white transition"
          >
            📈 Trending
          </button>
          <button
            onClick={() => alert('Bientôt disponible !')}
            className="hover:text-white transition"
          >
            🗂️ Categories
          </button>
          <button
            onClick={() => alert('Bientôt disponible !')}
            className="hover:text-white transition"
          >
            📄 Docs
          </button>
          <button
            onClick={() => alert('Bientôt disponible !')}
            className="hover:text-white transition"
          >
            $ Pricing
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts, tags, users..."
            className="hidden lg:block bg-slate-900/80 border border-slate-700/80 rounded-lg px-4 py-2 text-sm w-64 focus:border-indigo-500 outline-none"
          />

          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/40 px-3 py-1.5 rounded-full text-sm">
                <span className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold">
                  {user.username?.charAt(0).toUpperCase() || 'U'}
                </span>
                <span className="font-medium">{user.username}</span>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs text-slate-400 hover:text-red-400 transition"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="text-sm text-slate-300 hover:text-white px-3 py-2"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="text-sm bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-lg font-medium transition"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {/* SIDEBAR */}
        <aside className="hidden lg:flex flex-col w-64 border-r border-slate-800/80 bg-[#090d1a] p-5">
          <nav className="space-y-1 text-sm">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/80 text-white font-medium">
              📄 All Prompts
            </div>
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
            <button
              onClick={() => alert('Bientôt disponible !')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
            >
              📋 Templates
            </button>
            <button
              onClick={() => alert('Bientôt disponible !')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
            >
              ⚙️ Settings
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

        {/* MAIN CONTENT */}
        <main className="flex-1 p-6 lg:p-10 max-w-6xl mx-auto w-full">
          {/* HERO */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-4xl font-bold flex items-center gap-2">
                🔐 PromptVault
              </h1>
              <p className="text-slate-400 mt-1">
                The open-source GitHub for AI prompts
              </p>
              <p className="text-xs text-slate-500 mt-2">
                {prompts.length} Prompt{prompts.length > 1 ? 's' : ''} • Open Source
              </p>
            </div>

            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white px-5 py-2.5 rounded-lg font-medium transition shadow-lg shadow-indigo-500/20"
            >
              {showForm ? '✕ Annuler' : '+ New Prompt'}
            </button>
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

          {/* LOADING / ERROR */}
          {loading && (
            <div className="text-slate-400 animate-pulse mb-6">
              Chargement des prompts...
            </div>
          )}
          {error && <p className="text-red-400 mb-6">{error}</p>}

          {!loading && filteredPrompts.length === 0 && (
            <div className="text-center py-16 text-slate-500 border border-dashed border-slate-800 rounded-2xl">
              <p className="text-lg mb-2">Aucun prompt trouvé</p>
              <p className="text-sm">
                Clique sur "+ New Prompt" pour créer le premier !
              </p>
            </div>
          )}

          {/* PREMIER PROMPT EN GRAND (comme maquette) */}
          {mainPrompt && (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 mb-6 backdrop-blur">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">{mainPrompt.title}</h2>
                  <p className="text-slate-300 mt-2">{mainPrompt.content}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                {mainPrompt.tags.map((t) => (
                  <span
                    key={t}
                    className="text-xs bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-2.5 py-1 rounded-full"
                  >
                    #{t}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between mt-4 text-sm text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    👤 {mainPrompt.author}
                  </span>
                  <button
                    onClick={() => handleVote(mainPrompt.id)}
                    disabled={votingId === mainPrompt.id}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                      mainPrompt.hasVoted
                        ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400'
                        : 'bg-slate-800/50 border-slate-700 hover:border-yellow-500 hover:text-yellow-400'
                    }`}
                  >
                    <span>{mainPrompt.hasVoted ? '⭐' : '☆'}</span>
                    <span className="font-semibold">{mainPrompt.votes}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(mainPrompt.content)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-indigo-500 text-xs transition"
                  >
                    📋 Copy Prompt
                  </button>
                  <Link
                    href={`/prompts/${mainPrompt.id}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-indigo-500 text-xs transition"
                  >
                    🔀 Fork
                  </Link>
                  <button
                    onClick={() => handleShare(mainPrompt.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-indigo-500 text-xs transition"
                  >
                    🔗 Share
                  </button>
                </div>
              </div>

              {/* Prompt content dépliable */}
              <div className="mt-4 border border-slate-800 rounded-xl overflow-hidden">
                <button
                  onClick={() =>
                    setExpandedId(
                      expandedId === mainPrompt.id ? null : mainPrompt.id
                    )
                  }
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-950/60 text-sm text-slate-300 hover:bg-slate-800/40 transition"
                >
                  <span>📄 Prompt content</span>
                  <span>{expandedId === mainPrompt.id ? '▲' : '▼'}</span>
                </button>
                {expandedId === mainPrompt.id && (
                  <div className="px-4 py-3 text-sm text-slate-300 bg-slate-950/40 whitespace-pre-wrap">
                    {mainPrompt.content}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AUTRES PROMPTS EN GRILLE 3 COLONNES */}
          {otherPrompts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherPrompts.map((p) => (
                <div
                  key={p.id}
                  className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-indigo-500/50 transition backdrop-blur flex flex-col justify-between"
                >
                  <div>
                    <Link
                      href={`/prompts/${p.id}`}
                      className="text-lg font-semibold hover:text-indigo-400 transition"
                    >
                      {p.title}
                    </Link>
                    <p className="text-slate-400 text-sm mt-2 line-clamp-3">
                      {p.content}
                    </p>
                  </div>

                  <div>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {p.tags.map((t) => (
                        <span
                          key={t}
                          className="text-[11px] bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded-full"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                      <button
                        onClick={() => handleVote(p.id)}
                        className={`flex items-center gap-1 ${
                          p.hasVoted ? 'text-yellow-400' : 'hover:text-yellow-400'
                        }`}
                      >
                        <span>{p.hasVoted ? '⭐' : '☆'}</span>
                        <span>{p.votes}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopy(p.content)}
                          className="hover:text-white transition"
                        >
                          Copy
                        </button>
                        <span>·</span>
                        <Link
                          href={`/prompts/${p.id}`}
                          className="hover:text-white transition"
                        >
                          Voir
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}