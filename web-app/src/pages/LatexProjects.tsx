import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashBoard } from '../components/Dashboard';
import { latexApi } from '../api/latex';
import type { LatexProject } from '../types/models';

export const LatexProjects = () => {
    const navigate = useNavigate();
    const [projects, setProjects] = useState<LatexProject[]>([]);
    const [loading, setLoading] = useState(true);
    const [title, setTitle] = useState('');
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        latexApi.listProjects()
            .then(setProjects)
            .catch(() => setError('Impossibile caricare i progetti.'))
            .finally(() => setLoading(false));
    }, []);

    const create = async (e: React.FormEvent) => {
        e.preventDefault();
        const name = title.trim();
        if (!name) return;
        setCreating(true);
        setError(null);
        try {
            const id = await latexApi.createProject(name);
            setTitle('');
            navigate(`/latex/projects/${id}`);
        } catch {
            setError('Errore durante la creazione del progetto.');
        } finally {
            setCreating(false);
        }
    };

    const remove = async (project: LatexProject) => {
        if (!window.confirm(`Eliminare il progetto "${project.title}" e tutti i suoi file?`)) return;
        try {
            await latexApi.deleteProject(project.id);
            setProjects((list) => list.filter((p) => p.id !== project.id));
        } catch {
            setError("Errore durante l'eliminazione del progetto.");
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-surface text-text">
            <DashBoard />
            <div className="mx-auto w-full max-w-4xl p-6 sm:p-10">
                <h1 className="mb-6 text-2xl font-semibold">Progetti LaTeX</h1>
                <form onSubmit={create} className="mb-8 flex gap-2">
                    <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Nome del nuovo progetto"
                        maxLength={100}
                        className="flex-1 rounded border border-border bg-surface-alt px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <button
                        type="submit"
                        disabled={creating || !title.trim()}
                        className="rounded bg-accent px-4 py-2 text-sm text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                    >
                        {creating ? 'Creazione…' : 'Crea progetto'}
                    </button>
                </form>
                {error && <p className="mb-4 text-sm text-red-500">{error}</p>}
                {loading ? (
                    <p className="text-text-muted">Caricamento…</p>
                ) : projects.length === 0 ? (
                    <p className="text-text-muted">Nessun progetto. Creane uno per iniziare.</p>
                ) : (
                    <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                        {projects.map((p) => (
                            <li key={p.id} className="flex items-center rounded-lg border border-border bg-surface-alt p-4">
                                <button
                                    onClick={() => navigate(`/latex/projects/${p.id}`)}
                                    className="flex-1 truncate text-left font-medium hover:text-accent cursor-pointer"
                                >
                                    📁 {p.title}
                                </button>
                                <button
                                    onClick={() => remove(p)}
                                    title="Elimina progetto"
                                    className="ml-2 text-text-muted hover:text-red-500 cursor-pointer"
                                >
                                    🗑
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};
