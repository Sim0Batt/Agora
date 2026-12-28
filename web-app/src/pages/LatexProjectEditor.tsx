import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DashBoard } from '../components/Dashboard';
import LatexEditorPanel from '../components/LatexEditorPanel';
import { LatexFileTree } from '../components/LatexFileTree';
import { ErrorDialog } from '../components/ErrorDialog';
import { latexApi } from '../api/latex';
import { downloadPdfBlob } from '../utils/downloadPdf';
import { isTextFile } from '../utils/projectFileName';
import type { LatexProjectFile } from '../types/models';

const extOf = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '');
const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;

export default function LatexProjectEditor() {
    const { id } = useParams();
    const [projectTitle, setProjectTitle] = useState('Progetto');
    const [{ contents, saved }, setFiles] = useState<{
        contents: Record<string, string>;
        saved: Record<string, string>;
    }>({ contents: {}, saved: {} });
    const [treeOpen, setTreeOpen] = useState(true);
    const [selected, setSelected] = useState<string | null>(null);
    const [mainFile, setMainFile] = useState<string | null>(null);
    const [newName, setNewName] = useState('');
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const savingRef = useRef(false);
    const dirty = Object.entries(contents).filter(([name, text]) => isTextFile(name) && text !== saved[name]);
    const files: LatexProjectFile[] = Object.keys(contents).map((name) => ({ title: name, type: extOf(name) }));

    const loadFiles = useCallback(async () => {
        if (!id) return;
        const list = await latexApi.getProjectFiles(id);
        const next: Record<string, string> = {};
        list.forEach((f) => (next[f.title] = f.content));
        // Non sovrascrive le modifiche locali non ancora salvate
        setFiles(({ contents, saved }) => {
            const merged = { ...next };
            for (const [name, text] of Object.entries(contents)) {
                if (name in next && text !== saved[name]) merged[name] = text;
            }
            return { contents: merged, saved: next };
        });
    }, [id]);

    useEffect(() => {
        if (!id) return;
        loadFiles().catch(() => setError('Impossibile caricare i file del progetto.'));
        latexApi.listProjects().then((all) => {
            const p = all.find((x) => x.id === id);
            if (p) {
                setProjectTitle(p.title);
                setMainFile(p.main ? baseName(p.main) : null);
            }
        }).catch(() => undefined);
    }, [id, loadFiles]);

    const saveDirty = async () => {
        if (!id || savingRef.current || dirty.length === 0) return;
        savingRef.current = true;
        setSaving(true);
        try {
            for (const [name, text] of dirty) {
                await latexApi.saveProjectFile(id, name, text);
                setFiles((state) => ({ ...state, saved: { ...state.saved, [name]: text } }));
            }
        } catch {
            setError('Impossibile salvare tutte le modifiche. Riprova con Ctrl+S o ⌘S.');
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    const run = async (fn: () => Promise<void>, message: string) => {
        setBusy(true);
        try {
            await fn();
        } catch {
            setError(message);
        } finally {
            setBusy(false);
        }
    };

    const addFile = (e: React.FormEvent) => {
        e.preventDefault();
        const name = newName.trim();
        if (!id || !name) return;
        if (/[\\/]/.test(name)) return setError('Il nome del file non può contenere / o \\.');
        const dot = name.lastIndexOf('.');
        const file = dot > 0 ? { title: name.slice(0, dot), type: name.slice(dot + 1) } : { title: name, type: 'tex' };
        run(async () => {
            await latexApi.addProjectFile(id, file);
            setNewName('');
            await loadFiles();
            setSelected(`${file.title}.${file.type}`);
        }, 'Impossibile creare il file (nome non valido o già esistente).');
    };

    const upload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!id || !file) return;
        run(async () => {
            await latexApi.uploadProjectFile(id, file);
            await loadFiles();
        }, 'Caricamento del file fallito.');
    };

    const setAsMain = () => {
        if (!id || !selected) return;
        run(async () => {
            await latexApi.setProjectMainFile(id, { title: selected, type: extOf(selected) });
            setMainFile(selected);
        }, 'Impossibile impostare il file principale.');
    };

    const downloadPdf = () => {
        if (!id) return;
        run(async () => {
            const blob = await latexApi.compileProject(id);
            downloadPdfBlob(blob, projectTitle || `latex-${id}`);
        }, 'Impossibile compilare o scaricare il PDF.');
    };

    const onEdit = (value: string) => {
        if (selected) setFiles((state) => ({ ...state, contents: { ...state.contents, [selected]: value } }));
    };

    const btn = 'px-3 py-1.5 text-sm rounded border border-border hover:bg-surface-alt transition-colors cursor-pointer disabled:opacity-50';
    const editable = selected !== null && isTextFile(selected);

    return (
        <div className="flex h-screen flex-col bg-surface text-text">
            <DashBoard />
            <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-5 py-2">
                <button
                    className={btn}
                    aria-controls="project-tree"
                    aria-expanded={treeOpen}
                    onClick={() => setTreeOpen((open) => !open)}
                >
                    {treeOpen ? '◀ Nascondi file' : '▶ Mostra file'}
                </button>
                <Link to="/latex/projects" className="text-sm text-text-muted hover:text-accent">← Progetti</Link>
                <span className="font-medium">{projectTitle}</span>
                <span role="status" className="text-xs text-text-muted">
                    {saving ? 'Salvataggio…' : dirty.length > 0 && 'Modifiche non salvate (Ctrl+S / ⌘S) · PDF dell’ultima versione salvata'}
                </span>
                <div className="ml-auto flex gap-2">
                    <button className={btn} disabled={busy || !selected} onClick={setAsMain}>Imposta come main</button>
                    <button className="px-4 py-1.5 text-sm rounded bg-accent text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer" disabled={busy || saving} onClick={downloadPdf}>
                        Scarica PDF
                    </button>
                </div>
            </div>
            <div className="flex flex-1 overflow-hidden">
                <aside id="project-tree" className={`${treeOpen ? 'flex' : 'hidden'} w-64 shrink-0 flex-col border-r border-border`}>
                    <div className="min-h-0 flex-1">
                        <LatexFileTree
                            projectName={projectTitle}
                            files={files}
                            selectedPath={selected}
                            mainFile={mainFile}
                            onSelect={(f) => setSelected(f.title)}
                        />
                    </div>
                    <form onSubmit={addFile} className="flex gap-1 border-t border-border bg-surface-alt p-2">
                        <input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="nuovo.tex"
                            className="min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                        <button type="submit" disabled={busy} className={btn}>＋</button>
                        <label className={`${btn} flex items-center`} title="Carica file">
                            ⬆
                            <input type="file" className="hidden" onChange={upload} />
                        </label>
                    </form>
                </aside>
                <main className="relative flex-1 overflow-hidden">
                    {editable ? (
                        <LatexEditorPanel
                            key={selected}
                            value={contents[selected!] ?? ''}
                            onChange={onEdit}
                            onSave={saveDirty}
                        />
                    ) : (
                        <div className="flex h-full items-center justify-center text-text-muted">
                            {selected ? 'File non modificabile (non di testo)' : "Seleziona un file dall'albero"}
                        </div>
                    )}
                </main>
            </div>
            {error && <ErrorDialog title="Errore" message={error} onClose={() => setError(null)} />}
        </div>
    );
}
