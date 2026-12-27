import type { LatexProjectFile } from '../types/models';

export const projectFileName = (f: LatexProjectFile) =>
    f.type && !f.title.endsWith(`.${f.type}`) ? `${f.title}.${f.type}` : f.title;

const TEXT_EXTENSIONS = new Set(['tex', 'bib', 'sty', 'cls', 'txt', 'md', 'bbl', 'aux', 'log', 'cfg', 'def', 'dtx', 'ltx', 'toc', 'csv', 'json']);

export const isTextFile = (name: string) => {
    const dot = name.lastIndexOf('.');
    return dot < 0 || TEXT_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
};
