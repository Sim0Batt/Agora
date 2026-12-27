import { useMemo, useState } from 'react';
import type { LatexProjectFile } from '../types/models';
import { projectFileName } from '../utils/projectFileName';

interface TreeNode {
    name: string;
    path: string;
    children: TreeNode[];
    file?: LatexProjectFile;
}


const buildTree = (files: LatexProjectFile[]): TreeNode[] => {
    const root: TreeNode = { name: '', path: '', children: [] };
    for (const file of files) {
        const parts = projectFileName(file).split('/').filter(Boolean);
        let cur = root;
        parts.forEach((part, i) => {
            const path = parts.slice(0, i + 1).join('/');
            let next = cur.children.find((c) => c.path === path);
            if (!next) {
                next = { name: part, path, children: [] };
                cur.children.push(next);
            }
            if (i === parts.length - 1 && !file.type) next.file = undefined;
            else if (i === parts.length - 1) next.file = file;
            cur = next;
        });
    }
    const sort = (nodes: TreeNode[]) => {
        nodes.sort((a, b) => Number(!!a.file) - Number(!!b.file) || a.name.localeCompare(b.name));
        nodes.forEach((n) => sort(n.children));
    };
    sort(root.children);
    return root.children;
};

interface Props {
    projectName: string;
    files: LatexProjectFile[];
    selectedPath: string | null;
    mainFile: string | null;
    onSelect: (file: LatexProjectFile) => void;
}

const Row = ({ node, depth, selectedPath, mainFile, onSelect }: Omit<Props, 'files' | 'projectName'> & { node: TreeNode; depth: number }) => {
    const [open, setOpen] = useState(true);
    const isFolder = !node.file;
    const selected = node.path === selectedPath;
    return (
        <li>
            <button
                type="button"
                onClick={() => (isFolder ? setOpen((o) => !o) : onSelect(node.file!))}
                style={{ paddingLeft: 8 + depth * 14 }}
                className={`flex w-full items-center gap-1.5 py-1 pr-2 text-left text-sm cursor-pointer transition-colors ${
                    selected ? 'bg-accent/20 text-text' : 'text-text-muted hover:bg-surface hover:text-text'
                }`}
            >
                <span className="w-3 text-xs">{isFolder ? (open ? '▾' : '▸') : ''}</span>
                <span>{isFolder ? '📁' : '📄'}</span>
                <span className="truncate">{node.name}</span>
                {node.path === mainFile && <span className="ml-auto text-[10px] uppercase text-accent">main</span>}
            </button>
            {isFolder && open && (
                <ul className="m-0 list-none p-0">
                    {node.children.map((c) => (
                        <Row key={c.path} node={c} depth={depth + 1} selectedPath={selectedPath} mainFile={mainFile} onSelect={onSelect} />
                    ))}
                </ul>
            )}
        </li>
    );
};

export const LatexFileTree = ({ projectName, files, selectedPath, mainFile, onSelect }: Props) => {
    const tree = useMemo(() => buildTree(files), [files]);
    return (
        <div className="flex h-full flex-col bg-surface-alt text-text">
            <div className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                Explorer
            </div>
            <div className="truncate px-3 py-1.5 text-xs font-semibold uppercase text-text">{projectName}</div>
            <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
                {tree.map((n) => (
                    <Row key={n.path} node={n} depth={0} selectedPath={selectedPath} mainFile={mainFile} onSelect={onSelect} />
                ))}
                {tree.length === 0 && <li className="px-3 py-2 text-sm text-text-muted">Nessun file</li>}
            </ul>
        </div>
    );
};
