'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

interface User {
  username: string;
  email?: string;
  [key: string]: unknown;
}

type SortMode = 'trending' | 'newest' | 'top';
type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function timeAgo(dateString: string): string {
  const diff = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `il y a ${days} j`;
  const months = Math.floor(days / 30);
  return `il y a ${months} mois`;
}

function trendingScore(p: Prompt): number {
  const ageInDays = Math.max(
    0.5,
    (Date.now() - new Date(p.createdAt).getTime()) / 86_400_000
  );
  return p.votes / Math.pow(ageInDays, 1.5);
}

function VoteButton({
  prompt,
  votingId,
  onVote,
  large = false,
}: {
  prompt: Prompt;
  votingId: string | null;
  onVote: (id: string) => void;
  large?: boolean;
}) {
  const isVoting = votingId === prompt.id;
  return (
    <button
      onClick={() => onVote(prompt.id)}
      disabled={isVoting}
      aria-label={prompt.hasVoted ? 'Retirer le vote' : 'Voter pour ce prompt'}
      className={`flex items-center gap-1.5 rounded-lg border font-semibold transition active:scale-95 disabled:opacity-60 ${
        large ? 'px-3 py-1.5 text-sm' : 'px-2 py-1 text-xs'
      } ${
        prompt.hasVoted
          ? 'border-yellow-400/60 bg-yellow-400/15 text-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.15)]'
          : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-yellow-400/50 hover:text-yellow-300'
      }`}
    >
      <span className={isVoting ? 'animate-pulse' : ''}>
        {prompt.hasVoted ? '⭐' : '☆'}
      </span>
      <span>{prompt.votes}</span>
    </button>
  );
}

export default function Home() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>('trending');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [author, setAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  const pushToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const token = getToken();
      const res = await fetch(`${API}/api/prompts`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();
      setPrompts(data.prompts || []);
    } catch {
      setError('Impossible de charger les prompts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUser(getUser() as User | null);
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const parsedTags = useMemo(
    () =>
      tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean),
    [tagsInput]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || submitting) return;

    setSubmitting(true);
    try {
      const token = getToken();
      const currentUser = getUser() as User | null;

      const res = await fetch(`${API}/api/prompts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          tags: [...new Set(parsedTags)],
          author: currentUser?.username || author.trim() || 'anonymous',
        }),
      });

      if (!res.ok) throw new Error('Erreur création');

      setTitle('');
      setContent('');
      setTagsInput('');
      setAuthor('');
      setShowForm(false);
      pushToast('Prompt publié ✦');
      await load();
    } catch {
      pushToast('Erreur lors de la création', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (id: string) => {
    const token = getToken();
    if (!token) {
      pushToast('Connecte-toi pour voter 🔐', 'info');
      return;
    }
    if (votingId) return;

    const previous = prompts;
    setPrompts((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, votes: p.votes + (p.hasVoted ? -1 : 1), hasVoted: !p.hasVoted }
          : p
      )
    );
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
    } catch {
      setPrompts(previous);
      pushToast('Erreur lors du vote', 'error');
    } finally {
      setVotingId(null);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      pushToast('Prompt copié 📋');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      pushToast('Copie impossible', 'error');
    }
  };

  const handleShare = async (id: string) => {
    const url = `${window.location.origin}/prompts/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast('Lien copié 🔗');
    } catch {
      pushToast('Impossible de copier', 'error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload();
  };

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = !q
      ? prompts
      : prompts.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.content.toLowerCase().includes(q) ||
            p.author.toLowerCase().includes(q) ||
            p.tags.some((t) => t.toLowerCase().includes(q))
        );

    const sorted = [...filtered];
    if (sort === 'top') sorted.sort((a, b) => b.votes - a.votes);
    else if (sort === 'newest')
      sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    else sorted.sort((a, b) => trendingScore(b) - trendingScore(a));
    return sorted;
  }, [prompts, search, sort]);

  const mainPrompt = filteredPrompts[0];
  const otherPrompts = filteredPrompts.slice(1);

  const allTags = useMemo(
    () => Array.from(new Set(prompts.flatMap((p) => p.tags))),
    [prompts]
  );
  const contributorCount = useMemo(
    () => new Set(prompts.map((p) => p.author)).size,
    [prompts]
  );
  const totalVotes = useMemo(
    () => prompts.reduce((sum, p) => sum + p.votes, 0),
    [prompts]
  );

  const soon = () => pushToast('Bientôt disponible 👀', 'info');

  return (
    <div className="min-h-screen bg-[#070b16] text-white flex flex-col">
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl text-sm font-medium shadow-2xl backdrop-blur border ${
              toast.type === 'error'
                ? 'bg-red-500/90 border-red-400/50'
                : toast.type === 'info'
                  ? 'bg-slate-800/95 border-slate-600/60'
                  : 'bg-emerald-500/90 border-emerald-400/50'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      <header className="h-16 border-b border-slate-800/80 bg-[#070b16]/90 backdrop-blur flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20 gap-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-500 flex items-center justify-center text-lg shadow-lg shadow-indigo-500/30 group-hover:rotate-6 transition-transform">
            🔐
          </div>
          <div>
            <div className="font-bold text-sm leading-tight bg-gradient-to-r from-cyan-300 to-purple-300 bg-clip-text text-transparent">
              PromptVault
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">
              Open Source
            </div>
          </div>
        </Link>

        <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
          <div className="relative w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
              🔍
            </span>
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Rechercher parmi ${prompts.length} prompts...`}
              className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-9 pr-14 py-2 text-sm focus:border-cyan-400 outline-none transition"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5">
              Ctrl K
            </kbd>
          </div>
        </div>

        <nav className="hidden xl:flex items-center gap-5 text-sm text-slate-400 mr-2">
          {['🧭 Explore', '📄 Docs', '👥 Community'].map((label) => (
            <button key={label} onClick={soon} className="hover:text-white transition">
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/40 pl-1.5 pr-3 py-1.5 rounded-full text-sm">
                <span className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center text-xs font-bold">
                  {user.username?.charAt(0).toUpperCase() || 'U'}
                </span>
                <span className="font-medium hidden sm:inline">{user.username}</span>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs text-slate-400 hover:text-red-400 transition"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <Link href="/login" className="text-sm text-slate-300 hover:text-white px-2 py-2">
                Login
              </Link>
              <Link
                href="/register"
                className="text-sm bg-blue-600 hover:bg-blue-500 px-3 py-2 rounded-lg font-medium transition"
              >
                Register
              </Link>
            </div>
          )}

          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-gradient-to-r from-cyan-400 to-purple-500 hover:from-cyan-500 hover:to-purple-600 px-3 sm:px-4 py-2 rounded-xl font-medium transition shadow-lg shadow-cyan-500/20 text-sm"
          >
            {showForm ? '✕' : '+ New Prompt'}
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden lg:flex flex-col w-64 border-r border-slate-800/80 bg-[#090d1a] p-5 justify-between sticky top-16 h-[calc(100vh-4rem)]">
          <div>
            <nav className="space-y-1 text-sm">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 text-white font-medium">
                🧭 Discover
              </div>
              {[
                ['⭐', 'Starred'],
                ['🗂️', 'My Vault'],
                ['📋', 'Templates'],
                ['📁', 'Collections'],
                ['📊', 'Analytics'],
                ['👥', 'Contributors'],
              ].map(([icon, label]) => (
                <button
                  key={label}
                  onClick={soon}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-400 hover:bg-slate-800/50 hover:text-white transition text-left"
                >
                  <span>{icon}</span> {label}
                </button>
              ))}
            </nav>

            {allTags.length > 0 && (
              <div className="mt-8">
                <div className="text-xs uppercase tracking-wider text-slate-500 mb-3">
                  Tags tendance
                </div>
                <div className="flex flex-wrap gap-2">
                  {allTags.slice(0, 8).map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setSearch(tag)}
                      className="text-xs px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 hover:border-cyan-400 transition"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 mt-8">
            <div className="font-semibold text-sm">✨ Upgrade to Pro</div>
            <p className="text-[11px] text-slate-400 mt-1">
              Thèmes premium et analytics avancées.
            </p>
            <button
              onClick={soon}
              className="mt-3 w-full text-xs bg-gradient-to-r from-cyan-400 to-purple-500 py-2 rounded-lg font-medium"
            >
              Upgrade
            </button>
          </div>
        </aside>

        <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full min-w-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold bg-gradient-to-r from-cyan-300 via-indigo-300 to-purple-300 bg-clip-text text-transparent">
                PromptVault
              </h1>
              <p className="text-slate-400 mt-1.5">
                Le GitHub open-source des prompts IA
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-3">
                <span>⭐ {prompts.length} prompt{prompts.length > 1 ? 's' : ''}</span>
                <span>👤 {contributorCount} contributeur{contributorCount > 1 ? 's' : ''}</span>
                <span>💜 {totalVotes} votes</span>
                <span>✦ Open Source</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSearch('')}
                className="text-xs px-3 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-500/50 text-indigo-200"
              >
                Tous les prompts
              </button>
              {allTags.slice(0, 8).map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearch(search === tag ? '' : tag)}
                  className="text-xs px-3 py-1.5 rounded-full bg-slate-900/80 border border-slate-800 text-slate-400 hover:border-cyan-400 hover:text-white transition"
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-900/80 border border-slate-800 rounded-xl p-1 text-xs">
              {(
                [
                  ['trending', '🔥 Tendance'],
                  ['newest', '🆕 Récents'],
                  ['top', '⭐ Top votes'],
                ] as [SortMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => setSort(mode)}
                  className={`px-2.5 py-1.5 rounded-lg transition ${
                    sort === mode
                      ? 'bg-slate-700/80 text-white font-medium'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 mb-8 space-y-4"
            >
              <h2 className="text-xl font-semibold">Créer un nouveau prompt</h2>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Titre *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex : Code Review Expert"
                  maxLength={80}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-cyan-400 outline-none"
                  required
                />
                <p className="text-right text-[11px] text-slate-600 mt-1">{title.length}/80</p>
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Contenu *</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Ex : Tu es un développeur senior…"
                  rows={5}
                  maxLength={4000}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-cyan-400 outline-none resize-y"
                  required
                />
                <p className="text-right text-[11px] text-slate-600 mt-1">{content.length}/4000</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1.5">
                    Tags (séparés par virgule)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="code, review, dev"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-cyan-400 outline-none"
                  />
                  {parsedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {parsedTags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 px-2 py-0.5 rounded-full"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {!user && (
                  <div>
                    <label className="block text-sm text-slate-400 mb-1.5">Auteur</label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Ton nom"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 focus:border-cyan-400 outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !title.trim() || !content.trim()}
                className="w-full bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 disabled:opacity-40 text-white px-5 py-3 rounded-lg font-medium transition"
              >
                {submitting ? 'Création…' : '✦ Publier le prompt'}
              </button>
            </form>
          )}

          {loading && (
            <div className="space-y-5">
              <div className="h-44 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-40 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse"
                  />
                ))}
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="text-center py-14 px-6 border border-red-500/30 bg-red-500/5 rounded-2xl mb-6">
              <p className="text-lg mb-2">⚠️ Oups</p>
              <p className="text-sm text-slate-400 mb-5">{error}</p>
              <button
                onClick={load}
                className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-5 py-2.5 rounded-xl text-sm font-medium"
              >
                ↻ Réessayer
              </button>
            </div>
          )}

          {!loading && !error && filteredPrompts.length === 0 && (
            <div className="text-center py-16 px-6 text-slate-500 border border-dashed border-slate-800 rounded-2xl">
              <p className="text-3xl mb-3">🗄️</p>
              <p className="text-lg text-slate-300 mb-1">
                {search ? `Aucun résultat pour « ${search} »` : 'Aucun prompt pour le moment'}
              </p>
              <button
                onClick={() => (search ? setSearch('') : setShowForm(true))}
                className="mt-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium"
              >
                {search ? 'Effacer la recherche' : '+ Créer le premier prompt'}
              </button>
            </div>
          )}

          {!loading && mainPrompt && (
            <article className="relative bg-gradient-to-br from-slate-900/80 to-indigo-950/40 border border-indigo-500/30 rounded-2xl p-5 sm:p-6 mb-6">
              <span className="absolute top-4 right-4 text-[10px] font-bold uppercase bg-gradient-to-r from-cyan-400 to-purple-500 px-2.5 py-1 rounded-full">
                {sort === 'newest' ? '🆕 Plus récent' : sort === 'top' ? '🏆 Top' : '🔥 Tendance'}
              </span>

              <Link
                href={`/prompts/${mainPrompt.id}`}
                className="text-2xl font-bold hover:text-cyan-300 transition pr-28 block"
              >
                {mainPrompt.title}
              </Link>
              <p className="text-slate-300 mt-2 whitespace-pre-wrap line-clamp-4">
                {mainPrompt.content}
              </p>

              {mainPrompt.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  {mainPrompt.tags.map((t) => (
                    <button
                      key={t}
                      onClick={() => setSearch(t)}
                      className="text-xs bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 px-2.5 py-1 rounded-full"
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 mt-5 text-sm text-slate-400">
                <div className="flex items-center gap-3">
                  <span>👤 {mainPrompt.author}</span>
                  <span>·</span>
                  <span>{timeAgo(mainPrompt.createdAt)}</span>
                  <VoteButton prompt={mainPrompt} votingId={votingId} onVote={handleVote} large />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(mainPrompt.id, mainPrompt.content)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-cyan-400 text-xs"
                  >
                    {copiedId === mainPrompt.id ? '✓ Copié !' : '📋 Copy Prompt'}
                  </button>
                  <Link
                    href={`/prompts/${mainPrompt.id}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-cyan-400 text-xs"
                  >
                    🔀 Fork
                  </Link>
                  <button
                    onClick={() => handleShare(mainPrompt.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700 hover:border-cyan-400 text-xs"
                  >
                    🔗 Share
                  </button>
                </div>
              </div>

              <div className="mt-5 border border-slate-800 rounded-xl overflow-hidden">
                <button
                  onClick={() =>
                    setExpandedId(expandedId === mainPrompt.id ? null : mainPrompt.id)
                  }
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-950/60 text-sm text-slate-300"
                >
                  <span>📄 Contenu complet</span>
                  <span>{expandedId === mainPrompt.id ? '▲' : '▼'}</span>
                </button>
                {expandedId === mainPrompt.id && (
                  <pre className="px-4 py-3 text-sm text-slate-300 bg-slate-950/40 whitespace-pre-wrap font-sans">
                    {mainPrompt.content}
                  </pre>
                )}
              </div>
            </article>
          )}

          {otherPrompts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherPrompts.map((p) => (
                <article
                  key={p.id}
                  className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-cyan-500/50 transition flex flex-col justify-between"
                >
                  <div>
                    <Link
                      href={`/prompts/${p.id}`}
                      className="text-lg font-semibold hover:text-cyan-400 transition line-clamp-1 block"
                    >
                      {p.title}
                    </Link>
                    <p className="text-slate-400 text-sm mt-2 line-clamp-3">
                      {p.content}
                    </p>
                  </div>

                  <div>
                    {p.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {p.tags.map((t) => (
                          <button
                            key={t}
                            onClick={() => setSearch(t)}
                            className="text-[11px] bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 px-2 py-0.5 rounded-full"
                          >
                            #{t}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                      <div className="flex items-center gap-2.5">
                        <VoteButton prompt={p} votingId={votingId} onVote={handleVote} />
                        <span className="truncate">
                          {p.author} · {timeAgo(p.createdAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopy(p.id, p.content)}
                          className={copiedId === p.id ? 'text-emerald-400' : 'hover:text-white'}
                        >
                          {copiedId === p.id ? '✓ Copié' : 'Copy'}
                        </button>
                        <span>·</span>
                        <Link href={`/prompts/${p.id}`} className="hover:text-white">
                          Voir →
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>

      <footer className="border-t border-slate-800/80 py-5 px-6 text-center text-xs text-slate-500">
        PromptVault — open-source · {prompts.length} prompts · {contributorCount} contributeurs
      </footer>
    </div>
  );
}