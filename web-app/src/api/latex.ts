import { apiClient } from './client';
import type { LatexNoteJson, LatexProject, LatexProjectFile } from '../types/models';

export const latexApi = {
    createNote: async (note: LatexNoteJson): Promise<unknown> => {
        const response = await apiClient.post('/latex', note);
        return response.data;
    },

    uploadImages: async (title: string, images: File[]): Promise<unknown> => {
        const formData = new FormData();
        formData.append('title', title);
        images.forEach((image) => formData.append('images', image));

        const response = await apiClient.post('/latex/image', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });

        return response.data;
    },

    deleteNote: async (noteId: number): Promise<void> => {
        await apiClient.delete(`/latex/${noteId}`);
    },

    listImages: async (title: string): Promise<string[]> => {
        const response = await apiClient.get<string[]>(`/latex/image/${encodeURIComponent(title)}`);
        if (!Array.isArray(response.data)) {
            throw new Error(String(response.data));
        }
        return response.data;
    },

    downloadPdf: async (noteId: number): Promise<Blob> => {
        const decode = (data: ArrayBuffer) => new TextDecoder().decode(data).trim();

        let response;
        try {
            response = await apiClient.post<ArrayBuffer>(`/latex/download/${noteId}`, undefined, {
                responseType: 'arraybuffer',
            });
        } catch (err) {
            // Con responseType arraybuffer anche il corpo dell'errore arriva come buffer
            const data = (err as { response?: { data?: unknown } })?.response?.data;
            if (data instanceof ArrayBuffer && data.byteLength > 0 && (err as { code?: string }).code !== 'ERR_BACKEND_FAILURE') {
                throw new Error(decode(data));
            }
            throw err;
        }

        // Se la generazione fallisce il backend risponde con il testo dell'errore invece del PDF
        const head = new TextDecoder().decode(new Uint8Array(response.data, 0, Math.min(4, response.data.byteLength)));
        if (head !== '%PDF') {
            throw new Error(decode(response.data) || 'Il server non ha restituito un PDF.');
        }

        return new Blob([response.data], { type: 'application/pdf' });
    },

    createProject: async (title: string): Promise<string> => {
        const response = await apiClient.post('/latex/project', { title });
        return String(response.data);
    },

    listProjects: async (): Promise<LatexProject[]> => {
        const response = await apiClient.get<LatexProject[]>('/latex/projects');
        return response.data;
    },

    deleteProject: async (projectId: string): Promise<void> => {
        await apiClient.delete(`/latex/project/${encodeURIComponent(projectId)}`);
    },

    getProjectFiles: async (projectId: string): Promise<LatexNoteJson[]> => {
        const response = await apiClient.get<LatexNoteJson[]>(`/latex/project/files/${encodeURIComponent(projectId)}`);
        return response.data;
    },

    saveProjectFile: async (projectId: string, name: string, content: string): Promise<void> => {
        await apiClient.post(`/latex/project/save/${encodeURIComponent(projectId)}`, { title: name, content, type: '' });
    },

    addProjectFile: async (projectId: string, file: LatexProjectFile): Promise<void> => {
        await apiClient.post(`/latex/project/${encodeURIComponent(projectId)}/file`, file);
    },

    setProjectMainFile: async (projectId: string, file: LatexProjectFile): Promise<void> => {
        await apiClient.post(`/latex/project/${encodeURIComponent(projectId)}/main-file`, file);
    },

    uploadProjectFile: async (projectId: string, file: File): Promise<void> => {
        const formData = new FormData();
        formData.append('id', projectId);
        formData.append('file', file);
        await apiClient.post('/latex/project/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    compileProject: async (projectId: string): Promise<Blob> => {
        const response = await apiClient.post<ArrayBuffer>(`/latex/project/${encodeURIComponent(projectId)}/compile`, undefined, {
            responseType: 'arraybuffer',
        });
        return new Blob([response.data], { type: 'application/pdf' });
    },
};
